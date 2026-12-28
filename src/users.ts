import { countryOf } from "./country";
import { fetchContributors, fetchUser, NotFound, RateLimited, type Snapshot } from "./github";

export const PERIODS = { "24h": "c_24h", "7d": "c_7d", "1m": "c_1m", "1y": "c_1y", total: "c_total" } as const;
export type Period = keyof typeof PERIODS;
export const isPeriod = (value: string): value is Period => Object.hasOwn(PERIODS, value);

export const PAGE_SIZE = 25;
const LEADERS = 4;

/** This project's own repository, and the account id of who made it (@pphatdev). */
const REPO = "pphatlabs/contributors";
const CREATOR = 65520537;

const roleOf = (user: { github_id: number; contributor: number }) => (user.github_id === CREATOR ? "creator" : user.contributor ? "contributor" : null);

/** Takes a username, "@username" or a link to a GitHub profile. */
export function parseLogin(input: unknown): string | null {
	if (typeof input !== "string") return null;
	const login = input
		.trim()
		.replace(/^(https?:\/\/)?(www\.)?github\.com\//i, "")
		.replace(/^@/, "")
		.replace(/[/?#].*$/, "");
	return /^[a-z\d][a-z\d_-]{0,38}$/i.test(login) ? login : null;
}

interface Person {
	login: string;
	name: string | null;
	avatar_url: string;
	country: string | null;
}

export async function listUsers(db: D1Database, { period, search, page, country }: { period: Period; search: string; page: number; country: string }) {
	const column = PERIODS[period];
	const person = "login, name, avatar_url, country";
	const among = "(?1 = '' OR country = ?1)";
	// instr, not LIKE: D1 refuses LIKE patterns over 50 bytes, and % and _ would need escaping.
	const match = "(?2 = '' OR instr(lower(login), lower(?2)) OR instr(lower(name), lower(?2)))";
	// Ranked within the country but before searching, so a search result keeps its place.
	const role = "github_id, contributor";
	const [rows, count, leaders, countries] = await db.batch([
		db
			.prepare(
				`SELECT ${person}, ${role}, count, rank, top FROM (
					SELECT ${person}, ${role}, ${column} AS count, RANK() OVER (ORDER BY ${column} DESC) AS rank, MAX(${column}) OVER () AS top FROM users WHERE ${among}
				) WHERE ${match} ORDER BY rank, login COLLATE NOCASE LIMIT ?3 OFFSET ?4`,
			)
			.bind(country, search, PAGE_SIZE, (page - 1) * PAGE_SIZE),
		db.prepare(`SELECT COUNT(*) AS n FROM users WHERE ${among} AND ${match}`).bind(country, search),
		db.prepare(`SELECT ${person} FROM users WHERE ${PERIODS["7d"]} > 0 ORDER BY ${PERIODS["7d"]} DESC, login COLLATE NOCASE LIMIT ?`).bind(LEADERS),
		db.prepare(`SELECT country, COUNT(*) AS users, SUM(${column}) AS count FROM users GROUP BY country ORDER BY count DESC, users DESC, country`),
	]);
	const found = rows!.results as (Person & { github_id: number; contributor: number; count: number; rank: number; top: number })[];
	const groups = countries!.results as { country: string | null; users: number; count: number }[];
	return {
		period,
		page,
		country: country || null,
		pageSize: PAGE_SIZE,
		matches: (count!.results[0] as { n: number }).n,
		/** The highest count in the country, whatever the search or page. */
		top: found[0]?.top ?? 0,
		users: found.map(({ top: _, github_id, contributor, ...user }) => ({ ...user, role: roleOf({ github_id, contributor }) })),
		// The rest is about everyone, whatever the country, search or page.
		tracked: groups.reduce((sum, group) => sum + group.users, 0),
		/** Of the past 7 days, whatever the period, so that the headline stays the same. */
		leaders: leaders!.results as unknown as Person[],
		countries: groups.filter((group) => group.country),
		/** Users whose location is empty or doesn't say which country. */
		unplaced: groups.find((group) => !group.country)?.users ?? 0,
	};
}

type Row = Omit<Snapshot, "years" | "days"> & { years: string; days: string; refreshed_at: number };

// After a rename someone else can take the old name; the entry checked last is the right one.
const byLogin = "WHERE login = ? COLLATE NOCASE ORDER BY refreshed_at DESC LIMIT 1";

export async function getUser(db: D1Database, login: string) {
	const ranks = Object.entries(PERIODS).map(([period, column]) => `'${period}', (SELECT COUNT(*) + 1 FROM users o WHERE o.${column} > u.${column})`);
	const row = await db
		.prepare(`SELECT u.*, json_object(${ranks.join(", ")}) AS ranks, (SELECT COUNT(*) FROM users) AS tracked FROM users u ${byLogin}`)
		.bind(login)
		.first<Row & { contributor: number; ranks: string; tracked: number }>();
	if (!row) return null;
	const ranked = JSON.parse(row.ranks) as Record<Period, number>;
	return {
		login: row.login,
		role: roleOf(row),
		name: row.name,
		avatar_url: row.avatar_url,
		bio: row.bio,
		company: row.company,
		location: row.location,
		website: row.website,
		followers: row.followers,
		repos: row.repos,
		joined_at: row.joined_at,
		refreshed_at: row.refreshed_at,
		tracked: row.tracked,
		periods: (Object.keys(PERIODS) as Period[]).map((period) => ({ period, count: row[PERIODS[period]], rank: ranked[period] })),
		years: JSON.parse(row.years) as Snapshot["years"],
		missing_years: row.missing_years,
		days: JSON.parse(row.days) as Snapshot["days"],
	};
}

export async function findLogin(db: D1Database, login: string) {
	return (await db.prepare(`SELECT login FROM users ${byLogin}`).bind(login).first<{ login: string }>())?.login ?? null;
}

const COLUMNS = [
	"github_id", "node_id", "login", "name", "avatar_url", "bio", "company", "location", "website", "followers", "repos", "joined_at",
	"c_24h", "c_7d", "c_1m", "c_1y", "c_total", "missing_years",
] as const satisfies (keyof Snapshot)[];

async function save(db: D1Database, user: Snapshot) {
	const now = Date.now();
	const columns = [...COLUMNS, "country", "years", "days", "added_at", "refreshed_at", "checked_at"];
	await db
		.prepare(
			`INSERT INTO users (${columns.join(", ")}) VALUES (${columns.map(() => "?").join(", ")})
			ON CONFLICT (github_id) DO UPDATE SET ${columns
				.filter((column) => column !== "github_id" && column !== "added_at")
				.map((column) => `${column} = excluded.${column}`)
				.join(", ")}`,
		)
		.bind(...COLUMNS.map((column) => user[column]), countryOf(user.location), JSON.stringify(user.years), JSON.stringify(user.days), now, now, now)
		.run();
}

/** Reads the user from GitHub and adds them. Throws NotFound if there is no such account. */
export async function addUser(env: Env, login: string) {
	const user = await fetchUser(env.GITHUB_TOKEN, { login });
	await save(env.DB, user);
	return user.login;
}

// The free plan allows 50 subrequests per run. A refresh takes at most two, and the contributors one.
const BATCH = 20;
const PARALLEL = 5;

/** Refreshes the users checked longest ago. */
export async function refreshUsers(env: Env) {
	const { results } = await env.DB.prepare("SELECT github_id, node_id, login, years FROM users ORDER BY checked_at LIMIT ?")
		.bind(BATCH)
		.all<{ github_id: number; node_id: string; login: string; years: string }>();
	const tally = { refreshed: 0, removed: 0, failed: 0 };
	let limited = false;

	const refresh = async (row: (typeof results)[number]) => {
		try {
			await save(env.DB, await fetchUser(env.GITHUB_TOKEN, { nodeId: row.node_id }, JSON.parse(row.years), 1));
			tally.refreshed++;
		} catch (error) {
			if (error instanceof NotFound) {
				await env.DB.prepare("DELETE FROM users WHERE github_id = ?").bind(row.github_id).run();
				tally.removed++;
				console.log(JSON.stringify({ message: "removed: the account no longer exists", login: row.login }));
				return;
			}
			tally.failed++;
			console.error(JSON.stringify({ message: "refresh failed", login: row.login, error: String(error) }));
			// Not this user's fault, so they keep their place in the queue.
			if (error instanceof RateLimited) limited = true;
			else await env.DB.prepare("UPDATE users SET checked_at = ? WHERE github_id = ?").bind(Date.now(), row.github_id).run();
		}
	};

	for (let i = 0; i < results.length && !limited; i += PARALLEL) await Promise.all(results.slice(i, i + PARALLEL).map(refresh));
	if (!limited) {
		try {
			const ids = JSON.stringify(await fetchContributors(env.GITHUB_TOKEN, REPO));
			await env.DB.prepare("UPDATE users SET contributor = NOT contributor WHERE contributor <> (github_id IN (SELECT value FROM json_each(?)))").bind(ids).run();
		} catch (error) {
			console.error(JSON.stringify({ message: "contributors not read", error: String(error) }));
		}
	}
	console.log(JSON.stringify({ message: "refresh done", ...tally, limited }));
}
