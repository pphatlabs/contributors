import type { MailProblem } from "./api";
import { topWeeks } from "./feed";
import { confirmMail, weeklyMail, type Mail } from "./mail";

/** The domain has to be verified in Resend. */
const FROM = "TopContributor <weekly@topcontributor.dev>";

/**
 * Resend's free plan sends 100 emails per UTC day and 3,000 a month. The two kinds share them, so that a rush of
 * new subscribers can't hold up the weekly email. If there are more readers than fit in a day, the rest get it
 * on the days after: up to 490 a week. With a paid plan, raise both.
 */
const CONFIRMS = 25;
const WEEKLY = 70;

const HOUR = 60 * 60_000;
const DAY = 24 * HOUR;
/** An address that wasn't confirmed by then is deleted. The policy in public/shared.js says so. */
const PATIENCE = 7 * DAY;

const hex = (bytes: Uint8Array) => Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
const midnight = (now: number) => now - (now % DAY);
/** The Monday that this UTC week began with. */
const mondayOf = (now: number) => new Date(now - ((new Date(now).getUTCDay() + 6) % 7) * DAY).toISOString().slice(0, 10);

export function parseEmail(input: unknown): string | null {
	if (typeof input !== "string") return null;
	const email = input.trim();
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

/**
 * Asks the address to confirm. Says the same whether it was new or not, so that nobody can find out who
 * subscribed. Null if all went well.
 */
export async function subscribe(env: Env, email: string, origin: string): Promise<MailProblem | null> {
	const key = env.RESEND_API_KEY;
	// For work on the site without a key: the email goes to the terminal instead.
	const local = new URL(origin).hostname === "localhost";
	if (!key && !local) {
		console.error(JSON.stringify({ message: "confirmation not sent", error: "RESEND_API_KEY is not set" }));
		return "failed";
	}
	const now = Date.now();
	const asked = await env.DB.prepare("SELECT COUNT(*) AS count FROM subscribers WHERE asked_at >= ?").bind(midnight(now)).first<{ count: number }>();
	if (asked!.count >= CONFIRMS) return "full";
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
		const mail = await confirmMail(origin, row.token);
		if (key) await deliver(key, [{ to: row.email, ...mail }]);
		else console.log(`No RESEND_API_KEY, so this email was not sent.\nTo: ${row.email}\nSubject: ${mail.subject}\n\n${mail.text}`);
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
	await db.prepare("DELETE FROM subscribers WHERE token = ?").bind(token).run();
}

/** Sends the week's top 10 to who hasn't had it, as far as today's share goes. Called every hour. Never throws. */
export async function sendWeekly(env: Env, now: Date, origin: string) {
	const time = now.getTime();
	try {
		await env.DB.prepare("DELETE FROM subscribers WHERE confirmed_at IS NULL AND asked_at < ?").bind(time - PATIENCE).run();
		if (!env.RESEND_API_KEY) return;

		const week = mondayOf(time);
		const sent = await env.DB.prepare("SELECT COUNT(*) AS count FROM subscribers WHERE sent_at >= ?").bind(midnight(time)).first<{ count: number }>();
		const left = WEEKLY - sent!.count;
		if (left <= 0) return;
		const { results: readers } = await env.DB.prepare("SELECT id, email, token FROM subscribers WHERE confirmed_at IS NOT NULL AND week < ? ORDER BY id LIMIT ?")
			.bind(week, left)
			.all<{ id: number; email: string; token: string }>();
		if (!readers.length) return;

		const weeks = await topWeeks(env.DB);
		const places = weeks.filter((place) => place.day === week);
		// Monday's ranks aren't saved, or this copy of the Worker read them before they were. The next hour tries again.
		if (!places.length) return;
		const last = mondayOf(time - 7 * DAY);
		const before = weeks.filter((place) => place.day === last);

		await deliver(
			env.RESEND_API_KEY,
			await Promise.all(
				readers.map(async ({ email, token }) => ({
					to: email,
					...(await weeklyMail(origin, token, { places, before })),
					// The "Unsubscribe" button of mail programs, which Gmail and Yahoo ask for.
					headers: { "List-Unsubscribe": `<${origin}/unsubscribe?token=${token}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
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
