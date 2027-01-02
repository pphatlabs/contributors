import { describe, expect, it } from "vitest";
import type { UserDetail } from "../src/api";
import zones from "../public/new-year/zones.json";
import { ACTIVITY, badgeDetail, badgesOf, badgeTitle, bestRank, cardCode, currentStreak, dayAfter, findCountries, isCardRow, languageSlug, levelText, listPath, longestStreak, markdownView, medalCount, medalOf, midnightIn, monthDays, monthsOf, NEW_YEAR, PROFILE_CARDS, rankNote, README_TEMPLATES, README_THEMES, readmeCode, safeLink, smallCardCode, timeLeft, userView, utcOffset } from "../public/shared.js";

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

	it("gives claimed profiles a badge", () => {
		const user = { login: "ann", claimed: true, awards: [], periods: [], years: {}, best_streak: 0, country: null, country_places: [], finishes: NO_FINISHES } as unknown as Parameters<typeof badgesOf>[0];
		const badge = badgesOf(user).find(({ id }) => id === "claimed");
		expect(badge).toEqual({ id: "claimed", label: "Claimed profile", icon: "star", metal: "violet", name: "Claimed profile", note: "Claimed with GitHub" });
		expect(levelText(badge!)).toBe("Claimed");
		expect(badgeDetail(user, badge!)).toEqual({
			tier: "Claimed",
			summary: "@ann claimed this profile with GitHub.",
			unlocked: { lead: "Profile claimed", note: "Claimed with GitHub" },
			history: [{ label: "Profile claimed", note: "Confirmed by signing in with GitHub", done: true }],
		});
		expect(badgesOf({ ...user, claimed: false }).some(({ id }) => id === "claimed")).toBe(false);
	});

	it("gives who starred the project the Lover badge", () => {
		const user = { login: "ann", project_lover: true, awards: [], periods: [], years: {}, best_streak: 0, country: null, country_places: [], finishes: NO_FINISHES } as unknown as Parameters<typeof badgesOf>[0];
		const badge = badgesOf(user).find(({ id }) => id === "lover")!;
		expect(badge).toEqual({ id: "lover", label: "Lover", icon: "heart", metal: "ruby", name: "Lover", note: "Starred this project" });
		expect(levelText(badge)).toBe("Lover");
		expect(badgeDetail(user, badge)).toMatchObject({ tier: "Project", summary: "@ann loves TopContributor and starred it on GitHub." });
		expect(badgesOf({ ...user, project_lover: false }).some(({ id }) => id === "lover")).toBe(false);
	});

	it("earns the Contributor badge from GitHub's project contributors list", () => {
		const user = { login: "ann", project_contributor: true, awards: [], periods: [], years: {}, best_streak: 0, country: null, country_places: [], finishes: NO_FINISHES } as unknown as Parameters<typeof badgesOf>[0];
		const badge = badgesOf(user).find(({ id }) => id === "project-contributor")!;
		expect(badge).toMatchObject({ label: "Contributor", icon: "commit", metal: "gold", note: "Code Contribute" });
		expect(badgeDetail(user, badge)).toEqual({
			tier: "Project",
			summary: "GitHub lists @ann as a contributor to TopContributor.",
			unlocked: { lead: "Project contribution", note: "GitHub contributors for pphatlabs/contributors" },
			history: [{ label: "Contributor", note: "Code Contribute", done: true }],
		});
		expect(badgesOf({ ...user, project_contributor: false }).some(({ id }) => id === "project-contributor")).toBe(false);
		expect(medalCount([badge, { id: "top-24h", metal: "gold" }])).toBe("1 gold");
	});

	it("gives badges for what the numbers reach", () => {
		const user = (year: number, rank: number, streak: number, total: number, years: number, country_rank = 1, country_tracked = 5, awards: string[] = [], weeks = { count: 0, best: null as number | null }) =>
			({
				awards, tracked: 120, country: "KH", country_rank, country_tracked, country_active: country_tracked, best_streak: streak, country_places: [],
				finishes: { ...NO_FINISHES, "7d": weeks },
				periods: [{ period: "7d", count: year, rank }, { period: "1y", count: year, rank }, { period: "total", count: total, rank: 1 }],
				days: { start: "2026-01-01", counts: [0, ...Array(streak).fill(1)] },
				years: Object.fromEntries(Array.from({ length: years }, (_, i) => [2010 + i, 1])),
			}) as unknown as Parameters<typeof badgesOf>[0];
		const names = (...of: Parameters<typeof user>) => badgesOf(user(...of)).map(({ metal, name }) => `${metal} ${name}`);
		expect(names(9, 1, 365, 50_000, 10)).toEqual(["gold Current #1", "gold 365-day streak", "gold 50K contributions", "gold 10 years active"]);
		expect(badgesOf(user(9, 1, 0, 0, 0, 1, 46))[0]?.note).toBe("Cambodia · of 46");
		expect(names(9, 10, 364, 49_999, 9, 3)).toEqual(["bronze Current #3", "silver 100-day streak", "silver 10K contributions", "silver 5 years active"]);
		expect(names(9, 11, 29, 999, 2, 4)).toEqual([]);
		expect(names(0, 1, 0, 0, 0, 1, 5, ["early", "sponsor"])).toEqual(["rose Sponsor", "violet Early member"]);
		expect(medalCount([{ id: "project-contributor", metal: "gold" }, { id: "top-24h", metal: "gold" }])).toBe("1 gold");
		// The next metal, and how near it is. Nothing is above gold.
		expect(badgesOf(user(9, 6, 365, 20_000, 0, 9)).map(({ next }) => next)).toEqual([undefined, { share: 0.4, text: "Gold: 50K" }]);
		// First among too few people, or for doing nothing.
		expect(names(9, 11, 0, 0, 0, 1, 4)).toEqual([]);
		// Five people, but one of them doesn't contribute.
		expect(badgesOf({ ...user(9, 11, 0, 0, 0), country_active: 4 }).map(({ id }) => id)).toEqual([]);
		// The longest streak is the one saved, which may be older than the past year on the calendar.
		expect(badgesOf({ ...user(9, 11, 29, 0, 0, 4), best_streak: 120 }).map(({ metal, name }) => `${metal} ${name}`)).toEqual(["silver 100-day streak"]);
		expect(names(0, 1, 0, 0, 0)).toEqual([]);
	});

	it("gives the months ended first in the country, and the years ended in its top 3", () => {
		const places = (...list: [string, number][]) =>
			badgesOf({ awards: [], tracked: 120, country: null, years: {}, days: { start: "", counts: [] }, best_streak: 0, finishes: NO_FINISHES, periods: [], country_places: list.map(([period, rank]) => ({ period, country: "KH", rank })) } as unknown as Parameters<typeof badgesOf>[0]).map(({ id, icon, metal, name, note, next, times }) => ({ id, icon, metal, name, note, next: next?.text, times }));
		// One month names that month; several show the year range on the card (since ×N already has the count) and every month when clicked.
		expect(places(["2026-03", 1])).toEqual([
			{ id: "country-month", icon: "award", metal: "gold", name: "Monthly #1", note: "Cambodia · Mar 2026", next: undefined, times: undefined },
		]);
		expect(places(["2026-02", 2], ["2026-03", 1], ["2026-05", 1], ["2026-12", 1], ["2027-01", 3], ["2027-02", 1])).toEqual([
			{ id: "country-month", icon: "award", metal: "gold", name: "Monthly #1", note: "Cambodia · 2026–2027", next: undefined, times: 4 },
		]);
		expect(places(["2026-02", 1], ["2026-03", 1], ["2026-04", 1], ["2026-05", 1], ["2026-07", 1], ["2026-08", 1], ["2026-09", 1], ["2026-12", 1])).toEqual([
			{ id: "country-month", icon: "award", metal: "gold", name: "Monthly #1", note: "Cambodia · 2026", next: undefined, times: 8 },
		]);
		// Earned once, so no count.
		expect(places(["2026", 2])).toEqual([{ id: "country-year", icon: "trophy", metal: "silver", name: "Yearly #2", note: "Cambodia · 2026", next: "Gold: #1", times: undefined }]);
		// Second and third in a month give nothing.
		expect(places(["2026-06", 3], ["2026-07", 2], ["2026", 1], ["2027", 1])).toEqual([
			{ id: "country-year", icon: "trophy", metal: "gold", name: "Yearly #1", note: "Cambodia · 2026–2027", next: undefined, times: 2 },
		]);
		expect(places()).toEqual([]);
	});

	it("counts top 10 finishes, with the metal of the best one", () => {
		const weekly = (count: number, best: number | null, rank = 40, year = 9) => {
			const user = {
				awards: [], tracked: 120, country: null, years: {}, days: { start: "", counts: [] }, best_streak: 0, country_places: [],
				finishes: { ...NO_FINISHES, "7d": { count, best } }, periods: [{ period: "7d", count: year, rank }],
			} as unknown as Parameters<typeof badgesOf>[0];
			return badgesOf(user).find(({ name }) => name.startsWith("Weekly"));
		};
		// The rank now, 40, takes nothing away.
		expect(weekly(3, 6)).toEqual({ id: "top-7d", label: "Weekly top 10", icon: "crown", metal: "bronze", name: "Weekly top 10", note: "Leaderboard · #6", next: { share: 0.5, text: "Silver: top 3" }, times: 3 });
		// Once, so no count.
		expect(weekly(1, 2)).toEqual({ id: "top-7d", label: "Weekly top 10", icon: "crown", metal: "silver", name: "Weekly top 10", note: "Leaderboard · #2", next: { share: 0.5, text: "Gold: number 1" } });
		expect(weekly(1200, 1)).toEqual({ id: "top-7d", label: "Weekly top 10", icon: "crown", metal: "gold", name: "Weekly top 10", note: "Leaderboard · #1", times: 1200 });
		// Where there is no medal to put it on, such as the README's list, the count goes after the name.
		expect(badgeTitle(weekly(1200, 1)!)).toBe("Weekly top 10 ×1,200");
		expect(badgeTitle(weekly(1, 2)!)).toBe("Weekly top 10");
		// In the top 10, but the week isn't over.
		expect(weekly(0, null, 4)).toBeUndefined();
	});

	it("tells the story and timeline of each badge when clicked", () => {
		const user = {
			login: "pphatdev",
			project_contributor: true,
			awards: ["sponsor"],
			tracked: 120,
			country: "KH",
			country_rank: 1,
			country_tracked: 46,
			country_active: 30,
			best_streak: 223,
			joined_at: "2019-06-15T00:00:00Z",
			missing_years: 0,
			years: { 2022: 800, 2023: 1500, 2024: 3200, 2025: 4100, 2026: 5487 },
			days: { start: "2026-12-20", counts: [1, 2, 3, 4] },
			periods: [{ period: "1y", count: 5487, rank: 2 }, { period: "total", count: 15087, rank: 1 }],
			finishes: { ...NO_FINISHES, "1m": { count: 1, best: 10 } },
			country_places: [
				{ period: "2026-02", country: "KH", rank: 1 },
				{ period: "2026-03", country: "KH", rank: 1 },
				{ period: "2026-12", country: "KH", rank: 1 },
				{ period: "2025", country: "KH", rank: 2 },
			],
		} as unknown as Parameters<typeof badgesOf>[0];
		const byId = Object.fromEntries(badgesOf(user).map((badge) => [badge.id, badgeDetail(user, badge)]));
		expect(byId["country-month"]).toEqual({
			tier: "Gold",
			summary: "@pphatdev finished #1 in Cambodia in 3 calendar months (Feb–Mar, Dec 2026).",
			unlocked: { lead: "100% unlocked", note: "First unlocked in February 2026" },
			history: [
				{ label: "February 2026", note: "#1 in Cambodia · 1st month", done: true },
				{ label: "March 2026", note: "#1 in Cambodia · 2nd month", done: true },
				{ label: "December 2026", note: "#1 in Cambodia · 3rd month", done: true },
			],
		});
		expect(byId["country-year"]).toEqual({
			tier: "Silver",
			summary: "@pphatdev finished 1 calendar year in the top 3 of Cambodia.",
			unlocked: { lead: "Silver unlocked", note: "Unlocked in 2025" },
			history: [
				{ label: "2025", note: "#2 in Cambodia", done: true },
				{ label: "Gold · #1 in Cambodia", note: "Finish a calendar year at #1", done: false },
			],
		});
		expect(byId["top-1m"]?.unlocked).toEqual({ lead: "Bronze unlocked", note: "Best finish: rank 10 on this leaderboard" });
		expect(byId["top-1m"]?.history.map(({ done }) => done)).toEqual([true, false, false]);
		expect(byId.country?.unlocked).toEqual({ lead: "100% unlocked", note: "30 active in the past year" });
		expect(byId.streak?.unlocked).toEqual({ lead: "Silver unlocked", note: "Longest: 223 days · current: 4 days" });
		expect(byId.streak?.history[2]).toEqual({ label: "Gold · 365-day streak", note: "142 more days to unlock", done: false });
		expect(byId.contributions?.unlocked).toEqual({ lead: "Silver unlocked", note: "15,087 in total · best year: 2026 (5,487)" });
		expect(byId.years?.history.at(-1)).toEqual({ label: "Gold · 10 years active", note: "5 more years to unlock", done: false });
		expect(byId.sponsor).toMatchObject({ tier: "Special", unlocked: { lead: "Special badge", note: "Awarded by TopContributor" } });
		expect(byId["project-contributor"]).toEqual({
			tier: "Project",
			summary: "GitHub lists @pphatdev as a contributor to TopContributor.",
			unlocked: { lead: "Project contribution", note: "GitHub contributors for pphatlabs/contributors" },
			history: [{ label: "Contributor", note: "Code Contribute", done: true }],
		});
	});

	it("crowns the top 3 of any period, after the best rank", () => {
		const crown = (...places: [count: number, rank: number][]) =>
			userView({
				login: "ann", name: null, country: null, website: null, bio: null, awards: [], followers: 0, repos: 0, tracked: 9, missing_years: 0, joined_at: "2020-01-01T00:00:00Z",
				years: {}, finishes: NO_FINISHES, days: { start: "2026-01-01", counts: [] }, best_streak: 0, country_places: [], nearby: { country: null, users: [] },
				periods: places.map(([count, rank], i) => ({ period: ["24h", "7d", "1m", "1y", "total"][i], count, rank })),
			} as unknown as Parameters<typeof userView>[0]).crown;
		expect(crown([281, 1], [382, 4], [2532, 2])).toBe("gold");
		expect(crown([1, 9], [1, 3], [1, 2])).toBe("silver");
		expect(crown([1, 4], [1, 5])).toBeUndefined();
		// First for doing nothing.
		expect(crown([0, 1])).toBeUndefined();
	});

	it("shows only an earned country Yearly #1 border and defaults to the newest win", () => {
		const yearlyBorder = (border_year: string | null) => userView({
			login: "ann", name: null, country: "KH", border_year, website: null, bio: null, awards: [], followers: 0, repos: 0, tracked: 9, missing_years: 0, joined_at: "2020-01-01T00:00:00Z",
			years: {}, finishes: NO_FINISHES, days: { start: "2026-01-01", counts: [] }, best_streak: 0,
			country_places: [
				{ period: "2022", country: "US", rank: 1 },
				{ period: "2023", country: "KH", rank: 1 },
				{ period: "2024", country: "KH", rank: 1 },
				{ period: "2025", country: "KH", rank: 2 },
				{ period: "2024-06", country: "KH", rank: 1 },
			],
			nearby: { country: null, users: [] }, periods: [],
		} as unknown as Parameters<typeof userView>[0]);
		expect(yearlyBorder("2023").yearlyBorder).toBe("2023");
		expect(yearlyBorder(null).yearlyBorder).toBe("2024");
		expect(yearlyBorder("2025").yearlyBorder).toBe("2024");
		expect(yearlyBorder("2022").yearlyBorder).toBe("2024");
		expect(yearlyBorder(null).yearlyStyle).toBe(2024 % 12);
		expect(yearlyBorder("default").yearlyBorder).toBeNull();
	});

	it("writes the README code: about me, the card in each of GitHub's modes, top repositories and contact links", () => {
		const base = {
			country: null, awards: [], followers: 1, repos: 12, tracked: 9, country_tracked: 0, country_rank: null, missing_years: 0, joined_at: "2020-02-01T00:00:00Z", refreshed_at: Date.UTC(2026, 11, 28),
			years: {}, finishes: NO_FINISHES, days: { start: "2026-01-01", counts: [] as number[] }, best_streak: 0, country_places: [], languages: [] as object[], nearby: { country: null, users: [] }, periods: [] as object[], company: null, location: null,
		};
		const codeOf = (user: object) => readmeCode({ ...base, ...user } as unknown as Parameters<typeof readmeCode>[0]);
		const ann = {
			years: { 2025: 1200, 2026: 300 }, days: { start: "2026-01-01", counts: [1, 2, 0, 3] }, best_streak: 2, country_places: [], country: "KH", country_rank: 1, country_tracked: 3, country_active: 3,
			periods: [{ period: "1y", count: 300, rank: 2 }, { period: "total", count: 1500, rank: 2 }],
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
		expect(codeOf(ann)).toBe(
			[
				"# Hi, I’m Ann Lee",
				"## About me",
				"Builds compilers.",
				"- Based in Phnom Penh\n- On GitHub since February 2020\n- Languages: Rust",
				[
					'<a href="https://topcontributor.dev/users/ann">',
					"  <picture>",
					'    <source media="(prefers-color-scheme: dark)" srcset="https://topcontributor.dev/users/ann/card.svg?theme=dark">',
					'    <img alt="@ann on TopContributor: ranks, contributions, streak and achievements" src="https://topcontributor.dev/users/ann/card.svg?theme=light">',
					"  </picture>",
					"</a>",
				].join("\n"),
				"## GitHub in numbers",
				[
					"- **1,500** contributions in total, **300** in the past year",
					"- Best year: **2025**, with 1,200 contributions",
					"- Longest streak in the past year: **2 days**",
					"- Rank **2** of 9 on TopContributor, and **1** of 3 in Cambodia",
					"- **12** public repositories and **1** follower",
				].join("\n"),
				"_As of 28 December 2026_",
				"## Achievements",
				"- 🥉 **1K contributions**: 1,500 in total",
				"## Top repositories",
				"- [**lexer**](https://github.com/ann/lexer): A lexer, fast · ★ 1,234 · Rust\n- [**notes**](https://github.com/ann/notes) · ★ 0",
				"## Contact",
				"[GitHub](https://github.com/ann) · [Website](https://ann.dev/) · [X](https://twitter.com/ann) · [blog.example/a_(b)](https://www.blog.example/a_%28b%29)",
			].join("\n\n"),
		);
		// Without a bio, a line to replace, and without repositories, no such section.
		const bare = codeOf({ login: "bob", name: null, bio: " ", company: "@acme", location: null, website: null, top_repos: [], socials: [] });
		expect(bare).toMatch(/^# Hi, I’m bob\n\n## About me\n\nWrite a few lines about yourself here\.\n\n- Works at @acme\n- On GitHub since February 2020\n\n<a /);
		expect(bare).not.toContain("## Top repositories");
		expect(bare).not.toContain("## Achievements");
		expect(bare).toContain("## GitHub in numbers\n\n- **12** public repositories and **1** follower\n\n_As of");
		// Not every year is counted yet.
		const partial = codeOf({ ...ann, missing_years: 2 });
		expect(partial).toContain("- At least **1,500** contributions");
		expect(partial).not.toContain("Best year");
		expect(bare).toMatch(/## Contact\n\n\[GitHub\]\(https:\/\/github\.com\/bob\)$/);

		// The other templates, from the same details.
		const from = (user: object, id: string) => readmeCode({ ...base, ...user } as unknown as Parameters<typeof readmeCode>[0], id);
		const contact = "## Contact\n\n[GitHub](https://github.com/ann) · ";
		expect(from(ann, "full")).toBe(codeOf(ann));
		expect(from(ann, "simple")).toContain(`# Hi, I’m Ann Lee\n\nBuilds compilers.\n\n- Based in Phnom Penh\n- On GitHub since February 2020\n- Languages: Rust\n\n${contact}`);
		const idsOf = (code: string) => [...code.matchAll(/src="[^"]*\/cards\/([\w-]+)\.svg/g)].map(([, id]) => id);
		expect(idsOf(from(ann, "stats"))).toEqual(["rank", "place", "year", "total", "current-streak", "contribution-stats"]);
		// The two high ones are beside each other at the end.
		expect(idsOf(from({ ...ann, languages: [{ name: "Rust", repos: 2 }] }, "stats"))).toEqual(["rank", "place", "year", "total", "current-streak", "contribution-stats", "languages"]);
		expect(from(ann, "stats")).toContain(contact);
		expect(idsOf(from(ann, "showcase"))).toEqual(["contributions"]);
		expect(from(ann, "showcase")).toContain("/card.svg?theme=dark");
		// Nothing earned and no repositories: no empty sections.
		expect(from({ login: "bob", name: null, bio: null, website: null, top_repos: [], socials: [] }, "showcase").match(/^#.*/gm)).toEqual(["# Hi, I’m bob", "## Contact"]);
		// No two are the same, so that the page can tell which one is in use.
		for (const user of [ann, { login: "bob", name: null, bio: null, website: null, top_repos: [], socials: [] }]) {
			const ids = [...README_TEMPLATES, ...README_THEMES.map(({ card }) => card)].map(({ id }) => id);
			expect(new Set(ids.map((id) => from(user, id))).size).toBe(ids.length);
		}

		// The themes: every card with a style has one, with that card and headings to match.
		expect(README_THEMES.map(({ card }) => card)).toEqual(PROFILE_CARDS.slice(3));
		for (const { card } of README_THEMES) expect(from(ann, card.id)).toContain(cardCode("ann", card));
		const headings = (id: string, user: object = ann) => from(user, id).match(/^#.*/gm);
		expect(headings("pixel")).toEqual(["# 🕹️ Hi, I’m Ann Lee", "## 👾 ABOUT ME", "## 🏆 ACHIEVEMENTS", "## 💾 TOP REPOSITORIES", "## 💬 CONTACT"]);
		expect(headings("cyberpunk")).toContain("## 🧬 `about_me`");
		expect(from(ann, "magazine")).toContain("## _About me_\n\n> Builds compilers.\n\n- Based in Phnom Penh");
		expect(from(ann, "magazine")).toContain("\n\n---\n\n## _Contact_\n\n[GitHub]");
		expect(headings("flow", { login: "bob", name: null, bio: null, website: null, top_repos: [], socials: [] })).toEqual(["# 🌊 Hi, I’m bob", "## 💧 About me", "## ⚓ Contact"]);
	});

	// As the Worker and the browser draw it, without the escaping.
	type Nodes = ReturnType<typeof markdownView>;
	const drawn = (nodes: Nodes): string =>
		nodes.map((node) => (typeof node === "string" ? node : `<${node.tag}${Object.entries(node.props).map(([name, value]) => ` ${name}=${value}`).join("")}>${drawn(node.children)}</${node.tag}>`)).join("");
	const md = (text: string) => drawn(markdownView(text));

	it("draws the small cards of a README, and says which line each part starts on", () => {
		const [a, b] = [smallCardCode("ann", { id: "streak", label: "Longest streak" }), smallCardCode("ann", { id: "rank", label: "Rank worldwide" })];
		expect(a).not.toContain("\n");
		const starts: number[] = [];
		const nodes = markdownView(`# Hi\n\nText\nmore\n\n${a}\n${b}\n\n\n\`\`\`\n\nx\n\`\`\`\n- one`, 0, starts);
		expect(starts).toEqual([0, 2, 5, 9, 13]);
		expect(nodes.map(isCardRow)).toEqual([false, false, true, false, false]);
		expect(md(a)).toContain("<a class=mini href=/users/ann data-card=streak><img class=dark src=/users/ann/cards/streak.svg?theme=dark");
		expect(smallCardCode("ann", { id: "contribution-stats", label: "Contribution stats" })).toContain('width="390"');
		expect(md(smallCardCode("ann", { id: "contribution-stats", label: "Contribution stats" }))).toContain("width=390 height=212");
		expect(md(smallCardCode("ann", { id: "languages", label: "Top languages" }))).toContain("width=390 height=212");
		const cpp = smallCardCode("ann", { id: `language-logos/${languageSlug("C++")}`, label: "C++ repositories" });
		expect(cpp).toContain("/users/ann/language/logos/cplusplus.svg?theme=dark");
		expect(md(cpp)).toContain("<a class=mini href=/users/ann data-card=language-logos/cplusplus><img class=dark src=/users/ann/language/logos/cplusplus.svg?theme=dark");
		expect(md(cpp)).toContain("width=390 height=96");
		expect(["C#", "Jupyter Notebook", "Visual Basic 6.0"].map(languageSlug)).toEqual(["csharp", "jupyter-notebook", "visual-basic-6-0"]);
		// Its other styles have an address of their own. At first they had the one of the other cards.
		const rings = smallCardCode("ann", { id: "language-rings", label: "Language rings" });
		expect(rings).toContain("/users/ann/language/rings.svg?theme=dark");
		for (const code of [rings, rings.replaceAll("/language/rings", "/cards/language-rings")]) {
			expect(md(code)).toContain("<a class=mini href=/users/ann data-card=language-rings><img class=dark src=/users/ann/language/rings.svg?theme=dark");
			expect(md(code)).toContain("width=390 height=212");
		}
		// The big ones, each in its own size. They stand alone.
		for (const card of PROFILE_CARDS) {
			const [big, ...others] = markdownView(cardCode("ann", card));
			expect(others).toEqual([]);
			expect(isCardRow(big!)).toBe(false);
			expect(drawn([big!])).toContain(`data-card=${card.id}`);
			expect(drawn([big!])).toContain(`width=860 height=${card.size.height}`);
		}
		expect(md(cardCode("ann", ACTIVITY))).toContain("src=/users/ann/cards/activity.svg?theme=dark");
		// Not from other sites, and not within a link.
		expect(md(a.replaceAll("topcontributor.dev", "example.com"))).not.toContain("<img");
		expect(md(`text ${a}`)).toContain("class=mini");
	});

	it("draws the Markdown of a README", () => {
		expect(md("# One #\n## Two\n#### Four\nTitle\n===")).toBe("<p class=h1>One</p><p class=h2>Two</p><p class=h3>Four</p><p class=h1>Title</p>");
		expect(md("a **b _c_** *d* ~~e~~ `**f**` snake_case_name 2 * 3 * 4\nnext  \nline")).toBe("<p>a <b>b <em>c</em></b> <em>d</em> <s>e</s> <code>**f**</code> snake_case_name 2 * 3 * 4 next<br></br>line</p>");
		expect(md("- a\n- b\n  - c\n\n1. d\n2. e")).toBe("<ul><li>a</li><li>b<ul><li>c</li></ul></li></ul><ol start=1><li>d</li><li>e</li></ol>");
		expect(md("- [x] done\n- [ ] todo\n\nafter")).toBe("<ul><li>☑ done</li><li>☐ todo</li></ul><p>after</p>");
		expect(md("> quote\n> more\n\n---\n```js\n# no\n\n<b>\n```\nend")).toBe("<blockquote><p>quote more</p></blockquote><hr></hr><pre><code># no\n\n<b></code></pre><p>end</p>");
		expect(md("\\*a\\* https://a.dev/b.")).toBe("<p>*a* <a href=https://a.dev/b rel=noopener nofollow ugc>https://a.dev/b</a>.</p>");
		expect(md("")).toBe("");
		// Never ends, or never closes.
		for (const odd of ["-", "```", "#", ">", "1.", "- \n\n", "[a](", "**", "<", "  - a\n- b\n - c", "-\n-\n---"]) expect(() => md(odd)).not.toThrow();
		expect(() => md(">".repeat(50_000))).not.toThrow();
		expect(() => md("- ".repeat(5_000))).not.toThrow();
	});

	it("draws nothing that someone could run", () => {
		expect(md("[a](javascript:alert(1)) [b](data:text/html,x) [c](//evil.example)")).not.toContain("<a");
		expect(md('<script>alert(1)</script>\n\nx <img src=x onerror=alert(1) alt="Cat"> <b onclick=y>z</b>')).toBe("<p>alert(1)</p><p>x <span class=image>Cat</span> z</p>");
		expect(md("[![Build](https://ci.example/b.svg)](https://ci.example)")).toBe("<p><a href=https://ci.example/ rel=noopener nofollow ugc><span class=image>Build</span></a></p>");
		expect(md('<a href="x"><img src="https://topcontributor.dev/users/ann/card.svg?theme=dark"></a>')).toMatch(/^<a class=preview href=\/users\/ann [^<]*<img class=dark src=\/users\/ann\/card\.svg\?theme=dark /);
	});

	it("adds up days by UTC month", () => {
		expect(monthsOf({ start: "2025-12-30", counts: [1, 2, 4] })).toEqual([
			{ label: "Dec", name: "December 2025", count: 3 },
			{ label: "Jan", name: "January 2026", count: 4 },
		]);
		expect(monthsOf({ start: "", counts: [] })).toEqual([]);
	});

	it("counts down to midnight where the visitor is", () => {
		const here = (at: number) => new Date(at).toLocaleString("en-GB");
		expect(here(NEW_YEAR.from)).toBe("25/12/2026, 00:00:00");
		expect(here(NEW_YEAR.at)).toBe("01/01/2027, 00:00:00");
		expect(here(NEW_YEAR.until)).toBe("02/01/2027, 00:00:00");
		expect([-420, 480, -330, 210, 0].map(utcOffset)).toEqual(["UTC+7", "UTC−8", "UTC+5:30", "UTC−3:30", "UTC"]);
		expect(timeLeft(Date.parse("2026-12-31T17:00:00Z") - Date.parse("2026-12-30T10:58:57.001Z"))).toEqual({ total: 108063, days: 1, hours: 6, minutes: 1, seconds: 3 });
		expect(timeLeft(1)).toMatchObject({ total: 1, seconds: 1 });
		expect(timeLeft(0)).toBeNull();
		// The country of a time zone, by its old and new names. No zone is in two countries.
		const countryOf = (zone: string) => Object.entries(zones).filter(([, list]) => list.includes(zone)).map(([code]) => code);
		expect(["Europe/London", "Europe/Berlin", "Asia/Phnom_Penh", "Asia/Saigon", "Asia/Ho_Chi_Minh", "Asia/Kolkata", "America/Chicago", "UTC"].map(countryOf)).toEqual([["GB"], ["DE"], ["KH"], ["VN"], ["VN"], ["IN"], ["US"], []]);
		expect(new Set(Object.values(zones).flat()).size).toBe(Object.values(zones).flat().length);
		expect([null, "VN", "US", "NL", "PH", "DO", "HK", "GI", "IM"].map(midnightIn)).toEqual([
			"Midnight where you are", "Midnight in Vietnam", "Midnight in the United States", "Midnight in the Netherlands", "Midnight in the Philippines",
			"Midnight in the Dominican Republic", "Midnight in Hong Kong", "Midnight in Gibraltar", "Midnight in the Isle of Man",
		]);
		expect(timeLeft(-5)).toBeNull();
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

	it("says why someone has a given badge, and until when", () => {
		const badge = { id: "sponsor", label: "Sponsor", icon: "heart", metal: "rose", name: "Sponsor", note: "Supports this site", given: true } as const;
		const detail = (gifts: object[]) => badgeDetail({ login: "ann", gifts } as unknown as UserDetail, badge);
		expect(detail([]).unlocked.note).toBe("Awarded by TopContributor");
		const terms = detail([{ gift: "sponsor", reason: "Winner of 2027", until: "2027-01-31" }]);
		expect(terms.unlocked.note).toBe("Winner of 2027");
		expect(terms.history.at(-1)).toMatchObject({ label: "Until 31 Jan 2027", done: false });
	});

	it("finds countries by any word, code or other name, without accents", () => {
		const codes = (text: string) => findCountries(text).map(({ code }) => code);
		expect(codes("camb")).toEqual(["KH"]);
		expect(codes(" KH ")[0]).toBe("KH");
		expect(codes("korea")).toContain("KR");
		expect(codes("usa")).toEqual(["US"]);
		expect(codes("uk")).toEqual(expect.arrayContaining(["GB", "UA"]));
		expect(codes("cote d")).toEqual(["CI"]);
		expect(codes("united")[0]).toBe("AE");
		// The start of the name before the middle of it.
		expect(codes("ni").slice(0, 3)).toEqual(["NI", "NE", "NG"]);
		expect(codes("zzz")).toEqual([]);
		expect(codes("").length).toBeGreaterThan(150);
	});

	it("counts days and months on, and lays out a month from Monday", () => {
		expect(dayAfter("2027-01-31", { months: 1 })).toBe("2027-02-28");
		expect(dayAfter("2027-12-31", { months: 2 })).toBe("2028-02-29");
		expect(dayAfter("2027-01-31", { months: -2 })).toBe("2026-11-30");
		expect(dayAfter("2027-01-02", { months: 12 })).toBe("2028-01-02");
		expect(dayAfter("2026-12-28", { days: 7 })).toBe("2027-01-04");
		expect(dayAfter("2027-03-01", { days: -1 })).toBe("2027-02-28");
		// 1 January 2027 is a Friday, and 1 February a Monday.
		const january = monthDays("2027-01-20");
		expect([january.blanks, january.days.length, january.days[0], january.days.at(-1)]).toEqual([4, 31, "2027-01-01", "2027-01-31"]);
		expect(monthDays("2027-02-01")).toMatchObject({ blanks: 0, days: { length: 28 } });
	});
});
