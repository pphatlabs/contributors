import type { Finishes, RankDay } from "./api";

/** Ties share a rank, as they do in the lists. */
const SAVE = `INSERT INTO rank_history (github_id, day, country, r_24h, r_7d, r_1m, r_1y, r_total, c_24h, c_7d, c_1m, c_1y, c_total)
	SELECT github_id, ?, country,
		RANK() OVER (ORDER BY c_24h DESC), RANK() OVER (ORDER BY c_7d DESC), RANK() OVER (ORDER BY c_1m DESC),
		RANK() OVER (ORDER BY c_1y DESC), RANK() OVER (ORDER BY c_total DESC),
		c_24h, c_7d, c_1m, c_1y, c_total
	FROM users`;

/**
 * Saves where everyone stands, unless that has been done this UTC day. Called every hour, so the first run after
 * midnight saves, and a later one makes up for it if that failed. Never throws: the refresh matters more.
 */
export async function saveRanks(db: D1Database, now: Date) {
	const day = now.toISOString().slice(0, 10);
	try {
		if (await db.prepare("SELECT 1 FROM snapshots WHERE day = ?").bind(day).first()) return;
		// Both or neither, so a day is never half saved.
		const [saved] = await db.batch([
			db.prepare(SAVE).bind(day),
			db.prepare("INSERT INTO snapshots (day, taken_at, tracked) SELECT ?, ?, COUNT(*) FROM users").bind(day, now.getTime()),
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
