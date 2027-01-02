/** Everyone on the leaderboard, without the parts that only their own page shows. */
export interface Entry {
	github_id: number;
	login: string;
	name: string | null;
	avatar_url: string;
	country: string | null;
	contributor: number;
	claimed: boolean;
	c_24h: number;
	c_7d: number;
	c_1m: number;
	c_1y: number;
	c_total: number;
	refreshed_at: number;
}

/**
 * D1 bills every row a query reads, and ranking has to read them all. So the Worker reads everyone once,
 * keeps them for this long, and works out the lists, searches and ranks itself.
 */
const KEEP = 2 * 60_000;
let kept: { at: number; entries: Entry[] } | undefined;

/** Makes the next page read the database again. Only this copy of the Worker forgets; others wait. */
export function forget() {
	kept = undefined;
}

/** Since then, the sign-in page asks for the email address. */
const ASKED_SINCE = Date.UTC(2027, 0, 2, 4, 41);
/**
 * Whether a profile gets the verified badge, which is `claimed` everywhere outside this Worker: who shares their email address,
 * and who claimed before that was asked, until they answer. For a query with `c` of claims and `m` of gift_mail, each joined or empty.
 */
export const VERIFIED = `(c.github_id IS NOT NULL AND (m.email IS NOT NULL OR (m.github_id IS NULL AND c.claimed_at < ${ASKED_SINCE})))`;

/** Only a mark beside a name, so the lists work without. */
async function claimed(db: D1Database): Promise<Set<number>> {
	try {
		const { results } = await db.prepare(`SELECT c.github_id FROM claims c LEFT JOIN gift_mail m USING (github_id) WHERE ${VERIFIED}`).all<{ github_id: number }>();
		return new Set(results.map((claim) => claim.github_id));
	} catch (error) {
		console.error(JSON.stringify({ message: "claims not read", error: String(error) }));
		return new Set();
	}
}

export async function everyone(db: D1Database): Promise<Entry[]> {
	const now = Date.now();
	if (kept && now - kept.at < KEEP) return kept.entries;
	try {
		const [{ results }, claims] = await Promise.all([
			db.prepare("SELECT github_id, login, name, avatar_url, country, contributor, c_24h, c_7d, c_1m, c_1y, c_total, refreshed_at FROM users").all<Omit<Entry, "claimed">>(),
			claimed(db),
		]);
		const entries = results.map((user) => ({ ...user, claimed: claims.has(user.github_id) }));
		kept = { at: now, entries };
		return entries;
	} catch (error) {
		// An old list is better than none, such as when the day's free reads are used up.
		if (!kept) throw error;
		console.error(JSON.stringify({ message: "showing the last list", error: String(error) }));
		return kept.entries;
	}
}
