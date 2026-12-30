import { html, raw } from "hono/html";
import { everyone } from "./board";
import { isCountry } from "./country";
import { getUser, isPeriod, listUsers, PAGE_SIZE, type Period } from "./users";

/**
 * What a page says before any JavaScript has run, for search engines and link previews.
 * public/index.html is the frame. The scripts in public/ then draw the full page in place of `main`,
 * so its markup follows theirs, to keep things from moving.
 */
interface Page {
	status: 200 | 404;
	title: string;
	description: string;
	/** Its one true address. Pages without one stay out of search engines. */
	path?: string;
	prev?: string;
	next?: string;
	modified?: number;
	image?: { url: string; card: "summary" | "summary_large_image"; alt: string; type?: string; width?: number; height?: number };
	type?: "website" | "profile";
	profileUsername?: string;
	/** Structured data, as schema.org has it. */
	about?: (origin: string) => object;
	/** Fonts needed above the fold on this page. */
	preload?: string[];
	main: unknown;
	/** The answer to the first request that the scripts would make, so they don't have to. */
	data?: { path: string; json: unknown };
}

const SITE = "GitHub Top Contributors & Top Commits Leaderboard";
const SITE_NAME = "TopContributor — GitHub Top Contributors";
const SITE_DESCRIPTION = "Track GitHub top contributors and top commits, ranked by contributions over 24 hours, 7 days, 1 month, 1 year and all time.";
const KEYWORDS = [
	"top contributors",
	"topcontributor",
	"github top contributor",
	"contributors",
	"top commit",
	"github top commit",
	"github contributions leaderboard",
];
const PREVIEW = {
	url: "/preview.png",
	card: "summary_large_image",
	alt: "Top GitHub contributors and top commits leaderboard, ranked by their work.",
	type: "image/png",
	width: 1200,
	height: 630,
} as const;
const PERIOD_NAMES: Record<Period, string> = { "24h": "24h", "7d": "7 days", "1m": "1 month", "1y": "1 year", total: "Total" };
const MEDALS = ["gold", "silver", "bronze"] as const;
const ROLES = { creator: ["Creator", "Created this leaderboard"], contributor: ["Contributor", "Contributed to this leaderboard's code"] } as const;

const regions = new Intl.DisplayNames(["en"], { type: "region" });
const countryName = (code: string) => regions.of(code)!.replace(/ SAR China$/, "");
const flag = (code: string) => String.fromCodePoint(...[...code].map((letter) => letter.charCodeAt(0) + 0x1f1a5));
const number = (n: number) => n.toLocaleString("en");
const plural = (n: number, one: string, many = `${one}s`) => `${number(n)} ${n === 1 ? one : many}`;
const day = (date: string | number, options: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" }) =>
	new Date(date).toLocaleDateString("en-GB", { timeZone: "UTC", ...options });
const userPath = (login: string) => `/users/${encodeURIComponent(login)}`;
/** For inside a script element, which `</script>` in somebody's bio would end. */
const json = (value: unknown) => raw(JSON.stringify(value).replace(/</g, "\\u003c"));

function avatar(url: string, size: number, { alt = "", eager = false } = {}) {
	const src = new URL(url);
	src.searchParams.set("s", String(size * 2));
	return eager
		? html`<img class="avatar" src="${src.href}" alt="${alt}" width="${size}" height="${size}" fetchpriority="high">`
		: html`<img class="avatar" src="${src.href}" alt="${alt}" width="${size}" height="${size}" loading="lazy" decoding="async">`;
}

const roleBadge = (role: "creator" | "contributor" | null) =>
	role ? html`<span class="role ${role}" title="${ROLES[role][1]}">${ROLES[role][0]}</span>` : "";

function safeLink(website: string | null) {
	if (!website) return null;
	try {
		const url = new URL(/^[a-z][a-z\d+.-]*:/i.test(website) ? website : `https://${website}`);
		return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
	} catch {
		return null;
	}
}

function currentStreak(counts: number[]) {
	let end = counts.length;
	if (!counts[end - 1]) end--;
	let start = end;
	while (start > 0 && counts[start - 1]) start--;
	return end - start;
}

function monthsOf({ start, counts }: { start: string; counts: number[] }) {
	if (!counts.length) return [];
	const first = Date.parse(start);
	const byMonth = new Map<string, number>();
	counts.forEach((count, i) => {
		const month = day(first + i * 86_400_000, { month: "long", year: "numeric" });
		byMonth.set(month, (byMonth.get(month) ?? 0) + count);
	});
	return [...byMonth.entries()];
}

export async function listPage(db: D1Database, query: URLSearchParams): Promise<Page> {
	const asked = query.get("period") ?? "";
	const period = isPeriod(asked) ? asked : "7d";
	const q = (query.get("q") ?? "").trim();
	const country = (query.get("country") ?? "").toUpperCase();
	if (country && !isCountry(country)) return notFound("Page not found");

	const askedPage = query.get("page");
	let page = 1;
	if (askedPage !== null) {
		if (!/^[1-9]\d*$/.test(askedPage) || Number(askedPage) > 1_000_000) return notFound("Page not found");
		page = Number(askedPage);
	}

	const list = await listUsers(db, { period, search: q.slice(0, 100), page, country });
	if (page > 1 && !list.users.length) return notFound("Page not found");

	const all = await everyone(db);
	const modified = all.reduce((latest, user) => (!country || user.country === country ? Math.max(latest, user.refreshed_at) : latest), 0) || undefined;
	const place = country ? countryName(country) : "";
	const link = (key: Period, code = country, p = 1) => {
		const params = new URLSearchParams({
			...(key !== "7d" && { period: key }),
			...(code && { country: code }),
			...(q && { q }),
			...(p > 1 && { page: String(p) }),
		});
		return params.size ? `/?${params}` : "/";
	};
	// Page 1 across periods consolidates to the default list; paginated default-period lists keep self-canonicals
	// so search engines can crawl beyond the top 25. Search results, empty countries and non-default later pages stay out.
	const indexable = !q && !(country && !list.matches) && (page === 1 || period === "7d");
	const path = indexable ? link("7d", country, page) : undefined;
	const hasMore = page * list.pageSize < list.matches;
	const totalPages = Math.max(1, Math.ceil(list.matches / list.pageSize));
	const baseTitle = place ? `Top GitHub Contributors in ${place} · Commits Leaderboard` : SITE;
	const title = page > 1 ? `${place ? `Top GitHub Contributors in ${place}` : SITE} · Page ${page}` : baseTitle;
	const baseDescription = place
		? `Top GitHub contributors and top commits in ${place}: ${plural(list.matches, "user")} ranked over 24 hours, 7 days, 1 month, 1 year and all time. Anyone can be added.`
		: list.countries.length > 0
			? `Track GitHub top contributors and top commits: ${plural(list.tracked, "user")} from ${plural(list.countries.length, "country", "countries")} ranked by 24h, 7d, 1m, 1y and all-time contributions.`
			: `Track GitHub top contributors and top commits: ${plural(list.tracked, "user")} ranked by 24h, 7d, 1m, 1y and all-time contributions.`;
	const description = page > 1 ? `Page ${page} of ${number(totalPages)} — ${baseDescription}` : baseDescription;

	const medalOf = (user: (typeof list.users)[number]) => (user.count > 0 ? MEDALS[user.rank - 1] : undefined);
	const topThree = list.users.slice(0, 3);
	const podium = page === 1 && !q && topThree.length === 3 && topThree.every(medalOf) ? topThree : [];
	const rows = list.users.slice(podium.length);
	const proofLeaders = place ? (page === 1 && !q ? list.users.filter((user) => user.count > 0).slice(0, 4) : []) : list.leaders;
	const proofCount = place ? list.matches : list.tracked;
	const startRank = (page - 1) * list.pageSize + 1;
	const endRank = Math.min(startRank + list.users.length - 1, list.matches);

	return {
		status: 200,
		title,
		description,
		path,
		prev: path && page > 1 ? link("7d", country, page - 1) : undefined,
		next: path && hasMore ? link("7d", country, page + 1) : undefined,
		modified,
		image: PREVIEW,
		type: "website",
		preload: ["/fonts/instrument-serif-latin-italic.woff2"],
		about: (origin) => {
			const pageUrl = origin + path!;
			const offset = (page - 1) * PAGE_SIZE;
			const crumbs = [
				{ "@type": "ListItem", position: 1, name: "Leaderboard", item: `${origin}/` },
				...(place ? [{ "@type": "ListItem", position: 2, name: place, item: `${origin}/?country=${country}` }] : []),
				...(page > 1 ? [{ "@type": "ListItem", position: place ? 3 : 2, name: `Page ${page}`, item: pageUrl }] : []),
			];
			return {
				"@context": "https://schema.org",
				"@graph": [
					{
						"@type": "WebSite",
						"@id": `${origin}/#website`,
						name: "GitHub Top Contributors Leaderboard",
						alternateName: ["TopContributor", "Top Contributors", "GitHub Top Contributors", "GitHub Top Commits", "Contributors"],
						url: `${origin}/`,
						description: SITE_DESCRIPTION,
						keywords: KEYWORDS,
						inLanguage: "en",
						potentialAction: {
							"@type": "SearchAction",
							target: { "@type": "EntryPoint", urlTemplate: `${origin}/?q={search_term_string}` },
							"query-input": "required name=search_term_string",
						},
					},
					{
						"@type": "ItemList",
						"@id": `${pageUrl}#list`,
						name: place ? `Top GitHub Contributors & Commits in ${place}` : "Top GitHub Contributors & Commits",
						itemListOrder: "https://schema.org/ItemListOrderDescending",
						numberOfItems: list.users.length,
						itemListElement: list.users.map((user, i) => ({
							"@type": "ListItem",
							position: offset + i + 1,
							name: user.name ?? user.login,
							url: origin + userPath(user.login),
						})),
					},
					{
						"@type": "CollectionPage",
						"@id": `${pageUrl}#page`,
						url: pageUrl,
						name: title,
						description,
						keywords: place
							? [...KEYWORDS, `top github contributors ${place.toLowerCase()}`, `github top commits ${place.toLowerCase()}`]
							: KEYWORDS,
						inLanguage: "en",
						isPartOf: { "@id": `${origin}/#website` },
						mainEntity: { "@id": `${pageUrl}#list` },
						...(modified && { dateModified: new Date(modified).toISOString() }),
						...(crumbs.length > 1 && { breadcrumb: { "@type": "BreadcrumbList", itemListElement: crumbs } }),
					},
				],
			};
		},
		data: { path: `/users?${new URLSearchParams({ period, country, q, page: String(page) })}`, json: list },
		main: html`<section class="hero${!asked && !q && !country && page === 1 ? " intro" : ""}">
<a class="badge" href="https://github.com/pphatlabs/contributors" rel="noopener"><b>Open source</b> · Counts from GitHub</a>
${place ? html`<h1>Top GitHub contributors <em>in ${place}.</em></h1>` : html`<h1>Top GitHub contributors, <em>ranked by their work.</em></h1>`}
<p class="subtitle">${place ? (list.matches ? `${plural(list.matches, "user")} in ${place} ranked by GitHub commits and contributions over 24 hours, 7 days, 1 month, 1 year and all time. Anyone can be added.` : `Nobody from ${place} is on the leaderboard yet. Anyone can be added.`) : "Discover top GitHub commits and contributions over 24 hours, 7 days, 1 month, 1 year and all time. Anyone can be added."}</p>
<div class="hero-actions"><button type="button" class="slide"><span>Add a user</span><i></i></button>${proofLeaders.length > 0 && html`<div class="proof"><ul>${proofLeaders.map((user) => html`<li><a href="${userPath(user.login)}" aria-label="${user.name ?? user.login}">${avatar(user.avatar_url, 40, { eager: true })}</a></li>`)}</ul><p><b><span>${number(proofCount)}</span> ${proofCount === 1 ? "user" : "users"} ${place ? `in ${place}` : "ranked"}</b><span>${proofLeaders.length > 1 ? `Top ${proofLeaders.length}` : "Leader"} ${place ? `in ${place}` : "over the past 7 days"}</span></p></div>`}</div>
<nav class="countries" aria-label="Countries"><a href="${link(period, "")}"${!country ? raw(' aria-current="true"') : ""}><span><b>All countries</b><small>${plural(list.tracked, "user")}</small></span></a>
<ul class="strip">${list.countries.map((group) => html`<li><a href="${link(period, group.country!)}"${group.country === country ? raw(' aria-current="true"') : ""}><span class="flag" aria-hidden="true">${flag(group.country!)}</span><span><b>${countryName(group.country!)}</b><small>${plural(group.users, "user")}</small></span></a></li>`)}</ul></nav>
</section>
<div class="toolbar"><nav class="pills" aria-label="Period">${Object.entries(PERIOD_NAMES).map(([key, name]) => html`<a href="${link(key as Period)}"${key === period ? raw(' aria-current="true"') : ""}>${name}</a>`)}</nav>${place && html`<a class="chosen" href="${link(period, "")}"><span class="flag" aria-hidden="true">${flag(country)}</span><span>${place}</span></a>`}</div>
<section id="board" aria-label="${place ? `${place} top GitHub contributors leaderboard` : "Top GitHub contributors leaderboard"}">${podium.length > 0 && html`<ol class="podium" aria-label="Top three">${podium.map((user) => html`<li class="step ${medalOf(user)}"><a href="${userPath(user.login)}">${avatar(user.avatar_url, 96, { eager: true })}<span class="spot"><span class="sr">Rank </span>${number(user.rank)}</span><b class="title">${user.name ?? user.login}</b><small>@${user.login}</small><span class="total"><b>${number(user.count)}</b><small>${user.count === 1 ? "contribution" : "contributions"}</small></span>${roleBadge(user.role)}</a></li>`)}</ol>`}<div class="panel">${rows.length > 0 ? html`<table class="board"><caption class="sr">${place ? `Top GitHub contributors and commits in ${place} (${PERIOD_NAMES[period]})` : `Top GitHub contributors and commits (${PERIOD_NAMES[period]})`}</caption><thead><tr><th scope="col" class="rank">Rank</th><th scope="col" class="who">User</th><th scope="col" class="count">Contributions</th></tr></thead>
<tbody>${rows.map((user) => html`<tr><td class="rank"><span>${number(user.rank)}</span></td><td class="who"><a href="${userPath(user.login)}">${avatar(user.avatar_url, 38)}<span><span class="name"><b>${user.name ?? user.login}</b>${roleBadge(user.role)}</span><small>@${user.login}</small></span></a></td><td class="count">${number(user.count)}</td></tr>`)}</tbody></table>` : !podium.length && html`<div class="empty"><p>${q ? `Nobody${place ? ` in ${place}` : " on the leaderboard"} matches. They may not be added yet.` : `Nobody${place ? ` in ${place}` : ""} is on the leaderboard yet.`}</p></div>`}<div class="panel-foot"><p role="status">${list.matches > 0 ? (page > 1 ? html`<b>${number(startRank)}–${number(endRank)}</b> of ${number(list.matches)} ${list.matches === 1 ? "user" : "users"}${place && ` in ${place}`}` : html`<b>${number(endRank)}</b>${hasMore ? ` of ${number(list.matches)}` : ""} ${list.matches === 1 ? "user" : "users"}${place && ` in ${place}`}`) : html`<b>0</b> users${place && ` in ${place}`}`}</p>${(page > 1 || hasMore) && html`<div class="actions">${page > 1 && html`<a class="btn" href="${link(period, country, page - 1)}">Previous</a>`}${hasMore && html`<a class="btn" href="${link(period, country, page + 1)}" data-more>Show more</a>`}</div>`}</div></div></section>
${!q && page === 1 && html`<section class="about" aria-label="About this leaderboard"><div><h2>${place ? `Top GitHub contributors in ${place}` : "Top GitHub contributors"}</h2><p>${place ? `This leaderboard tracks top contributors in ${place} on GitHub, ranked by daily, weekly, monthly, yearly and all-time activity.` : "TopContributor is an open leaderboard of GitHub top contributors worldwide, ranked across 24 hours, 7 days, 1 month, 1 year and all time."}</p></div><div><h2>How GitHub top commits are counted</h2><p>Counts come from each profile’s GitHub contribution calendar—tracking top commits, pull requests, issues and reviews per UTC day—and refresh automatically.</p></div><div><h2>Open to every contributor</h2><p>Anyone can add a GitHub username or profile link to compare top commit streaks, yearly totals and ranks globally or by country.</p></div></section>`}`,
	};
}

export async function userPage(db: D1Database, login: string, segment: string): Promise<Page> {
	const user = await getUser(db, login);
	if (!user) return notFound(`${login} isn’t on the leaderboard`, "User not found", "If this is a GitHub user, you can add them.");
	const name = user.name ?? user.login;
	const place = user.country ? countryName(user.country) : "";
	const year = user.periods.find(({ period }) => period === "1y")!;
	const total = user.periods.find(({ period }) => period === "total")!;
	const website = safeLink(user.website);
	const streak = currentStreak(user.days.counts);
	const active = user.days.counts.filter(Boolean).length;
	const months = monthsOf(user.days);
	const allYears = Object.entries(user.years);
	const firstActiveYear = allYears.findIndex(([, count]) => count > 0);
	const years = firstActiveYear >= 0 ? allYears.slice(firstActiveYear) : [];
	const path = userPath(user.login);
	const title = `${user.name ? `${user.name} (@${user.login})` : `@${user.login}`} · GitHub Commits, Contributions & Rank`;
	const description = `${name} made ${plural(year.count, "GitHub commit and contribution", "GitHub commits and contributions")} in the past year, rank ${number(year.rank)} of ${number(user.tracked)} top contributors${place && user.country_rank ? ` (#${number(user.country_rank)} in ${place})` : ""}, and ${number(total.count)} in total.`;

	return {
		status: 200,
		title,
		description,
		path,
		modified: user.refreshed_at,
		image: { url: user.avatar_url, card: "summary", alt: `${name} (@${user.login})` },
		type: "profile",
		profileUsername: user.login,
		about: (origin) => ({
			"@context": "https://schema.org",
			"@type": "ProfilePage",
			url: origin + path,
			name: title,
			description,
			inLanguage: "en",
			dateCreated: user.joined_at,
			dateModified: new Date(user.refreshed_at).toISOString(),
			isPartOf: { "@type": "WebSite", "@id": `${origin}/#website`, name: "GitHub Top Contributors Leaderboard", url: `${origin}/` },
			breadcrumb: {
				"@type": "BreadcrumbList",
				itemListElement: [
					{ "@type": "ListItem", position: 1, name: "Leaderboard", item: `${origin}/` },
					...(place ? [{ "@type": "ListItem", position: 2, name: place, item: `${origin}/?country=${user.country}` }] : []),
					{ "@type": "ListItem", position: place ? 3 : 2, name, item: origin + path },
				],
			},
			mainEntity: {
				"@type": "Person",
				identifier: user.login,
				name,
				alternateName: user.login,
				url: origin + path,
				...(user.bio && { description: user.bio }),
				image: user.avatar_url,
				...(user.company && { worksFor: { "@type": "Organization", name: user.company } }),
				...((user.location || user.country) && {
					homeLocation: {
						"@type": "Place",
						...(user.location && { name: user.location }),
						...(user.country && { address: { "@type": "PostalAddress", addressCountry: user.country } }),
					},
				}),
				sameAs: [`https://github.com/${user.login}`, ...(website ? [website] : [])],
				interactionStatistic: [
					{ "@type": "InteractionCounter", interactionType: "https://schema.org/FollowAction", userInteractionCount: user.followers },
					{ "@type": "InteractionCounter", interactionType: "https://schema.org/WriteAction", name: "GitHub contributions", userInteractionCount: total.count },
				],
			},
		}),
		data: { path: `/users/${segment}`, json: user },
		main: html`<nav class="back" aria-label="Breadcrumb"><a href="/">Leaderboard</a>${place && html`<span class="sep" aria-hidden="true">/</span><a href="/?country=${user.country}"><span class="flag" aria-hidden="true">${flag(user.country!)}</span> ${place}</a>`}</nav>
<div class="profile"><section class="panel person" aria-label="Profile">${avatar(user.avatar_url, 128, { alt: name, eager: true })}
<div class="name"><h1>${name}</h1>${roleBadge(user.role)}</div>
<p class="handle">@${user.login}</p>
${user.bio && html`<p class="bio">${user.bio}</p>`}
<p class="actions"><a class="btn primary" href="https://github.com/${user.login}" rel="noopener">View on GitHub</a>${website && html`<a class="btn" href="${website}" rel="noopener nofollow ugc">Website</a>`}</p>
<ul class="facts">${user.company && html`<li>${user.company}</li>`}${user.location && html`<li>${user.location}</li>`}${place && user.country_rank && html`<li><a href="/?country=${user.country}">Rank ${number(user.country_rank)} of ${number(user.country_tracked)} in ${place}</a></li>`}<li>${plural(user.followers, "follower")}</li><li>${plural(user.repos, "public repository", "public repositories")}</li><li>Joined <time datetime="${user.joined_at}">${day(user.joined_at, { month: "short", year: "numeric" })}</time></li><li>Active ${number(active)} of the last ${number(user.days.counts.length)} days (${Math.round((active / (user.days.counts.length || 1)) * 100)}%)</li></ul></section>
<div class="work"><dl class="kpis">${user.periods.map(({ period, count, rank }) => html`<div class="kpi"><dt>${PERIOD_NAMES[period]}</dt><dd>${number(count)}</dd><dd class="note"><a href="${period === "7d" ? "/" : `/?period=${period}`}">Rank ${number(rank)} of ${number(user.tracked)}</a></dd></div>`)}<div class="kpi${streak ? " accent" : ""}"><dt>Current streak</dt><dd>${plural(streak, "day")}</dd><dd class="note">Days in a row</dd></div></dl>
<div class="columns">${years.length > 0 && html`<section class="card"><h2>By year</h2><table><thead><tr><th scope="col">Year</th><th scope="col" class="count">Contributions</th></tr></thead><tbody>${years.map(([label, count]) => html`<tr><td>${label}</td><td class="count">${number(count)}</td></tr>`)}</tbody></table></section>`}${months.length > 0 && html`<section class="card"><h2>By month</h2><table><thead><tr><th scope="col">Month</th><th scope="col" class="count">Contributions</th></tr></thead><tbody>${months.map(([label, count]) => html`<tr><td>${label}</td><td class="count">${number(count)}</td></tr>`)}</tbody></table></section>`}</div>
<p class="updated">Updated <time datetime="${new Date(user.refreshed_at).toISOString()}">${day(user.refreshed_at)}</time></p></div></div>`,
	};
}

export function notFound(heading: string, title = heading, text = ""): Page {
	return {
		status: 404,
		title,
		description: SITE,
		main: html`<div class="empty page"><h1>${heading}</h1>${text && html`<p>${text}</p>`}<a class="btn" href="/">Go to the leaderboard</a></div>`,
	};
}

/** The address people see. Plain HTTP only stays for local work, so that both never count as separate pages. */
export function originOf(url: string) {
	const { protocol, host, hostname } = new URL(url);
	return hostname === "localhost" || /^[\d.]+$/.test(hostname) ? `${protocol}//${host}` : `https://${host}`;
}

export async function send(assets: Fetcher, url: string, page: Page): Promise<Response> {
	const origin = originOf(url);
	// Without the visitor's own headers: "not modified" would be about the frame, not about this page.
	const frame = await assets.fetch(new Request(new URL("/", url)));
	const image = page.image && new URL(page.image.url, origin).href;
	const head = String(await html`
${page.preload?.map((href) => html`<link rel="preload" href="${href}" as="font" type="font/woff2" crossorigin>
`)}${page.path ? html`<link rel="canonical" href="${origin + page.path}">` : html`<meta name="robots" content="noindex">`}
${page.prev && html`<link rel="prev" href="${origin + page.prev}">
`}${page.next && html`<link rel="next" href="${origin + page.next}">
`}${page.image && html`<meta property="og:site_name" content="${SITE_NAME}">
<meta property="og:type" content="${page.type ?? "website"}">
<meta property="og:locale" content="en_US">
<meta property="og:title" content="${page.title}">
<meta property="og:description" content="${page.description}">
${page.path && html`<meta property="og:url" content="${origin + page.path}">
`}<meta property="og:image" content="${image}">
<meta property="og:image:alt" content="${page.image.alt}">
${page.image.type && html`<meta property="og:image:type" content="${page.image.type}">`}${page.image.width && html`<meta property="og:image:width" content="${page.image.width}"><meta property="og:image:height" content="${page.image.height}">`}
${page.profileUsername && html`<meta property="profile:username" content="${page.profileUsername}">
`}<meta name="twitter:card" content="${page.image.card}">
<meta name="twitter:title" content="${page.title}">
<meta name="twitter:description" content="${page.description}">
<meta name="twitter:image" content="${image}">
<meta name="twitter:image:alt" content="${page.image.alt}">`}
${page.path && page.about && html`<script type="application/ld+json">${json(page.about(origin))}</script>`}
`);
	const description = String(await html`<meta name="description" content="${page.description}">`);
	const main = String(await html`${page.main}`);
	const data = page.data && String(await html`<script type="application/json" id="data">${json(page.data)}</script>`);

	const filled = new HTMLRewriter()
		.on("title", { element: (el) => void el.setInnerContent(page.title) })
		.on('meta[name="description"]', { element: (el) => void el.replace(description, { html: true }) })
		.on("head", { element: (el) => void el.append(head, { html: true }) })
		.on("main", {
			element(el) {
				el.setInnerContent(main, { html: true });
				if (data) el.after(data, { html: true });
			},
		})
		.transform(new Response(frame.body, { status: page.status, headers: frame.headers }));
	filled.headers.delete("ETag");
	filled.headers.set("Cache-Control", "public, max-age=0, must-revalidate");
	filled.headers.set("Content-Language", "en");
	if (page.modified) filled.headers.set("Last-Modified", new Date(page.modified).toUTCString());
	return filled;
}

/** Search engines take up to 50,000 addresses per file. */
const SITEMAP_USERS = 49_000;

export async function sitemap(db: D1Database, origin: string) {
	const all = await everyone(db);
	const countries = new Map<string, number>();
	let modified = 0;
	for (const { country, refreshed_at } of all) {
		if (refreshed_at > modified) modified = refreshed_at;
		if (country) countries.set(country, Math.max(refreshed_at, countries.get(country) ?? 0));
	}
	const users = [...all].sort((a, b) => b.c_total - a.c_total || (a.login < b.login ? -1 : 1)).slice(0, SITEMAP_USERS);
	const entries = [
		...(users.length ? [{ path: "/", at: modified }] : []),
		...[...countries].sort(([a], [b]) => (a < b ? -1 : 1)).map(([country, at]) => ({ path: `/?country=${country}`, at })),
		...users.map((user) => ({ path: userPath(user.login), at: user.refreshed_at })),
	];
	const xml = String(await html`${raw('<?xml version="1.0" encoding="UTF-8"?>')}
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries.map(({ path, at }) => html`<url><loc>${origin + path}</loc><lastmod>${new Date(at).toISOString()}</lastmod></url>
`)}</urlset>
`);
	return { xml, modified: modified || undefined };
}
