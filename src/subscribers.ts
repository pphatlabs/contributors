import type { MailProblem } from "./api";
import { forget } from "./board";
import { topWeeks } from "./feed";
import { confirmMail, giftMail, linkMail, weeklyMail, welcomeMail, type Mail, type Receiver, type Standing } from "./mail";
import { standingOf } from "./users";

/** The domain has to be verified in Resend. */
const FROM = "TopContributor <weekly@topcontributor.dev>";

/**
 * Resend's free plan sends 100 emails per UTC day and 3,000 a month. The two kinds share them, so that a rush of
 * new subscribers can't hold up the weekly email. If there are more readers than fit in a day, the rest get it
 * on the days after: up to 490 a week. Emails about gifts and to new users get what the two leave. With a paid plan, raise all.
 */
const DAILY = 100;
const CONFIRMS = 25;
const WEEKLY = 70;
/** How many addresses one person can ask per day to get their rank. */
const LINKS = 3;

const HOUR = 60 * 60_000;
const DAY = 24 * HOUR;
/** An address that wasn't confirmed by then is deleted. The policy in public/shared.js says so. */
const PATIENCE = 7 * DAY;

export const hex = (bytes: Uint8Array) => Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
const midnight = (now: number) => now - (now % DAY);
/** The Monday that this UTC week began with. */
const mondayOf = (now: number) => new Date(now - ((new Date(now).getUTCDay() + 6) % 7) * DAY).toISOString().slice(0, 10);

/** Gmail ignores the dots in a name, so with and without them is one inbox. For other providers it is someone else's. */
const undotted = (email: string) => email.replace(/^[^@]+(?=@(gmail|googlemail)\.com$)/i, (name) => name.replaceAll(".", ""));

export function parseEmail(input: unknown): string | null {
	if (typeof input !== "string") return null;
	const email = undotted(input.trim());
	return email.length <= 254 && /^[\w.!#$%&'*+/=?^`{|}~-]{1,64}@([a-z\d]([a-z\d-]{0,61}[a-z\d])?\.)+[a-z][a-z\d-]{0,61}[a-z\d]$/i.test(email) ? email : null;
}

/** Up to 100 at once, which counts as one request. Throws unless Resend took them all. */
async function deliver(key: string, mails: (Mail & { to: string; headers?: Record<string, string> })[]) {
	const body = JSON.stringify(mails.map((mail) => ({ from: FROM, ...mail })));
	const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(body));
	const response = await fetch("https://api.resend.com/emails/batch", {
		method: "POST",
		headers: {
			Authorization: `Bearer ${key}`,
			"Content-Type": "application/json",
			// Resend refuses requests without one.
			"User-Agent": "cloudflare-worker",
			// If the answer got lost, the next try has the same content, and Resend doesn't send it twice.
			"Idempotency-Key": hex(new Uint8Array(hash)),
		},
		body,
		signal: AbortSignal.timeout(15_000),
	});
	const answer = await response.text();
	if (!response.ok) throw new Error(`Resend answered ${response.status}: ${answer.slice(0, 200)}`);
}

/** Without a key, only for work on the site: `blocked` has checked that. The email goes to the terminal instead. */
async function sendOne(env: Env, to: string, mail: Mail & { headers?: Record<string, string> }) {
	if (env.RESEND_API_KEY) await deliver(env.RESEND_API_KEY, [{ to, ...mail }]);
	else console.log(`No RESEND_API_KEY, so this email was not sent.\nTo: ${to}\nSubject: ${mail.subject}\n\n${mail.text}`);
}

/** The "Unsubscribe" button of mail programs, which Gmail and Yahoo ask for. */
const leaving = (origin: string, token: string) => ({ "List-Unsubscribe": `<${origin}/unsubscribe?token=${token}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" });

/** Why no email that asks for a confirmation can be sent now, if so. */
async function blocked(env: Env, origin: string, now: number): Promise<MailProblem | null> {
	if (!env.RESEND_API_KEY && new URL(origin).hostname !== "localhost") {
		console.error(JSON.stringify({ message: "confirmation not sent", error: "RESEND_API_KEY is not set" }));
		return "failed";
	}
	const asked = await env.DB.prepare("SELECT (SELECT COUNT(*) FROM subscribers WHERE asked_at >= ?1) + (SELECT COUNT(*) FROM email_links WHERE asked_at >= ?1) AS count")
		.bind(midnight(now))
		.first<{ count: number }>();
	return asked!.count >= CONFIRMS ? "full" : null;
}

/**
 * Asks the owner of the address whether they want this person's rank in their weekly email. Until they agree,
 * nothing changes for them, whether they are subscribed or not.
 */
export async function askToLink(env: Env, email: string, { github_id, login }: { github_id: number; login: string }, origin: string): Promise<MailProblem | null> {
	const now = Date.now();
	const problem = await blocked(env, origin, now);
	if (problem) return problem;
	const mine = await env.DB.prepare("SELECT COUNT(*) AS count FROM email_links WHERE github_id = ? AND asked_at >= ?").bind(github_id, now - DAY).first<{ count: number }>();
	if (mine!.count >= LINKS) return "busy";
	const row = await env.DB.prepare(
		`INSERT INTO email_links (email, token, github_id, asked_at) VALUES (?1, ?2, ?3, ?4)
		ON CONFLICT (email) DO UPDATE SET token = ?2, github_id = ?3, asked_at = ?4 WHERE asked_at < ?5
		RETURNING email, token`,
	)
		.bind(email, hex(crypto.getRandomValues(new Uint8Array(24))), github_id, now, now - DAY)
		.first<{ email: string; token: string }>();
	if (!row) return null;
	try {
		await sendOne(env, row.email, await linkMail(origin, row.token, login));
		return null;
	} catch (error) {
		console.error(JSON.stringify({ message: "confirmation not sent", error: String(error) }));
		await env.DB.prepare("UPDATE email_links SET asked_at = 0 WHERE token = ?").bind(row.token).run();
		return "failed";
	}
}

/** The owner of the address agrees, which also subscribes them if they weren't. False if the link is too old. */
export async function confirmLink(db: D1Database, token: string): Promise<boolean> {
	const now = Date.now();
	const [added] = await db.batch([
		db
			.prepare(
				`INSERT INTO subscribers (email, token, asked_at, confirmed_at, week, github_id)
				SELECT email, ?1, asked_at, ?2, ?3, github_id FROM email_links WHERE token = ?4
				ON CONFLICT (email) DO UPDATE SET github_id = excluded.github_id, confirmed_at = COALESCE(confirmed_at, ?2), week = COALESCE(week, ?3)`,
			)
			.bind(hex(crypto.getRandomValues(new Uint8Array(24))), now, mondayOf(now), token),
		db.prepare("DELETE FROM email_links WHERE token = ?").bind(token),
	]);
	return added!.meta.changes > 0;
}

/**
 * Asks the address to confirm. Says the same whether it was new or not, so that nobody can find out who
 * subscribed. Null if all went well.
 */
export async function subscribe(env: Env, email: string, origin: string): Promise<MailProblem | null> {
	const now = Date.now();
	const problem = await blocked(env, origin, now);
	if (problem) return problem;
	// Nothing comes back for who is subscribed already, or was asked within the day: a stranger can't fill up an inbox.
	const row = await env.DB.prepare(
		`INSERT INTO subscribers (email, token, asked_at) VALUES (?1, ?2, ?3)
		ON CONFLICT (email) DO UPDATE SET asked_at = ?3 WHERE confirmed_at IS NULL AND asked_at < ?4
		RETURNING id, email, token`,
	)
		.bind(email, hex(crypto.getRandomValues(new Uint8Array(24))), now, now - DAY)
		.first<{ id: number; email: string; token: string }>();
	if (!row) return null;
	try {
		await sendOne(env, row.email, await confirmMail(origin, row.token));
		return null;
	} catch (error) {
		console.error(JSON.stringify({ message: "confirmation not sent", error: String(error) }));
		// So that they can try again right away.
		await env.DB.prepare("UPDATE subscribers SET asked_at = 0 WHERE id = ?").bind(row.id).run();
		return "failed";
	}
}

/** False if the link is too old. The first weekly email is the one of next Monday. */
export async function confirm(db: D1Database, token: string): Promise<boolean> {
	const now = Date.now();
	const { meta } = await db
		.prepare("UPDATE subscribers SET confirmed_at = COALESCE(confirmed_at, ?), week = COALESCE(week, ?) WHERE token = ?")
		.bind(now, mondayOf(now), token)
		.run();
	return meta.changes > 0;
}

export async function unsubscribe(db: D1Database, token: string) {
	await db.batch([
		db.prepare("DELETE FROM subscribers WHERE token = ?").bind(token),
		// The answer stays, so that we don't ask again.
		db.prepare("UPDATE gift_mail SET email = NULL WHERE token = ?").bind(token),
	]);
	// The verified badge goes with the address.
	forget();
}

/** Where these people stood on that Monday, and on the one before. Who wasn't on the leaderboard then is left out. */
async function standingsOf(db: D1Database, ids: number[], week: string, last: string): Promise<Map<number, Standing>> {
	if (!ids.length) return new Map();
	const { results } = await db
		.prepare(
			`SELECT users.github_id, users.login, users.name, now.r_7d AS rank, now.c_7d AS count, before.r_7d AS last, snapshots.tracked
			FROM users
			JOIN rank_history AS now ON now.github_id = users.github_id AND now.day = ?1
			JOIN snapshots ON snapshots.day = ?1
			LEFT JOIN rank_history AS before ON before.github_id = users.github_id AND before.day = ?2
			WHERE users.github_id IN (SELECT value FROM json_each(?3))`,
		)
		.bind(week, last, JSON.stringify(ids))
		.all<Standing & { github_id: number }>();
	return new Map(results.map((row) => [row.github_id, row]));
}

/** Sends the week's top 10 to who hasn't had it, as far as today's share goes. Called every hour. Never throws. */
export async function sendWeekly(env: Env, now: Date, origin: string) {
	const time = now.getTime();
	try {
		await env.DB.prepare("DELETE FROM subscribers WHERE confirmed_at IS NULL AND asked_at < ?").bind(time - PATIENCE).run();
		await env.DB.prepare("DELETE FROM email_links WHERE asked_at < ?").bind(time - PATIENCE).run();
		// Addresses from before dots were removed. If the one without is there too, both stay: each was confirmed.
		for (const table of ["subscribers", "email_links"]) {
			await env.DB.prepare(`UPDATE OR IGNORE ${table} SET email = replace(substr(email, 1, instr(email, '@') - 1), '.', '') || substr(email, instr(email, '@'))
				WHERE email LIKE '%.%@gmail.com' OR email LIKE '%.%@googlemail.com'`).run();
		}
		if (!env.RESEND_API_KEY) return;

		const week = mondayOf(time);
		const sent = await env.DB.prepare("SELECT COUNT(*) AS count FROM subscribers WHERE sent_at >= ?").bind(midnight(time)).first<{ count: number }>();
		const left = WEEKLY - sent!.count;
		if (left <= 0) return;
		const { results: readers } = await env.DB.prepare("SELECT id, email, token, github_id FROM subscribers WHERE confirmed_at IS NOT NULL AND week < ? ORDER BY id LIMIT ?")
			.bind(week, left)
			.all<{ id: number; email: string; token: string; github_id: number | null }>();
		if (!readers.length) return;

		const weeks = await topWeeks(env.DB);
		const places = weeks.filter((place) => place.day === week);
		// Monday's ranks aren't saved, or this copy of the Worker read them before they were. The next hour tries again.
		if (!places.length) return;
		const last = mondayOf(time - 7 * DAY);
		const before = weeks.filter((place) => place.day === last);
		const standings = await standingsOf(env.DB, readers.flatMap(({ github_id }) => github_id ?? []), week, last);

		await deliver(
			env.RESEND_API_KEY,
			await Promise.all(
				readers.map(async ({ email, token, github_id }) => ({
					to: email,
					...(await weeklyMail(origin, token, { places, before, me: github_id === null ? undefined : standings.get(github_id), invite: github_id === null })),
					headers: leaving(origin, token),
				})),
			),
		);
		await env.DB.prepare("UPDATE subscribers SET week = ?, sent_at = ? WHERE id IN (SELECT value FROM json_each(?))")
			.bind(week, time, JSON.stringify(readers.map(({ id }) => id)))
			.run();
		console.log(JSON.stringify({ message: "weekly email sent", week, readers: readers.length }));
	} catch (error) {
		console.error(JSON.stringify({ message: "weekly email not sent", error: String(error) }));
	}
}

/** How many emails of other kinds may still go out today. Who was welcomed counts, and earlier emails about gifts don't. */
async function roomToday(env: Env, now: number) {
	const sent = await env.DB.prepare(`SELECT (SELECT COUNT(*) FROM subscribers WHERE confirmed_at IS NOT NULL AND (week < ?1 OR sent_at >= ?2)) AS weekly,
		(SELECT COUNT(*) FROM gift_mail WHERE email IS NOT NULL AND answered_at >= ?2) AS welcomed`)
		.bind(mondayOf(now), midnight(now))
		.first<{ weekly: number; welcomed: number }>();
	return DAILY - CONFIRMS - Math.min(WEEKLY, sent!.weekly) - sent!.welcomed;
}

/** Without a key, emails only go to the terminal, and only for work on the site. */
function needKey(env: Env, origin: string) {
	if (!env.RESEND_API_KEY && new URL(origin).hostname !== "localhost") throw new Error("RESEND_API_KEY is not set");
}

/** Welcomes someone whose address was just stored. If today's emails are used up, they don't get one. Never throws. */
export async function welcome(env: Env, github_id: number, origin: string) {
	try {
		needKey(env, origin);
		const [person, standing, room] = await Promise.all([
			env.DB.prepare("SELECT m.email, m.token, u.login, u.name, u.avatar_url FROM gift_mail m JOIN users u USING (github_id) WHERE m.github_id = ? AND m.email IS NOT NULL")
				.bind(github_id)
				.first<{ email: string; token: string; login: string; name: string | null; avatar_url: string }>(),
			standingOf(env.DB, github_id),
			roomToday(env, Date.now()),
		]);
		if (!person) return;
		// They are in that count themselves.
		if (room < 0) throw new Error("Today's emails are used up");
		await sendOne(env, person.email, { ...(await welcomeMail(origin, { ...person, ...standing })), headers: leaving(origin, person.token) });
	} catch (error) {
		console.error(JSON.stringify({ message: "welcome email not sent", error: String(error) }));
	}
}

/**
 * Tells people what they were given, as far as today's emails go, and says how many it told. Null if that failed.
 * Never throws: they have the gift either way. Earlier ones of the same day aren't counted. If Resend refuses for
 * that, the weekly email goes out on the day after.
 */
export async function tellOfGifts(env: Env, receivers: Receiver[], terms: Parameters<typeof giftMail>[2], origin: string): Promise<number | null> {
	if (!receivers.length) return 0;
	try {
		needKey(env, origin);
		const told = receivers.slice(0, Math.max(0, await roomToday(env, Date.now())));
		const mails = await Promise.all(told.map(async (receiver) => ({ to: receiver.email, ...(await giftMail(origin, receiver, terms)), headers: leaving(origin, receiver.token) })));
		if (env.RESEND_API_KEY && mails.length) await deliver(env.RESEND_API_KEY, mails);
		else for (const mail of mails) await sendOne(env, mail.to, mail);
		return told.length;
	} catch (error) {
		console.error(JSON.stringify({ message: "gift email not sent", error: String(error) }));
		return null;
	}
}
