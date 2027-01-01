import type { Days, Finishes, RankDay } from "./api";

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
function periodsBefore(days: Days, day: string, total: number) {
	const indexOf = (date: string) => Math.max(0, (Date.parse(date) - Date.parse(days.start)) / DAY);
	const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);
	const before = (from: string) => sum(days.counts.slice(indexOf(from), indexOf(day)));
	// GitHub's total includes today so far.
	return [before(dayOf(Date.parse(day) - DAY)), before(dayOf(Date.parse(day) - 7 * DAY)), before(monthsBefore(day, 1)), before(monthsBefore(day, 12)), total - sum(days.counts.slice(indexOf(day)))];
}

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
		const rows = results.map((user) => [user.github_id, user.country, ...periodsBefore(JSON.parse(user.days), day, user.c_total)]);
		// Both or neither, so a day is never half saved.
		const [saved] = await db.batch([
			db.prepare(SAVE).bind(day, JSON.stringify(rows)),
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
