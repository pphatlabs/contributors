import { countryName } from "../public/shared.js";
import type { CountryPlace, Days, Finishes, RankDay, Winners } from "./api";
import { VERIFIED } from "./board";

/** Ties share a rank, as they do in the lists. ?2 holds [github_id, country, c_24h, c_7d, c_1m, c_1y, c_total] for each user. */
const SAVE = `INSERT INTO rank_history (github_id, day, country, r_24h, r_7d, r_1m, r_1y, r_total, c_24h, c_7d, c_1m, c_1y, c_total)
	SELECT github_id, ?1, country,
		RANK() OVER (ORDER BY c_24h DESC), RANK() OVER (ORDER BY c_7d DESC), RANK() OVER (ORDER BY c_1m DESC),
		RANK() OVER (ORDER BY c_1y DESC), RANK() OVER (ORDER BY c_total DESC),
		c_24h, c_7d, c_1m, c_1y, c_total
	FROM (SELECT value ->> 0 AS github_id, value ->> 1 AS country, value ->> 2 AS c_24h, value ->> 3 AS c_7d, value ->> 4 AS c_1m, value ->> 5 AS c_1y, value ->> 6 AS c_total FROM json_each(?2))`;

/** After this UTC hour a day is saved even if some people weren't read again since midnight, with what they had. */
const LATEST = 6;

const DAY = 86_400_000;
const dayOf = (time: number) => new Date(time).toISOString().slice(0, 10);
/** The same date `months` months earlier, or the last day of that month if it is shorter. */
function monthsBefore(day: string, months: number) {
	const [year, month, date] = day.split("-").map(Number) as [number, number, number];
	const last = new Date(Date.UTC(year, month - months, 0)).getUTCDate();
	return dayOf(Date.UTC(year, month - 1 - months, Math.min(date, last)));
}

/**
 * The counts of the complete UTC days before `day`, as the day's ranks are saved. Each period ends the day before and
 * starts the same date a week, month or year earlier, so on a Monday it is the week that ended, on the 1st the month,
 * and on 1 January the year. The leaderboard's own counts include today so far, so they can't be used.
 */
export function periodsBefore(days: Days, day: string, total: number) {
	const indexOf = (date: string) => Math.max(0, (Date.parse(date) - Date.parse(days.start)) / DAY);
	const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);
	const before = (from: string) => sum(days.counts.slice(indexOf(from), indexOf(day)));
	// GitHub's total includes today so far.
	return [before(dayOf(Date.parse(day) - DAY)), before(dayOf(Date.parse(day) - 7 * DAY)), before(monthsBefore(day, 1)), before(monthsBefore(day, 12)), total - sum(days.counts.slice(indexOf(day)))] as const;
}

/** A country counts once this many people in it contributed in the period, as being first of two says little. */
const PEOPLE = 5;

/**
 * Who ended `period` (2026-03 or 2026) in the top 3 of their country, from what each did in it. Ties share a rank.
 * As [github_id, period, country, rank], for PLACES.
 */
function placesIn(period: string, people: { github_id: number; country: string | null; count: number }[]) {
	const active = Map.groupBy(people.filter((one) => one.country && one.count > 0), (one) => one.country!);
	return [...active].flatMap(([country, here]) =>
		here.length < PEOPLE
			? []
			: here.flatMap((one) => {
					const rank = 1 + here.filter((other) => other.count > one.count).length;
					return rank <= 3 ? [[one.github_id, period, country, rank] as const] : [];
				}),
	);
}

/** Those of the month or year that ended, if `day` starts one. Its ranks count the whole of it, see periodsBefore. */
export const placesBefore = (day: string, people: { github_id: number; country: string | null; month: number; year: number }[]) => [
	...(day.endsWith("-01") ? placesIn(dayOf(Date.parse(day) - DAY).slice(0, 7), people.map((one) => ({ ...one, count: one.month }))) : []),
	...(day.endsWith("-01-01") ? placesIn(String(Number(day.slice(0, 4)) - 1), people.map((one) => ({ ...one, count: one.year }))) : []),
];

/** Saved once: a later save or the backfill leaves what is there. */
export const PLACES = "INSERT OR IGNORE INTO country_places (github_id, period, country, rank) SELECT value ->> 0, value ->> 1, value ->> 2, value ->> 3 FROM json_each(?)";

/**
 * Saves where everyone stood when the UTC day before ended, unless that has been done today. Called every hour,
 * after the refresh. It waits until everyone was read from GitHub since midnight, as GitHub only then has the whole
 * day for them, or until LATEST. Never throws: the refresh matters more.
 */
export async function saveRanks(db: D1Database, now: Date) {
	const day = dayOf(now.getTime());
	try {
		if (await db.prepare("SELECT 1 FROM snapshots WHERE day = ?").bind(day).first()) return;
		if (now.getUTCHours() < LATEST && (await db.prepare("SELECT 1 FROM users WHERE refreshed_at < ? LIMIT 1").bind(Date.parse(day)).first())) return;
		const { results } = await db.prepare("SELECT github_id, country, days, c_total FROM users").all<{ github_id: number; country: string | null; days: string; c_total: number }>();
		const rows = results.map((user) => [user.github_id, user.country, ...periodsBefore(JSON.parse(user.days), day, user.c_total)] as const);
		const places = placesBefore(day, rows.map(([github_id, country, , , month, year]) => ({ github_id, country, month, year })));
		// All or nothing, so a day is never half saved.
		const [saved] = await db.batch([
			db.prepare(SAVE).bind(day, JSON.stringify(rows)),
			db.prepare(PLACES).bind(JSON.stringify(places)),
			db.prepare("INSERT INTO snapshots (day, taken_at, tracked) VALUES (?, ?, ?)").bind(day, now.getTime(), rows.length),
		]);
		console.log(JSON.stringify({ message: "ranks saved", day, rows_written: saved!.meta.rows_written }));
	} catch (error) {
		console.error(JSON.stringify({ message: "ranks not saved", day, error: String(error) }));
	}
}

/** How many days a user's page goes back. Each is one row read. */
const DAYS = 90;

/** Where a user stood on the last days that were saved, oldest first. Empty if it can't be read: the page works without. */
export async function ranksOf(db: D1Database, githubId: number): Promise<RankDay[]> {
	try {
		const { results } = await db
			.prepare("SELECT day, r_24h, r_7d, r_1m, r_1y, r_total FROM rank_history WHERE github_id = ? ORDER BY day DESC LIMIT ?")
			.bind(githubId, DAYS)
			.all<{ day: string; r_24h: number; r_7d: number; r_1m: number; r_1y: number; r_total: number }>();
		return results.reverse().map((row) => ({ day: row.day, ranks: { "24h": row.r_24h, "7d": row.r_7d, "1m": row.r_1m, "1y": row.r_1y, total: row.r_total } }));
	} catch (error) {
		console.error(JSON.stringify({ message: "rank history not read", error: String(error) }));
		return [];
	}
}

/**
 * The ranks saved on a day are from just after its midnight in UTC, so they are how the day before ended. Those of
 * a Monday are how the week ended, of the 1st the month, and of 1 January the year.
 */
const ENDS = { "24h": "1", "7d": "strftime('%w', day) = '1'", "1m": "day LIKE '%-01'", "1y": "day LIKE '%-01-01'" };
const FINISHES = `SELECT ${Object.entries(ENDS)
	.map(([period, ends]) => {
		// Everyone has a rank, but only contributions earn it.
		const finished = `FILTER (WHERE ${ends} AND r_${period} <= 10 AND c_${period} > 0)`;
		return `COUNT(*) ${finished} AS n_${period}, MIN(r_${period}) ${finished} AS b_${period}`;
	})
	.join(", ")} FROM rank_history WHERE github_id = ?`;

/** How often a user finished in the top 10, over all the days that were saved. None if it can't be read: the page works without. */
export async function finishesOf(db: D1Database, githubId: number): Promise<Finishes> {
	let row: Record<string, number | null> | null = null;
	try {
		row = await db.prepare(FINISHES).bind(githubId).first<Record<string, number | null>>();
	} catch (error) {
		console.error(JSON.stringify({ message: "finishes not read", error: String(error) }));
	}
	const of = (period: keyof Finishes) => ({ count: row?.[`n_${period}`] ?? 0, best: row?.[`b_${period}`] ?? null });
	return { "24h": of("24h"), "7d": of("7d"), "1m": of("1m"), "1y": of("1y") };
}

/**
 * The months and years a user ended in the top 3 of the country they are in now, oldest first. Those of a country
 * they have left stay saved but aren't shown, so that changing the location on GitHub stops showing where they were.
 * None if they can't be read: the page works without.
 */
export async function placesOf(db: D1Database, githubId: number, country: string | null): Promise<CountryPlace[]> {
	if (!country) return [];
	try {
		const { results } = await db.prepare("SELECT period, country, rank FROM country_places WHERE github_id = ? AND country = ? ORDER BY period").bind(githubId, country).all<CountryPlace>();
		return results;
	} catch (error) {
		console.error(JSON.stringify({ message: "country places not read", error: String(error) }));
		return [];
	}
}

/** Places of people who are still in that country, as placesOf has them. */
const SHOWN = "FROM country_places p JOIN users u ON u.github_id = p.github_id AND u.country = p.country";

/** The years with winners on the winners page, newest first. */
export async function winnerYears(db: D1Database) {
	const { results } = await db.prepare(`SELECT DISTINCT substr(p.period, 1, 4) AS year ${SHOWN} ORDER BY year DESC`).all<{ year: string }>();
	return results.map((row) => row.year);
}

/**
 * Who ended `year` in the top 3 of their country, and who was first at the end of each month of it. Null if
 * nobody did, or the year isn't a year. Countries by name, as on the leaderboard's strip.
 */
export async function winnersOf(db: D1Database, year: string): Promise<Winners | null> {
	if (!/^\d{4}$/.test(year)) return null;
	const [{ results: rows }, years] = await Promise.all([
		db
			.prepare(`SELECT p.period, p.country, p.rank, u.login, u.name, u.avatar_url, u.years ->> ?2 AS count, ${VERIFIED} AS claimed ${SHOWN}
				LEFT JOIN claims c ON c.github_id = p.github_id LEFT JOIN gift_mail m ON m.github_id = p.github_id
				WHERE (p.period = ?1 OR (p.period LIKE ?1 || '-%' AND p.rank = 1)) ORDER BY p.period, p.rank, u.login COLLATE NOCASE`)
			.bind(year, `$."${year}"`)
			.all<{ period: string; country: string; rank: number; login: string; name: string | null; avatar_url: string; count: number | null; claimed: number }>(),
		winnerYears(db),
	]);
	if (!rows.length) return null;
	const byCountry = Map.groupBy(rows, (row) => row.country);
	const person = ({ login, name, avatar_url, country, rank, claimed }: (typeof rows)[number]) => ({ login, name, avatar_url, country, rank, claimed: !!claimed });
	return {
		year,
		years,
		countries: [...byCountry.keys()]
			.sort((a, b) => countryName(a).localeCompare(countryName(b), "en"))
			.map((country) => {
				const here = byCountry.get(country)!;
				const months = Map.groupBy(here.filter((row) => row.period !== year), (row) => row.period);
				return {
					country,
					podium: here.filter((row) => row.period === year).map((row) => ({ ...person(row), count: row.count ?? 0 })),
					months: [...months].map(([month, winners]) => ({ month, winners: winners.map(person) })),
				};
			}),
	};
}
