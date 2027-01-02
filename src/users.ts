import type { Gift, Period, Role, UserDetail, UserList } from "./api";
import { currentStreak, GIVEN_BORDER, isAward, isGift, isNewbie, longestStreak } from "../public/shared.js";
import { everyone, forget, type Entry } from "./board";
import { countryOf, isBanned } from "./country";
import { fetchContributors, fetchStargazers, fetchUser, NotFound, RateLimited, type Snapshot } from "./github";
import { finishesOf, placesOf, ranksOf } from "./history";

/** Everyone who claimed their profile before 2027 has the border of 2026, even if they didn't end that year first in their country. */
export const CLAIM_BORDER = { year: "2026", before: Date.UTC(2027, 0, 1) };

/** Where each period's count is kept. */
const COLUMN_OF = { "24h": "c_24h", "7d": "c_7d", "1m": "c_1m", "1y": "c_1y", total: "c_total" } as const satisfies Record<Period, keyof Entry>;

export const PAGE_SIZE = 25;
const LEADERS = 4;
const NEARBY = 6;

/** This project's own repository, and the account id of who made it (@pphatdev). */
const REPO = "pphatlabs/contributors";
export const CREATOR = 65520537;

const roleOf = (user: { github_id: number; contributor: number }): Role | null =>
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

export async function listUsers(db: D1Database, { period, search, page, country }: { period: Period; search: string; page: number; country: string }): Promise<UserList> {
	const column = COLUMN_OF[period];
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
		top: sorted[0]?.[column] ?? 0,
		users: found.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map(({ user, rank }) => ({ ...person(user), count: user[column], rank, role: roleOf(user), claimed: user.claimed, newbie: isNewbie(user.added_at) })),
		tracked: all.length,
		leaders: all.filter((user) => user.c_7d > 0).sort((a, b) => b.c_7d - a.c_7d || byName(a, b)).slice(0, LEADERS).map(person),
		countries,
		unplaced: all.length - countries.reduce((sum, group) => sum + group.users, 0),
	};
}

function nearbyOf(all: Entry[], githubId: number, country: string | null): UserDetail["nearby"] {
	const here = country ? all.filter((user) => user.country === country) : [];
	const sorted = (here.length > 1 ? here : [...all]).sort((a, b) => b.c_1y - a.c_1y || byName(a, b));
	const at = sorted.findIndex((user) => user.github_id === githubId);
	const start = Math.max(0, Math.min(at - NEARBY / 2, sorted.length - NEARBY - 1));
	return {
		country: here.length > 1 ? country : null,
		users: sorted
			.slice(start, start + NEARBY + 1)
			.filter((user) => user.github_id !== githubId)
			.map((user) => ({ ...person(user), count: user.c_1y, rank: sorted.findIndex((other) => other.c_1y === user.c_1y) + 1 })),
	};
}

type Row = Omit<Snapshot, "years" | "days" | "top_repos" | "languages" | "socials"> & { country: string | null; years: string; days: string; top_repos: string; languages?: string; socials: string; refreshed_at: number; best_streak: number };

// After a rename someone else can take the old name; the entry checked last is the right one.
const byLogin = "WHERE login = ? COLLATE NOCASE ORDER BY refreshed_at DESC LIMIT 1";

/** Count and rank in each period. */
const periodsOf = (all: Entry[], one: Pick<Entry, "github_id" | (typeof COLUMN_OF)[Period]>) =>
	(Object.keys(COLUMN_OF) as Period[]).map((period) => {
		const column = COLUMN_OF[period];
		return { period, count: one[column], rank: all.filter((user) => user.github_id !== one.github_id && user[column] > one[column]).length + 1 };
	});

export type Profile = Pick<UserDetail, "login" | "bio" | "company" | "location" | "followers" | "repos" | "joined_at" | "periods" | "days">;

/** What the Web Story shows of a few people. One row read for each, as it leaves out their rank history. */
export async function profilesOf(db: D1Database, logins: string[]): Promise<Map<string, Profile>> {
	const all = await everyone(db);
	const { results } = await db
		.prepare(`SELECT github_id, login, bio, company, location, followers, repos, joined_at, days FROM users WHERE login COLLATE NOCASE IN (${logins.map(() => "?").join(", ")})`)
		.bind(...logins)
		.all<Omit<Profile, "periods" | "days"> & { github_id: number; days: string }>();
	return new Map(
		results.flatMap((row) => {
			const entry = all.find((user) => user.github_id === row.github_id);
			return entry ? [[row.login, { ...row, days: JSON.parse(row.days), periods: periodsOf(all, entry) }]] : [];
		}),
	);
}

async function everyoneWith(db: D1Database, id: number): Promise<Entry[]> {
	const all = await everyone(db);
	if (all.some((user) => user.github_id === id)) return all;
	// Added since, through another copy of the Worker.
	forget();
	return everyone(db);
}

/** Where someone on the leaderboard stands. */
export async function standingOf(db: D1Database, id: number): Promise<Pick<UserDetail, "tracked" | "periods">> {
	const all = await everyoneWith(db, id);
	const entry = all.find((user) => user.github_id === id);
	return { tracked: all.length, periods: entry ? periodsOf(all, entry) : [] };
}

/** In the table `awards` too, but not in AWARDS, as GitHub's list of stars decides who has it and nobody can give it. */
const LOVER = "lover";

/** What someone was given, without what has ended, and what they have yet to accept. Only badges, so a profile works without. */
export async function awardsOf(db: D1Database, id: number) {
	try {
		// Every column, so that profiles also work before the newest migration.
		const { results } = await db.prepare("SELECT * FROM awards WHERE github_id = ? ORDER BY award").bind(id).all<{ award: string; until?: string | null; reason?: string | null; pending?: number }>();
		const live = results.filter(({ until }) => !until || until >= dayOf(Date.now()));
		const gifts = (waiting: boolean): Gift[] => live.filter(({ award, pending }) => isGift(award) && Boolean(pending) === waiting).map(({ award, until, reason }) => ({ gift: award, reason: reason ?? null, until: until ?? null }));
		const given = gifts(false);
		return {
			awards: given.map(({ gift }) => gift).filter(isAward),
			project_lover: live.some(({ award }) => award === LOVER),
			given_borders: given.filter(({ gift }) => !isAward(gift)).map(({ gift }) => gift.slice(GIVEN_BORDER.length)),
			gifts: given,
			offers: gifts(true),
		};
	} catch (error) {
		console.error(JSON.stringify({ message: "awards not read", error: String(error) }));
		return { awards: [], project_lover: false, given_borders: [], gifts: [], offers: [] };
	}
}

export async function getUser(db: D1Database, login: string): Promise<UserDetail | null> {
	const row = await db.prepare(`SELECT * FROM users ${byLogin}`).bind(login).first<Row & { contributor: number }>();
	if (!row) return null;
	const reading = Promise.all([
		ranksOf(db, row.github_id),
		finishesOf(db, row.github_id),
		placesOf(db, row.github_id, row.country),
		awardsOf(db, row.github_id),
		// Every column, so that profiles also work before the newest migration.
		db.prepare("SELECT * FROM claims WHERE github_id = ?").bind(row.github_id).first<{ claimed_at: number; border_year: string | null; badges?: string | null; sections?: string | null }>(),
	]);
	const all = await everyoneWith(db, row.github_id);
	const [history, finishes, country_places, { awards, project_lover, given_borders, gifts }, profile] = await reading;
	const countryUsers = row.country ? all.filter((user) => user.country === row.country) : [];
	// Such as ["stats", "-about"]. A hidden card has a minus before it, and keeps its place.
	const sections: string[] | null = profile?.sections ? JSON.parse(profile.sections) : null;
	const selectedBorder = profile?.border_year;
	const claim_border = profile && profile.claimed_at < CLAIM_BORDER.before ? CLAIM_BORDER.year : null;
	const border_year = selectedBorder === "default"
		? "default"
		: selectedBorder && (selectedBorder === claim_border || given_borders.includes(selectedBorder) || country_places.some(({ period, country, rank }) => period === selectedBorder && country === row.country && rank === 1 && /^\d{4}$/.test(period)))
			? selectedBorder
			: null;
	return {
		login: row.login,
		role: roleOf(row),
		project_contributor: Boolean(row.contributor),
		project_lover,
		claimed: all.some((user) => user.github_id === row.github_id && user.claimed),
		name: row.name,
		avatar_url: row.avatar_url,
		bio: row.bio,
		company: row.company,
		location: row.location,
		country: row.country,
		website: row.website,
		followers: row.followers,
		repos: row.repos,
		top_repos: JSON.parse(row.top_repos),
		// Not there before the newest migration.
		languages: JSON.parse(row.languages ?? "[]"),
		socials: JSON.parse(row.socials),
		joined_at: row.joined_at,
		refreshed_at: row.refreshed_at,
		tracked: all.length,
		country_tracked: countryUsers.length,
		country_active: countryUsers.filter((user) => user.c_1y > 0).length,
		country_rank: row.country ? countryUsers.filter((user) => user.github_id !== row.github_id && user.c_1y > row.c_1y).length + 1 : null,
		periods: periodsOf(all, row),
		years: JSON.parse(row.years),
		missing_years: row.missing_years,
		days: JSON.parse(row.days),
		// The profile may not have been refreshed since the column was added.
		best_streak: Math.max(row.best_streak, longestStreak(JSON.parse(row.days).counts)),
		awards,
		border_year,
		claim_border,
		given_borders,
		gifts,
		badge_choice: profile?.badges ? JSON.parse(profile.badges) : null,
		sections: sections?.map((id) => id.replace(/^-/, "")) ?? null,
		hidden_sections: sections?.filter((id) => id.startsWith("-")).map((id) => id.slice(1)) ?? [],
		history,
		finishes,
		country_places,
		nearby: nearbyOf(all, row.github_id, row.country),
	};
}

export const findUser = (db: D1Database, login: string) =>
	db.prepare(`SELECT github_id, login, website FROM users ${byLogin}`).bind(login).first<{ github_id: number; login: string; website: string | null }>();

const COLUMNS = [
	"github_id", "node_id", "login", "name", "avatar_url", "bio", "company", "location", "website", "followers", "repos", "joined_at",
	"c_24h", "c_7d", "c_1m", "c_1y", "c_total", "missing_years",
] as const satisfies (keyof Snapshot)[];

/** They took themselves off the leaderboard, see src/claims.ts. */
export class Removed extends Error {}
/** The account, or whoever signed in with it, is in a banned country. */
export class Banned extends Error {}

const DAY = 86_400_000;
export const dayOf = (time: number) => new Date(time).toISOString().slice(0, 10);
const dateAfter = (day: string, days: number) => dayOf(Date.parse(day) + days * DAY);

/**
 * The longest streak so far, and when the one still going began. GitHub's calendar only covers the past year, so
 * a streak that fills it from its first day keeps the start seen before, if the last refresh was within it.
 */
function streakOf({ start, counts }: Snapshot["days"], before: { best_streak: number; streak_since: string | null; refreshed_at: number } | null) {
	const current = currentStreak(counts);
	// Today doesn't end the streak while it is still empty.
	const end = counts.at(-1) ? counts.length : counts.length - 1;
	let since = current ? dateAfter(start, end - current) : null;
	if (since === start && before?.streak_since && before.streak_since < since && dayOf(before.refreshed_at) >= since) since = before.streak_since;
	const going = since ? (Date.parse(dateAfter(start, end - 1)) - Date.parse(since)) / DAY + 1 : 0;
	return { best_streak: Math.max(before?.best_streak ?? 0, longestStreak(counts), going), streak_since: since };
}

/** Checks for that in the same step as it writes, so that a refresh under way can't bring back who has just left. */
async function save(db: D1Database, user: Snapshot) {
	const now = Date.now();
	const before = await db.prepare("SELECT best_streak, streak_since, refreshed_at FROM users WHERE github_id = ?").bind(user.github_id).first<{ best_streak: number; streak_since: string | null; refreshed_at: number }>();
	const { best_streak, streak_since } = streakOf(user.days, before);
	const columns = [...COLUMNS, "country", "years", "days", "top_repos", "languages", "socials", "best_streak", "streak_since", "added_at", "refreshed_at", "checked_at"];
	const { meta } = await db
		.prepare(
			`INSERT INTO users (${columns.join(", ")}) SELECT ${columns.map(() => "?").join(", ")}
			WHERE NOT EXISTS (SELECT 1 FROM removed WHERE github_id = ?)
			ON CONFLICT (github_id) DO UPDATE SET ${columns
				.filter((column) => column !== "github_id" && column !== "added_at")
				// Another copy of the Worker may have saved a longer one since it was read above.
				.map((column) => (column === "best_streak" ? "best_streak = MAX(best_streak, excluded.best_streak)" : `${column} = excluded.${column}`))
				.join(", ")}`,
		)
		.bind(...COLUMNS.map((column) => user[column]), countryOf(user.location), JSON.stringify(user.years), JSON.stringify(user.days), JSON.stringify(user.top_repos), JSON.stringify(user.languages), JSON.stringify(user.socials), best_streak, streak_since, now, now, now, user.github_id)
		.run();
	if (!meta.changes) throw new Removed(user.login);
}

/**
 * Reads the user from GitHub and adds them. Throws NotFound if there is no such account, or if the name now
 * belongs to another one than `id`, Removed if they don't want to be listed, and Banned if their location is in
 * a banned country. Only for adding: who is listed already stays.
 */
export async function addUser(env: Env, login: string, id?: number) {
	const user = await fetchUser(env.GITHUB_TOKEN, { login });
	if (id !== undefined && user.github_id !== id) throw new NotFound("The name belongs to another account");
	if (isBanned(env.BANNED_COUNTRIES, countryOf(user.location))) throw new Banned(user.login);
	await save(env.DB, user);
	forget();
	return user.login;
}

// The free plan allows 50 subrequests per run. A refresh takes at most two, the contributors one and the stars three.
const BATCH = 20;
const PARALLEL = 5;
/** GitHub counts per day, so checking anyone more often only uses up database writes. */
const REST = 55 * 60_000;

/** Refreshes the users checked longest ago. The contributors and the stars of this project are read too if `project` is set. */
export async function refreshUsers(env: Env, project: boolean) {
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
			// They left while this was reading them. Nothing to keep.
			if (error instanceof Removed) return;
			if (error instanceof NotFound) {
				await env.DB.batch(["users", "rank_history", "country_places", "claims", "gift_mail", "awards"].map((table) => env.DB.prepare(`DELETE FROM ${table} WHERE github_id = ?`).bind(row.github_id)));
				await env.CARDS?.delete(String(row.github_id));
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
	if (project && !limited) {
		try {
			const ids = JSON.stringify(await fetchContributors(env.GITHUB_TOKEN, REPO));
			await env.DB.prepare("UPDATE users SET contributor = NOT contributor WHERE contributor <> (github_id IN (SELECT value FROM json_each(?)))").bind(ids).run();
		} catch (error) {
			console.error(JSON.stringify({ message: "contributors not read", error: String(error) }));
		}
		try {
			const { ids, complete } = await fetchStargazers(env.GITHUB_TOKEN, REPO);
			const list = JSON.stringify(ids);
			await env.DB.batch([
				env.DB.prepare("INSERT OR IGNORE INTO awards (github_id, award, given_at) SELECT github_id, ?, ? FROM users WHERE github_id IN (SELECT value FROM json_each(?))").bind(LOVER, Date.now(), list),
				// With only the newest stars read, who isn't among them may still have an older one.
				...(complete ? [env.DB.prepare("DELETE FROM awards WHERE award = ? AND github_id NOT IN (SELECT value FROM json_each(?))").bind(LOVER, list)] : []),
			]);
		} catch (error) {
			console.error(JSON.stringify({ message: "stars not read", error: String(error) }));
		}
	}
	console.log(JSON.stringify({ message: "refresh done", ...tally, limited }));
}
