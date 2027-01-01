// Fills in country_places for 2026, as saveRanks only saves the month or year that has just ended: each month of 2026
// and the year, worked out the same way from the calendars in users, which reach back a year. It uses everyone's
// country now. Running it again changes nothing, as what is saved stays.
//   node scripts/backfill-places.ts --local | --preview | --remote
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { periodsBefore, placesBefore } from "../src/history.ts";

const where = { "--local": ["--local"], "--preview": ["--remote", "--config", "wrangler.preview-migrations.jsonc"], "--remote": ["--remote"] }[process.argv[2] ?? ""];
if (!where) {
	console.error("Which database: --local, --preview or --remote");
	process.exit(64);
}
const wrangler = (...args: string[]) => execFileSync("npx", ["wrangler", "d1", "execute", "DB", ...where, "--yes", ...args], { encoding: "utf8" });

const users: { github_id: number; country: string | null; days: string; c_total: number }[] = JSON.parse(wrangler("--json", "--command", "SELECT github_id, country, days, c_total FROM users"))[0].results;
// The 1st of each month from February 2026 to 1 January 2027, which also ends the year.
const places = Array.from({ length: 12 }, (_, i) => new Date(Date.UTC(2026, i + 1, 1)).toISOString().slice(0, 10)).flatMap((day) =>
	placesBefore(
		day,
		users.map((user) => {
			const [, , month, year] = periodsBefore(JSON.parse(user.days), day, user.c_total);
			return { github_id: user.github_id, country: user.country, month, year };
		}),
	),
);
if (!places.length) {
	console.log("Nothing to save.");
	process.exit(0);
}

const quote = (text: string) => `'${text.replaceAll("'", "''")}'`;
const folder = mkdtempSync(join(tmpdir(), "places-"));
const file = join(folder, "places.sql");
writeFileSync(file, `INSERT OR IGNORE INTO country_places (github_id, period, country, rank) VALUES\n${places.map(([id, period, country, rank]) => `(${id}, ${quote(period)}, ${quote(country)}, ${rank})`).join(",\n")};\n`);
try {
	wrangler("--file", file);
} finally {
	rmSync(folder, { recursive: true });
}
console.log(`Sent ${places.length} places from ${users.length} users. Those saved before stay as they were.`);
