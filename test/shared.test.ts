import { describe, expect, it } from "vitest";
import { bestRank, currentStreak, listPath, longestStreak, medalOf, monthsOf, rankNote, safeLink } from "../public/shared.js";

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
