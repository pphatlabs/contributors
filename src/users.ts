import { everyone, forget, type Entry } from "./board";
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

const roleOf = (user: { github_id: number; contributor: number }): "creator" | "contributor" | null =>
	user.github_id === CREATOR ? "creator" : user.contributor ? "contributor" : null;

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

/** By name for a steady order among equals, whatever the letter case. */
const byName = (a: Entry, b: Entry) => {
	const [x, y] = [a.login.toLowerCase(), b.login.toLowerCase()];
	return x < y ? -1 : x > y ? 1 : 0;
};
const person = ({ login, name, avatar_url, country }: Entry) => ({ login, name, avatar_url, country });

export async function listUsers(db: D1Database, { period, search, page, country }: { period: Period; search: string; page: number; country: string }) {
	const column = PERIODS[period];
	const all = await everyone(db);

	// Ranked within the country but before searching, so a search result keeps its place. Ties share a rank.
	const sorted = all.filter((user) => !country || user.country === country).sort((a, b) => b[column] - a[column] || byName(a, b));
	let rank = 0;
	const ranked = sorted.map((user, i) => ({ user, rank: i && sorted[i - 1]![column] === user[column] ? rank : (rank = i + 1) }));
	const text = search.toLowerCase();
	const found = text ? ranked.filter(({ user }) => user.login.toLowerCase().includes(text) || user.name?.toLowerCase().includes(text)) : ranked;

	const groups = new Map<string, { country: string; users: number; count: number }>();
	for (const user of all) {
		if (!user.country) continue;
		const group = groups.get(user.country) ?? { country: user.country, users: 0, count: 0 };
		group.users++;
		group.count += user[column];
		groups.set(user.country, group);
	}
	const countries = [...groups.values()].sort((a, b) => b.count - a.count || b.users - a.users || (a.country < b.country ? -1 : 1));
	return {
		period,
		page,
		country: country || null,
		pageSize: PAGE_SIZE,
		matches: found.length,
		/** The highest count in the country, whatever the search or page. */
		top: sorted[0]?.[column] ?? 0,
		users: found.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map(({ user, rank }) => ({ ...person(user), count: user[column], rank, role: roleOf(user) })),
		// The rest is about everyone, whatever the country, search or page.
		tracked: all.length,
		/** Of the past 7 days, whatever the period, so that the headline stays the same. */
		leaders: all.filter((user) => user.c_7d > 0).sort((a, b) => b.c_7d - a.c_7d || byName(a, b)).slice(0, LEADERS).map(person),
		countries,
		/** Users whose location is empty or doesn't say which country. */
		unplaced: all.length - countries.reduce((sum, group) => sum + group.users, 0),
	};
}

type Row = Omit<Snapshot, "years" | "days"> & { country: string | null; years: string; days: string; refreshed_at: number };

// After a rename someone else can take the old name; the entry checked last is the right one.
const byLogin = "WHERE login = ? COLLATE NOCASE ORDER BY refreshed_at DESC LIMIT 1";

export async function getUser(db: D1Database, login: string) {
	const row = await db.prepare(`SELECT * FROM users ${byLogin}`).bind(login).first<Row & { contributor: number }>();
	if (!row) return null;
	let all = await everyone(db);
	if (!all.some((user) => user.github_id === row.github_id)) {
		// Added since, through another copy of the Worker.
		forget();
		all = await everyone(db);
	}
	const countryUsers = row.country ? all.filter((user) => user.country === row.country) : [];
	return {
		login: row.login,
		role: roleOf(row),
		name: row.name,
		avatar_url: row.avatar_url,
		bio: row.bio,
		company: row.company,
		location: row.location,
		country: row.country,
		website: row.website,
		followers: row.followers,
		repos: row.repos,
		joined_at: row.joined_at,
		refreshed_at: row.refreshed_at,
		tracked: all.length,
		country_tracked: countryUsers.length,
		country_rank: row.country ? countryUsers.filter((user) => user.github_id !== row.github_id && user.c_1y > row.c_1y).length + 1 : null,
		periods: (Object.keys(PERIODS) as Period[]).map((period) => {
			const column = PERIODS[period];
			return { period, count: row[column], rank: all.filter((user) => user.github_id !== row.github_id && user[column] > row[column]).length + 1 };
		}),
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
	forget();
	return user.login;
}

// The free plan allows 50 subrequests per run. A refresh takes at most two, and the contributors one.
const BATCH = 20;
const PARALLEL = 5;
/** GitHub counts per day, so checking anyone more often only uses up database writes. */
const REST = 55 * 60_000;

/** Refreshes the users checked longest ago. The contributors are read too if `contributors` is set. */
export async function refreshUsers(env: Env, contributors: boolean) {
	const { results } = await env.DB.prepare("SELECT github_id, node_id, login, years FROM users WHERE checked_at <= ? ORDER BY checked_at LIMIT ?")
		.bind(Date.now() - REST, BATCH)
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
	if (contributors && !limited) {
		try {
			const ids = JSON.stringify(await fetchContributors(env.GITHUB_TOKEN, REPO));
			await env.DB.prepare("UPDATE users SET contributor = NOT contributor WHERE contributor <> (github_id IN (SELECT value FROM json_each(?)))").bind(ids).run();
		} catch (error) {
			console.error(JSON.stringify({ message: "contributors not read", error: String(error) }));
		}
	}
	console.log(JSON.stringify({ message: "refresh done", ...tally, limited }));
}
