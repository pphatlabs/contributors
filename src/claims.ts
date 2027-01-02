import { SECTIONS, unfit } from "../public/shared.js";
import type { SKIPPED, Terms } from "../public/shared.js";
import type { Account, BadgeChoice, MailProblem } from "./api";
import { forget, VERIFIED } from "./board";
import type { Receiver } from "./mail";
import { askToLink, hex, parseEmail } from "./subscribers";
import { addUser, awardsOf, Banned, CLAIM_BORDER, CREATOR, dayOf, findUser, Removed, standingOf } from "./users";

/** Claiming a profile: signing in with GitHub, and what people can then do with their own profile. */

const DAY = 24 * 60 * 60_000;
/** The policy in public/shared.js says so. */
export const SESSION_DAYS = 7;

export interface Session {
	hash: string;
	github_id: number;
	login: string;
	/** Their name on the leaderboard, if they are on it and claimed it. */
	listed: string | null;
	/** Whether they said yes or no to emails about gifts. */
	answered: number;
}

const random = () => hex(crypto.getRandomValues(new Uint8Array(32)));
const sha256 = async (text: string) => new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));

const callback = (origin: string) => `${origin}/auth/github/callback`;

/**
 * Where to send someone to sign in, and what their browser has to bring back. Null if it isn't set up.
 * With a login, GitHub suggests that account. `choose` lets them pick another than the one they use at GitHub.
 * `accept` if they accepted the policy. Only then is GitHub asked for their email address.
 */
export async function startSignIn(env: Env, origin: string, login: string | null, choose: boolean, accept: boolean) {
	if (!env.GITHUB_CLIENT_ID || !env.GITHUB_CLIENT_SECRET) return null;
	const [state, verifier] = [random(), random()];
	const challenge = btoa(String.fromCharCode(...(await sha256(verifier)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
	// Without a scope, GitHub only tells us what everyone can see.
	const query = new URLSearchParams({ client_id: env.GITHUB_CLIENT_ID, redirect_uri: callback(origin), state, code_challenge: challenge, code_challenge_method: "S256" });
	if (accept) query.set("scope", "user:email");
	if (login) query.set("login", login);
	if (choose) query.set("prompt", "select_account");
	return { url: `https://github.com/login/oauth/authorize?${query}`, cookie: [state, verifier, login ?? "", accept ? "accept" : ""].join(".") };
}

/** The main address of an account. Null if it has none that is verified, and "refused" if GitHub doesn't tell us. */
async function emailOf(headers: Record<string, string>): Promise<string | null> {
	try {
		const answer = await fetch("https://api.github.com/user/emails", { headers, signal: AbortSignal.timeout(15_000) });
		// A GitHub App ignores the scope, and needs this permission instead.
		if (!answer.ok) throw new Error(`GitHub answered ${answer.status}. Does the GitHub App have the account permission "Email addresses"?`);
		const main = (await answer.json<{ email: unknown; primary: boolean; verified: boolean }[]>()).find(({ primary, verified }) => primary && verified);
		const email = parseEmail(main?.email);
		return email && !/@users\.noreply\.github\.com$/i.test(email) ? email : null;
	} catch (error) {
		console.error(JSON.stringify({ message: "no email from GitHub", error: String(error) }));
		return "refused";
	}
}

/** Who signed in, with their email address if they accepted that. GitHub's token is used here, and kept nowhere. */
async function whoIs(env: Env, origin: string, code: string, verifier: string, accept: boolean) {
	const headers = { Accept: "application/json", "User-Agent": "contributors-leaderboard" };
	const exchange = await fetch("https://github.com/login/oauth/access_token", {
		method: "POST",
		headers: { ...headers, "Content-Type": "application/json" },
		body: JSON.stringify({ client_id: env.GITHUB_CLIENT_ID, client_secret: env.GITHUB_CLIENT_SECRET, code, redirect_uri: callback(origin), code_verifier: verifier }),
		signal: AbortSignal.timeout(15_000),
	});
	const { access_token: token, error } = await exchange.json<{ access_token?: string; error?: string }>();
	if (!exchange.ok || !token) throw new Error(`GitHub refused the code: ${exchange.status} ${error ?? ""}`);
	const signed = { ...headers, Authorization: `Bearer ${token}` };
	const answer = await fetch("https://api.github.com/user", { headers: signed, signal: AbortSignal.timeout(15_000) });
	if (!answer.ok) throw new Error(`GitHub answered ${answer.status}`);
	const { id, login } = await answer.json<{ id: unknown; login: unknown }>();
	if (!Number.isSafeInteger(id) || typeof login !== "string") throw new Error("GitHub didn't say who this is");
	return { id: id as number, login, email: accept ? await emailOf(signed) : null };
}

/** Gives back the cookie. Only its hash is stored. */
async function openSession(db: D1Database, github_id: number, login: string) {
	const token = random();
	await db.prepare("INSERT INTO sessions (hash, github_id, login, expires_at) VALUES (?, ?, ?, ?)")
		.bind(hex(await sha256(token)), github_id, login, Date.now() + SESSION_DAYS * DAY)
		.run();
	return token;
}

/**
 * Signs in without GitHub, as the listed user that DEV_LOGIN in .dev.vars names, and claims their profile as GitHub's sign-in does. Null anywhere but on localhost,
 * which no deployed Worker answers to, so setting DEV_LOGIN there by mistake lets nobody in.
 */
export async function devSignIn(env: Env, hostname: string) {
	if (hostname !== "localhost" || !env.DEV_LOGIN) return null;
	const user = await findUser(env.DB, env.DEV_LOGIN);
	if (!user) return null;
	await claim(env, user);
	return { token: await openSession(env.DB, user.github_id, user.login), login: user.login };
}

/** Signs someone in and claims their profile, adding it if it isn't there yet and `mayAdd` is set. With `accept`, also keeps their email address. Gives back the cookie, whether they weren't added for that reason, what is wrong with the address if there is none, and whom to welcome. */
export async function finishSignIn(env: Env, origin: string, code: string, verifier: string, mayAdd: boolean, accept: boolean) {
	const { id, login, email } = await whoIs(env, origin, code, verifier, accept);
	const token = await openSession(env.DB, id, login);
	const address = email === "refused" ? null : email;
	let fresh = false;
	try {
		await claim(env, { github_id: id, login }, mayAdd);
		if (address) fresh = await answerGiftMail(env.DB, id, address);
	} catch (error) {
		if (error instanceof Banned) return { token, banned: true, problem: null, welcome: null };
		// They left, and signing in alone doesn't bring them back. The page offers that.
		if (!(error instanceof Removed)) console.error(JSON.stringify({ message: "claim failed", login, error: String(error) }));
	}
	return { token, banned: false, problem: !accept || address ? null : email ? ("emailoff" as const) : ("noemail" as const), welcome: fresh ? id : null };
}

/** Whether we may email someone about gifts: the address if so, and null if not. The verified badge comes and goes with it. True if they never answered before. */
export async function answerGiftMail(db: D1Database, github_id: number, email: string | null) {
	const token = hex(crypto.getRandomValues(new Uint8Array(24)));
	const row = await db.prepare("INSERT INTO gift_mail (github_id, email, token, answered_at) VALUES (?, ?, ?, ?) ON CONFLICT (github_id) DO UPDATE SET email = excluded.email, answered_at = excluded.answered_at RETURNING token")
		.bind(github_id, email, token, Date.now())
		.first<{ token: string }>();
	forget();
	// The first token stays.
	return row!.token === token;
}

/** Whether to ask someone for that on their own profile. Not if GitHub's sign-in isn't set up, which the address comes from. */
export const asksForEmail = (env: Env, session: Session) => !session.answered && Boolean(env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET);

async function claim(env: Env, { github_id, login }: Pick<Session, "github_id" | "login">, mayAdd = true) {
	const mark = () => env.DB.prepare("INSERT OR IGNORE INTO claims (github_id, claimed_at) SELECT github_id, ? FROM users WHERE github_id = ?").bind(Date.now(), github_id).run();
	const listed = await env.DB.prepare("SELECT 1 FROM users WHERE github_id = ?").bind(github_id).first();
	if (!listed && !mayAdd) throw new Banned(login);
	if (!listed) await addUser(env, login, github_id);
	await mark();
	forget();
}

export async function sessionOf(db: D1Database, cookie: string | undefined): Promise<Session | null> {
	if (!cookie) return null;
	return db.prepare(`SELECT sessions.hash, sessions.github_id, sessions.login, users.login AS listed, gift_mail.github_id IS NOT NULL AS answered FROM sessions
		LEFT JOIN claims ON claims.github_id = sessions.github_id LEFT JOIN users ON users.github_id = claims.github_id LEFT JOIN gift_mail ON gift_mail.github_id = sessions.github_id
		WHERE sessions.hash = ? AND sessions.expires_at > ?`).bind(hex(await sha256(cookie)), Date.now()).first<Session>();
}

export const signOut = (db: D1Database, { hash }: Session) => db.prepare("DELETE FROM sessions WHERE hash = ?").bind(hash).run();

/** What the page at /claim shows. */
export async function accountOf(env: Env, session: Session | null): Promise<Account> {
	const available = Boolean(env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET);
	if (!session) return { available, user: null };
	// All at once: each question that waits for another is one more trip to the database.
	const [row, weekly, standing, { offers }, mail] = await Promise.all([
		env.DB.prepare("SELECT users.login, users.name, users.avatar_url FROM users JOIN claims USING (github_id) WHERE github_id = ?").bind(session.github_id).first<{ login: string; name: string | null; avatar_url: string }>(),
		env.DB.prepare("SELECT 1 FROM subscribers WHERE github_id = ? AND confirmed_at IS NOT NULL").bind(session.github_id).first(),
		session.listed ? standingOf(env.DB, session.github_id) : { tracked: 0, periods: [] },
		awardsOf(env.DB, session.github_id),
		env.DB.prepare("SELECT email FROM gift_mail WHERE github_id = ?").bind(session.github_id).first<{ email: string | null }>(),
	]);
	const known = row ?? { login: session.login, name: null, avatar_url: `https://avatars.githubusercontent.com/u/${session.github_id}` };
	return { available, user: { ...known, ...standing, listed: Boolean(row), creator: session.github_id === CREATOR, weekly: Boolean(weekly), gift_mail: mail?.email ?? null, ask_email: asksForEmail(env, session), offers } };
}

/** What the page that claims this profile shows. Null if nobody has that name. */
export async function claimOf(env: Env, session: Session | null, login: string): Promise<Account | null> {
	const [row, account] = await Promise.all([
		env.DB.prepare(`SELECT u.github_id, u.login, u.avatar_url, ${VERIFIED} AS claimed FROM users u LEFT JOIN claims c USING (github_id) LEFT JOIN gift_mail m USING (github_id) WHERE u.login = ? COLLATE NOCASE`)
			.bind(login)
			.first<{ github_id: number; login: string; avatar_url: string; claimed: number }>(),
		accountOf(env, session),
	]);
	if (!row) return null;
	const profile = { login: row.login, avatar_url: row.avatar_url, claimed: !!row.claimed, mine: row.github_id === session?.github_id };
	return { ...account, profile };
}

/** Whether this signed-in person owns the claimed profile at this address. */
export const ownsClaimedProfile = (session: Session | null, login: string) => session?.listed?.toLowerCase() === login.toLowerCase();

/** Saves the default profile border, or one the claimed user has: from a country Yearly #1, their claim or the creator of the site. */
export async function setProfileBorder(db: D1Database, { github_id }: Session, borderYear: string | null): Promise<boolean> {
	if (borderYear !== null && borderYear !== "default" && !/^\d{4}$/.test(borderYear)) return false;
	const given = borderYear !== null && (await awardsOf(db, github_id)).given_borders.includes(borderYear);
	const saved = await db.prepare(`UPDATE claims
		SET border_year = ?
		WHERE github_id = ?
		AND (? IS NULL OR ? = 'default' OR (? = ? AND claimed_at < ?) OR ? OR EXISTS (
			SELECT 1 FROM users
			JOIN country_places ON country_places.github_id = users.github_id AND country_places.country = users.country
			WHERE users.github_id = claims.github_id AND country_places.period = ? AND length(country_places.period) = 4 AND country_places.rank = 1
		))
		RETURNING github_id`)
		.bind(borderYear, github_id, borderYear, borderYear, borderYear, CLAIM_BORDER.year, CLAIM_BORDER.before, Number(given), borderYear)
		.first<{ github_id: number }>();
	return Boolean(saved);
}

/** Saves which badges the claimed user shows, and their order. `order` has all that they have now, by id. */
export async function setBadges(db: D1Database, { github_id }: Session, order: string[], shown: string[]): Promise<boolean> {
	const valid = order.length > 0 && order.length <= 40 && new Set(order).size === order.length && order.every((id) => /^[a-z\d-]{1,40}$/.test(id));
	const claim = valid && (await db.prepare("SELECT badges FROM claims WHERE github_id = ?").bind(github_id).first<{ badges: string | null }>());
	if (!claim) return false;
	const before: BadgeChoice = claim.badges ? JSON.parse(claim.badges) : { order: [], hidden: [] };
	// Some badges come and go, like the rank in the country. What was chosen for those stays.
	const gone = (id: string) => !order.includes(id);
	const choice: BadgeChoice = {
		order: [...order, ...before.order.filter(gone)].slice(0, 40),
		hidden: [...order.filter((id) => !shown.includes(id)), ...before.hidden.filter(gone)].slice(0, 40),
	};
	await db.prepare("UPDATE claims SET badges = ? WHERE github_id = ?").bind(JSON.stringify(choice), github_id).run();
	return true;
}

/** Saves the order of the cards on the claimed user's profile, and which of them show. At least one has to. */
export async function setSections(db: D1Database, { github_id }: Session, order: string[], shown: string[]): Promise<boolean> {
	if (!order.length || new Set(order).size !== order.length || !order.every((id) => SECTIONS.some((section) => section.id === id)) || !order.some((id) => shown.includes(id))) return false;
	return Boolean(await db.prepare("UPDATE claims SET sections = ? WHERE github_id = ? RETURNING github_id").bind(JSON.stringify(order.map((id) => (shown.includes(id) ? id : `-${id}`))), github_id).first());
}

/** Forgets what the claimed user chose for their achievements or cards: the default order again, with all of them on. */
export async function resetChoice(db: D1Database, { github_id }: Session, what: "badges" | "sections") {
	await db.prepare(`UPDATE claims SET ${what} = NULL WHERE github_id = ?`).bind(github_id).run();
}

/** Takes someone off the leaderboard for good, with their history. They stay signed in, so that they can undo it. */
export async function leave(db: D1Database, { github_id }: Session) {
	await db.batch([
		db.prepare("INSERT OR IGNORE INTO removed (github_id, removed_at) VALUES (?, ?)").bind(github_id, Date.now()),
		...["users", "rank_history", "country_places", "claims", "email_links", "gift_mail", "awards"].map((table) => db.prepare(`DELETE FROM ${table} WHERE github_id = ?`).bind(github_id)),
		db.prepare("UPDATE subscribers SET github_id = NULL WHERE github_id = ?").bind(github_id),
	]);
	forget();
}

/** Undoes that, except for the history. */
export async function comeBack(env: Env, session: Session) {
	const gone = await env.DB.prepare("DELETE FROM removed WHERE github_id = ? RETURNING removed_at").bind(session.github_id).first<{ removed_at: number }>();
	try {
		await claim(env, session);
	} catch (error) {
		// Still off the leaderboard, so others still can't add them.
		if (gone) await env.DB.prepare("INSERT OR IGNORE INTO removed (github_id, removed_at) VALUES (?, ?)").bind(session.github_id, gone.removed_at).run();
		throw error;
	}
}

/** Only for a profile that is claimed and listed, as there is no rank to send otherwise. */
export async function linkEmail(env: Env, session: Session, email: string, origin: string): Promise<MailProblem | null> {
	const claimed = await env.DB.prepare("SELECT 1 FROM claims WHERE github_id = ?").bind(session.github_id).first();
	return claimed ? askToLink(env, email, session, origin) : "failed";
}

/** They stay subscribed to the top 10. */
export const unlinkEmail = (db: D1Database, { github_id }: Session) => db.prepare("UPDATE subscribers SET github_id = NULL WHERE github_id = ?").bind(github_id).run();

/** Deletes the sessions and the gifts that have ended. Both already count for nothing. In one batch, which is one of the 50 requests of a run. */
export async function forgetEnded(db: D1Database, now: Date) {
	try {
		await db.batch([
			db.prepare("DELETE FROM sessions WHERE expires_at <= ?").bind(now.getTime()),
			db.prepare("DELETE FROM awards WHERE until < ?").bind(dayOf(now.getTime())),
		]);
	} catch (error) {
		console.error(JSON.stringify({ message: "old sessions and gifts not deleted", error: String(error) }));
	}
}

/** Finds people by their names, or everyone, with what the terms of a gift ask about. By name in lower case. */
async function peopleNamed(db: D1Database, logins: string[] | null) {
	const { results } = await db.prepare(`SELECT u.github_id, u.login, u.country, u.c_1y AS year, ${VERIFIED} AS claimed FROM users u LEFT JOIN claims c USING (github_id) LEFT JOIN gift_mail m USING (github_id)
		${logins ? "WHERE u.login COLLATE NOCASE IN (SELECT value FROM json_each(?))" : ""} ORDER BY u.refreshed_at`).bind(...(logins ? [JSON.stringify(logins)] : [])).all<{ github_id: number; login: string; country: string | null; year: number; claimed: number }>();
	// A name can pass from one account to another. The newest wins, as in findUser.
	return new Map(results.map((person) => [person.login.toLowerCase(), { ...person, claimed: Boolean(person.claimed) }]));
}

/** Who got something, or lost it, and who didn't and why, by the keys of SKIPPED. */
interface Outcome {
	done: string[];
	skipped: [login: string, why: keyof typeof SKIPPED][];
}

const onlyCreator = (session: Session) => {
	if (session.github_id !== CREATOR) throw new Error("Only the creator gives badges and borders");
};

/** Gives people badges and borders, if they fit the terms. Giving one again changes its terms, and never makes someone accept what they already have. Without names, it goes to everyone. `receivers` are those who accepted emails about it, and what is new for them. Only for the creator of the site. */
export async function giveAway(db: D1Database, session: Session, logins: string[] | null, gifts: string[], terms: Terms & { until: string | null; reason: string | null; accept: boolean }): Promise<Outcome & { receivers: Receiver[] }> {
	onlyCreator(session);
	const people = await peopleNamed(db, logins);
	const skipped: Outcome["skipped"] = [];
	const got = (logins ?? [...people.keys()]).flatMap((login) => {
		const person = people.get(login.toLowerCase());
		const why = person ? unfit(person, terms) : "nobody";
		if (why) skipped.push([person?.login ?? login, why]);
		return why ? [] : [person!];
	});
	const receivers = new Map<string, Receiver>();
	if (got.length) {
		const ids = JSON.stringify(got.map((person) => person.github_id));
		const [, fresh] = await db.batch<Omit<Receiver, "gifts"> & { gift: string }>([
			// What has ended but is still there would count as something they have.
			db.prepare("DELETE FROM awards WHERE until < ?").bind(dayOf(Date.now())),
			// Only who accepted it.
			db.prepare(`SELECT s.email, s.token, u.login, u.name, u.avatar_url, g.value AS gift FROM gift_mail s JOIN users u USING (github_id), json_each(?) g
				WHERE s.email IS NOT NULL AND s.github_id IN (SELECT value FROM json_each(?))
				AND NOT EXISTS (SELECT 1 FROM awards a WHERE a.github_id = s.github_id AND a.award = g.value) ORDER BY s.answered_at, s.github_id, g.key`)
				.bind(JSON.stringify(gifts), ids),
			db.prepare(`INSERT INTO awards (github_id, award, given_at, until, reason, pending)
				SELECT u.github_id, g.value, ?, ?, ?, ? FROM users u, json_each(?) g WHERE u.github_id IN (SELECT value FROM json_each(?))
				ON CONFLICT (github_id, award) DO UPDATE SET until = excluded.until, reason = excluded.reason, pending = min(pending, excluded.pending)`)
				.bind(Date.now(), terms.until, terms.reason, Number(terms.accept), JSON.stringify(gifts), ids),
		]);
		for (const { gift, ...person } of fresh!.results) {
			const known = receivers.get(person.token);
			if (known) known.gifts.push(gift);
			else receivers.set(person.token, { ...person, gifts: [gift] });
		}
	}
	return { done: got.map((person) => person.login), skipped, receivers: [...receivers.values()] };
}

/** Takes badges and borders away from people, also what they have yet to accept. Only for the creator of the site. */
export async function takeAway(db: D1Database, session: Session, logins: string[], gifts: string[]): Promise<Outcome> {
	onlyCreator(session);
	const people = await peopleNamed(db, logins);
	const { results } = await db.prepare("DELETE FROM awards WHERE github_id IN (SELECT value FROM json_each(?)) AND award IN (SELECT value FROM json_each(?)) RETURNING github_id")
		.bind(JSON.stringify([...people.values()].map((person) => person.github_id)), JSON.stringify(gifts)).all<{ github_id: number }>();
	const lost = new Set(results.map((row) => row.github_id));
	const outcome: Outcome = { done: [], skipped: [] };
	for (const login of logins) {
		const person = people.get(login.toLowerCase());
		if (person && lost.has(person.github_id)) outcome.done.push(person.login);
		else outcome.skipped.push([person?.login ?? login, person ? "none" : "nobody"]);
	}
	return outcome;
}

/** The same, from everyone who has one of them. Says how many people that were. */
export async function takeFromAll(db: D1Database, session: Session, gifts: string[]) {
	onlyCreator(session);
	const { results } = await db.prepare("DELETE FROM awards WHERE award IN (SELECT value FROM json_each(?)) RETURNING github_id").bind(JSON.stringify(gifts)).all<{ github_id: number }>();
	return new Set(results.map((row) => row.github_id)).size;
}

/** Takes what they were given, or turns it down. False if it isn't waiting for them. */
export async function answerGift(db: D1Database, { github_id }: Session, gift: string, accept: boolean) {
	const waiting = "WHERE github_id = ? AND award = ? AND pending = 1 AND (until IS NULL OR until >= ?) RETURNING award";
	return Boolean(await db.prepare(accept ? `UPDATE awards SET pending = 0 ${waiting}` : `DELETE FROM awards ${waiting}`).bind(github_id, gift, dayOf(Date.now())).first());
}
