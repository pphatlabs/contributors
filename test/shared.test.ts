import { describe, expect, it } from "vitest";
import { badgesOf, bestRank, currentStreak, listPath, longestStreak, medalOf, monthsOf, rankNote, readmeCode, safeLink, userView } from "../public/shared.js";

const NO_FINISHES = Object.fromEntries(["24h", "7d", "1m", "1y"].map((period) => [period, { count: 0, best: null }]));

describe("what the Worker and the browser share", () => {
	it("leaves the defaults out of an address", () => {
		expect(listPath({})).toBe("/");
		expect(listPath({ period: "7d", country: "", q: "", page: 1 })).toBe("/");
		expect(listPath({ period: "1y", country: "KH", q: "a b", page: 2 })).toBe("/?period=1y&country=KH&q=a+b&page=2");
	});

	it("counts the streak back from today, which may still be empty", () => {
		expect(currentStreak([1, 0, 2, 3])).toBe(2);
		expect(currentStreak([1, 0, 2, 3, 0])).toBe(2);
		expect(currentStreak([1, 0, 0])).toBe(0);
		expect(currentStreak([])).toBe(0);
		expect(longestStreak([1, 1, 0, 1, 1, 1, 0])).toBe(3);
		expect(longestStreak([])).toBe(0);
	});

	it("gives badges for what the numbers reach", () => {
		const user = (year: number, rank: number, streak: number, total: number, years: number, country_rank = 1, country_tracked = 5, awards: string[] = [], weeks = { count: 0, best: null as number | null }) =>
			({
				awards, tracked: 120, country: "KH", country_rank, country_tracked,
				finishes: { ...NO_FINISHES, "7d": weeks },
				periods: [{ period: "7d", count: year, rank }, { period: "1y", count: year, rank }, { period: "total", count: total, rank: 1 }],
				days: { start: "2026-01-01", counts: [0, ...Array(streak).fill(1)] },
				years: Object.fromEntries(Array.from({ length: years }, (_, i) => [2010 + i, 1])),
			}) as unknown as Parameters<typeof badgesOf>[0];
		const names = (...of: Parameters<typeof user>) => badgesOf(user(...of)).map(({ metal, name }) => `${metal} ${name}`);
		expect(names(9, 1, 365, 50_000, 10)).toEqual(["gold #1 in Cambodia", "gold 365-day streak", "gold 50K contributions", "gold 10 years active"]);
		expect(names(9, 10, 364, 49_999, 9, 3)).toEqual(["bronze #3 in Cambodia", "silver 100-day streak", "silver 10K contributions", "silver 5 years active"]);
		expect(names(9, 11, 29, 999, 2, 4)).toEqual([]);
		expect(names(0, 1, 0, 0, 0, 1, 5, ["early", "sponsor"])).toEqual(["rose Sponsor", "violet Early member"]);
		// The next metal, and how near it is. Nothing is above gold.
		expect(badgesOf(user(9, 6, 365, 20_000, 0, 9)).map(({ next }) => next)).toEqual([undefined, { share: 0.4, text: "Gold: 50K" }]);
		// First among too few people, or for doing nothing.
		expect(names(9, 11, 0, 0, 0, 1, 4)).toEqual([]);
		expect(names(0, 1, 0, 0, 0)).toEqual([]);
	});

	it("counts top 10 finishes, with the metal of the best one", () => {
		const weekly = (count: number, best: number | null, rank = 40, year = 9) => {
			const user = {
				awards: [], tracked: 120, country: null, years: {}, days: { start: "", counts: [] },
				finishes: { ...NO_FINISHES, "7d": { count, best } }, periods: [{ period: "7d", count: year, rank }],
			} as unknown as Parameters<typeof badgesOf>[0];
			return badgesOf(user).find(({ name }) => name.startsWith("Weekly"));
		};
		// The rank now, 40, takes nothing away.
		expect(weekly(3, 6)).toEqual({ icon: "crown", metal: "bronze", name: "Weekly top 10 ×3", note: "Best: rank 6", next: { share: 0.5, text: "Silver: top 3" } });
		expect(weekly(1, 2)).toMatchObject({ metal: "silver", name: "Weekly top 10 ×1", next: { share: 0.5, text: "Gold: number 1" } });
		expect(weekly(1200, 1)).toEqual({ icon: "crown", metal: "gold", name: "Weekly top 10 ×1,200", note: "Best: rank 1" });
		// In the top 10, but the week isn't over.
		expect(weekly(0, null, 4)).toBeUndefined();
	});

	it("crowns the top 3 of any period, after the best rank", () => {
		const crown = (...places: [count: number, rank: number][]) =>
			userView({
				login: "ann", name: null, country: null, website: null, bio: null, awards: [], followers: 0, repos: 0, tracked: 9, missing_years: 0, joined_at: "2020-01-01T00:00:00Z",
				years: {}, finishes: NO_FINISHES, days: { start: "2026-01-01", counts: [] }, nearby: { country: null, users: [] },
				periods: places.map(([count, rank], i) => ({ period: ["24h", "7d", "1m", "1y", "total"][i], count, rank })),
			} as unknown as Parameters<typeof userView>[0]).crown;
		expect(crown([281, 1], [382, 4], [2532, 2])).toBe("gold");
		expect(crown([1, 9], [1, 3], [1, 2])).toBe("silver");
		expect(crown([1, 4], [1, 5])).toBeUndefined();
		// First for doing nothing.
		expect(crown([0, 1])).toBeUndefined();
	});

	it("writes the README code: about me, the card in each of GitHub's modes, top repositories and contact links", () => {
		const ann = {
			login: "ann", name: "  Ann Lee ", bio: "Builds compilers.", company: null, location: "Phnom Penh", website: "ann.dev",
			top_repos: [
				{ name: "lexer", url: "https://github.com/ann/lexer", description: "A lexer,\n  fast", stars: 1234, language: "Rust" },
				{ name: "notes", url: "https://github.com/ann/notes", description: null, stars: 0, language: null },
			],
			socials: [
				{ provider: "TWITTER", name: "@ann", url: "https://twitter.com/ann" },
				// Already there as the website, not a web address, and a kind with no name of its own.
				{ provider: "GENERIC", name: "ann.dev", url: "http://www.ann.dev" },
				{ provider: "GENERIC", name: "x", url: "javascript:alert(1)" },
				{ provider: "GENERIC", name: "Blog", url: "https://www.blog.example/a_(b)" },
			],
		};
		expect(readmeCode(ann)).toBe(
			[
				"# Hi, I’m Ann Lee",
				"## About me",
				"Builds compilers.",
				"- Based in Phnom Penh",
				[
					'<a href="https://topcontributor.dev/users/ann">',
					"  <picture>",
					'    <source media="(prefers-color-scheme: dark)" srcset="https://topcontributor.dev/users/ann/card.svg?theme=dark">',
					'    <img alt="@ann on TopContributor: ranks, contributions, streak and achievements" src="https://topcontributor.dev/users/ann/card.svg?theme=light">',
					"  </picture>",
					"</a>",
				].join("\n"),
				"## Top repositories",
				"- [**lexer**](https://github.com/ann/lexer): A lexer, fast · ★ 1,234 · Rust\n- [**notes**](https://github.com/ann/notes) · ★ 0",
				"## Contact",
				"[GitHub](https://github.com/ann) · [Website](https://ann.dev/) · [X](https://twitter.com/ann) · [blog.example/a_(b)](https://www.blog.example/a_%28b%29)",
			].join("\n\n"),
		);
		// Without a bio, a line to replace, and without repositories, no such section.
		const bare = readmeCode({ login: "bob", name: null, bio: " ", company: "@acme", location: null, website: null, top_repos: [], socials: [] });
		expect(bare).toMatch(/^# Hi, I’m bob\n\n## About me\n\nWrite a few lines about yourself here\.\n\n- Works at @acme\n\n<a /);
		expect(bare).not.toContain("## Top repositories");
		expect(bare).toMatch(/## Contact\n\n\[GitHub\]\(https:\/\/github\.com\/bob\)$/);
	});

	it("adds up days by UTC month", () => {
		expect(monthsOf({ start: "2025-12-30", counts: [1, 2, 4] })).toEqual([
			{ label: "Dec", name: "December 2025", count: 3 },
			{ label: "Jan", name: "January 2026", count: 4 },
		]);
		expect(monthsOf({ start: "", counts: [] })).toEqual([]);
	});

	it("only links to web addresses", () => {
		expect(safeLink("example.com")).toBe("https://example.com/");
		expect(safeLink("http://example.com/a")).toBe("http://example.com/a");
		for (const bad of [null, "", "javascript:alert(1)", "data:text/html,x", "http://[bad"]) expect(safeLink(bad)).toBeNull();
	});

	it("finds the latest of the best ranks", () => {
		const on = (day: string, rank: number) => ({ day, ranks: { "24h": 1, "7d": rank, "1m": 1, "1y": 1, total: 1 } });
		const history = [on("2026-12-28", 2), on("2026-12-29", 2), on("2026-12-30", 7)];
		expect(bestRank(history, "7d")).toEqual({ index: 1, rank: 2, text: "Best rank, on 29 Dec 2026" });
		expect(rankNote(history.slice(2))).toBe("Rank 7 on 30 Dec 2026. The chart starts with the next day.");
		expect(rankNote([])).toContain("still to come");
	});

	it("gives medals to the first three who did something", () => {
		expect([1, 2, 3, 4].map((rank) => medalOf({ count: 5, rank }))).toEqual(["gold", "silver", "bronze", undefined]);
		expect(medalOf({ count: 0, rank: 1 })).toBeUndefined();
	});
});
