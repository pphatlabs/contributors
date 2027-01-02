import { html, raw } from "hono/html";
import {
	acceptPath, ALL_PERIODS, arrangedBadges, avatarUrl, AWARDS, badgesOf, bestRank, borderYears, CLAIM_TEXT, claimedBy, claimPath, claimView, countryChoices, countryName, day, DEFAULT_PERIOD, FAQ, FAQ_PAGE, flagOf, giftName, GIVEN_BORDER, HOME, ICONS, LANGUAGE_STYLE_NAMES, languageCards, LANGUAGES, isAward, isPeriod, levelText, listPath, listView, MAIL_STEPS, manageView, mailView, markdownView, medalCount, medalOf, missingUser, NEWBIE, number, offerText, ownTab, PERIODS, plural, PRIVACY, PRIVACY_PAGE, PROFILE_CARDS, profileCardPath, rankNote, README_BUTTON, README_LIMITS, README_NOTE, README_TABS, README_TEMPLATES, README_TEXT, README_THEMES, README_TITLE, readmeCode, readmePath, readmePageView, REASON_LIMIT, REPO_URL, ROBOTS, ROLES, sectionsOf, shownText, SITE, statsOf, SUBSCRIBE_PAGE, tabPath, userPath,
	userView, winnersPath, winnersView,
} from "../public/shared.js";
import type { MarkdownNode, ProfileCard } from "../public/shared.js";
import type { Account, Gift, Period, Role, UserDetail } from "./api";
import { everyone } from "./board";
import { cardAlt, cardPath, HEIGHT, WIDTH } from "./card";
import { isCountry } from "./country";
import { FEED } from "./feed";
import { winnerYears, winnersOf } from "./history";
import { hasStory, STORY } from "./story";
import { dayOf, getUser, listUsers, PAGE_SIZE } from "./users";

/** An answer of the API that goes along with the page, so that its script doesn't ask for it. */
interface Sent {
	path: string;
	json: unknown;
}

/**
 * What a page says before any JavaScript has run, for search engines and link previews.
 * public/index.html is the frame. The scripts in public/ then draw the full page in place of `main`,
 * so its markup follows theirs, to keep things from moving. What both of them say is in public/shared.js.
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
	/** Differs between visitors, so nothing may keep it. */
	personal?: boolean;
	image?: { url: string; card: "summary" | "summary_large_image"; alt: string; type?: string; width?: number; height?: number };
	type?: "website" | "profile";
	profileUsername?: string;
	/** Structured data, as schema.org has it. */
	about?: (origin: string) => object;
	/** Fonts needed above the fold on this page. */
	preload?: string[];
	main: unknown;
	/** The answer to the first request that the scripts would make, so they don't have to. */
	data?: Sent | Sent[];
}

/** The same everywhere, as Google shows the domain instead when it isn't sure of the name. */
const SITE_NAME = "TopContributor";
export const SITE_DESCRIPTION = "Track GitHub top contributors and top commits, ranked by contributions over 24 hours, 7 days, 1 month, 1 year and all time.";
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
	alt: "TopContributor: GitHub contributors, ranked by their work. Behind it, the leaderboard and a profile.",
	type: "image/png",
	width: 1200,
	height: 630,
} as const;
/** For inside a script element, which `</script>` in somebody's bio would end. */
const json = (value: unknown) => raw(JSON.stringify(value).replace(/</g, "\\u003c"));

function avatar(url: string, size: number, { alt = "", eager = false } = {}) {
	const src = avatarUrl(url, size);
	return eager
		? html`<img class="avatar" src="${src}" alt="${alt}" width="${size}" height="${size}" fetchpriority="high">`
		: html`<img class="avatar" src="${src}" alt="${alt}" width="${size}" height="${size}" loading="lazy" decoding="async">`;
}

const roleBadge = (role: Role | null) =>
	role ? html`<span class="role ${role}" title="${ROLES[role][1]}">${ROLES[role][0]}</span>` : "";

const newbieBadge = ({ newbie }: { newbie: boolean }) => (newbie ? html`<span class="role newbie" title="${NEWBIE[1]}">${NEWBIE[0]}</span>` : "");

const claimedMark = ({ login, claimed }: { login: string; claimed: boolean }) => (claimed ? html`<span class="claimed" role="img" aria-label="${claimedBy(login)}"></span>` : "");

/** Someone's count and rank in one period. */
const kpi = ({ period, count, rank }: UserDetail["periods"][number], tracked: number) =>
	html`<div class="kpi"><dt>${PERIODS[period]}</dt><dd>${number(count)}</dd><dd class="note"><a href="${listPath({ period })}">Rank ${number(rank)} of ${number(tracked)}</a></dd></div>`;

export async function listPage(db: D1Database, query: URLSearchParams): Promise<Page> {
	const asked = query.get("period") ?? "";
	const period = isPeriod(asked) ? asked : DEFAULT_PERIOD;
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
	const { place, title, description, path, prev, next, hasMore, podium, proof, ...text } = listView(list, q);
	const link = (key: Period, code = country, p = 1) => listPath({ period: key, country: code, q, page: p });
	const rows = list.users.slice(podium.length);
	const startRank = (page - 1) * list.pageSize + 1;
	const endRank = Math.min(startRank + list.users.length - 1, list.matches);

	return {
		status: 200,
		title,
		description,
		path,
		prev,
		next,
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
						name: SITE_NAME,
						// In order of preference. Google suggests the domain as the last one.
						alternateName: ["Top Contributors", "GitHub Top Contributors", "GitHub Top Commits", new URL(HOME).hostname],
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
						...(crumbs.length > 1 && { breadcrumb: { "@id": `${pageUrl}#breadcrumb` } }),
					},
					...(crumbs.length > 1 ? [{ "@type": "BreadcrumbList", "@id": `${pageUrl}#breadcrumb`, itemListElement: crumbs }] : []),
				],
			};
		},
		data: { path: `/users?${new URLSearchParams({ period, country, q, page: String(page) })}`, json: list },
		main: html`<section class="hero${!asked && !q && !country && page === 1 ? " intro" : ""}">
<a class="badge" href="https://github.com/pphatlabs/contributors" rel="noopener"><b>Open source</b> · Counts from GitHub</a>
${place ? html`<h1>Top GitHub contributors <em>in ${place}.</em></h1>` : html`<h1>Top GitHub contributors, <em>ranked by their work.</em></h1>`}
<p class="subtitle">${text.subtitle}</p>
<div class="hero-actions"><button type="button" class="slide"><span>Add a user</span><i></i></button>${proof.leaders.length > 0 && html`<div class="proof"><ul>${proof.leaders.map((user) => html`<li><a href="${userPath(user.login)}" aria-label="${user.name ?? user.login}">${avatar(user.avatar_url, 40, { eager: true })}</a></li>`)}</ul><p><b><span>${number(proof.count)}</span> ${proof.unit}</b><span>${proof.note}</span></p></div>`}</div>
<nav class="countries" aria-label="Countries"><a href="${link(period, "")}"${!country ? raw(' aria-current="true"') : ""}><span><b>All countries</b><small>${plural(list.tracked, "user")}</small></span></a>
<ul class="strip">${list.countries.map((group) => html`<li><a href="${link(period, group.country!)}"${group.country === country ? raw(' aria-current="true"') : ""}><span class="flag" aria-hidden="true">${flagOf(group.country!)}</span><span><b>${countryName(group.country!)}</b><small>${plural(group.users, "user")}</small></span></a></li>`)}</ul></nav>
</section>
<div class="toolbar"><nav class="pills" aria-label="Period">${Object.entries(PERIODS).map(([key, name]) => html`<a href="${link(key as Period)}"${key === period ? raw(' aria-current="true"') : ""}>${name}</a>`)}</nav>${place && html`<a class="chosen" href="${link(period, "")}"><span class="flag" aria-hidden="true">${flagOf(country)}</span><span>${place}</span></a>`}</div>
<section id="board" aria-label="${text.label}">${podium.length > 0 && html`<ol class="podium" aria-label="Top three">${podium.map((user) => html`<li class="step ${medalOf(user)}"><a href="${userPath(user.login)}">${avatar(user.avatar_url, 96, { eager: true })}<span class="spot"><span class="sr">Rank </span>${number(user.rank)}</span><span class="title"><b>${user.name ?? user.login}</b>${claimedMark(user)}</span><small>@${user.login}</small><span class="total"><b>${number(user.count)}</b><small>${user.count === 1 ? "contribution" : "contributions"}</small></span>${roleBadge(user.role)}${newbieBadge(user)}</a></li>`)}</ol>`}<div class="panel">${rows.length > 0 ? html`<table class="board"><caption class="sr">${text.caption}</caption><thead><tr><th scope="col" class="rank">Rank</th><th scope="col" class="who">User</th><th scope="col" class="count">Contributions</th></tr></thead>
<tbody>${rows.map((user) => html`<tr><td class="rank"><span>${number(user.rank)}</span></td><td class="who"><a href="${userPath(user.login)}">${avatar(user.avatar_url, 38)}<span><span class="name"><b>${user.name ?? user.login}</b>${claimedMark(user)}${roleBadge(user.role)}${newbieBadge(user)}</span><small>@${user.login}</small></span></a></td><td class="count">${number(user.count)}</td></tr>`)}</tbody></table>` : !podium.length && html`<div class="empty"><p>${text.empty}</p></div>`}<div class="panel-foot"><p role="status">${list.matches > 0 ? (page > 1 ? html`<b>${number(startRank)}–${number(endRank)}</b> of ${number(list.matches)} ${list.matches === 1 ? "user" : "users"}${place && ` in ${place}`}` : html`<b>${number(endRank)}</b>${hasMore ? ` of ${number(list.matches)}` : ""} ${list.matches === 1 ? "user" : "users"}${place && ` in ${place}`}`) : html`<b>0</b> users${place && ` in ${place}`}`}</p>${(page > 1 || hasMore) && html`<div class="actions">${page > 1 && html`<a class="btn" href="${link(period, country, page - 1)}">Previous</a>`}${hasMore && html`<a class="btn" href="${link(period, country, page + 1)}" data-more>Show more</a>`}</div>`}</div></div></section>
${text.about.length > 0 && html`<section class="about" aria-label="About this leaderboard">${text.about.map((part) => html`<div><h2>${part.heading}</h2><p>${part.text}</p></div>`)}</section>`}<a class="back-to-top" href="#" aria-label="Back to top" data-top>${icon("up")}</a>`,
	};
}

export function faqPage(): Page {
	const { title, description, path, subtitle } = FAQ_PAGE;
	return {
		status: 200,
		title,
		description,
		path,
		image: PREVIEW,
		preload: ["/fonts/instrument-serif-latin-italic.woff2"],
		about: (origin) => ({
			"@context": "https://schema.org",
			"@type": "FAQPage",
			"@id": `${origin + path}#page`,
			url: origin + path,
			name: title,
			description,
			inLanguage: "en",
			isPartOf: { "@type": "WebSite", "@id": `${origin}/#website`, name: SITE_NAME, url: `${origin}/` },
			mainEntity: FAQ.map(({ question, answer }) => ({ "@type": "Question", name: question, acceptedAnswer: { "@type": "Answer", text: answer } })),
		}),
		main: html`<div class="faq"><h1>Frequently asked <em>questions</em></h1><p class="subtitle">${subtitle}</p>${FAQ.map(({ question, answer, link }) => html`<details class="card"><summary><h2>${question}</h2></summary><p>${answer}</p>${link && html`<p><a href="${link.href}">${link.text}</a></p>`}</details>`)}<p class="ask">Something else? <a href="${REPO_URL}/issues" rel="noopener">Ask on GitHub</a></p></div>`,
	};
}

export function privacyPage(): Page {
	const { title, description, path, subtitle, updated } = PRIVACY_PAGE;
	return {
		status: 200,
		title,
		description,
		path,
		image: PREVIEW,
		preload: ["/fonts/instrument-serif-latin-italic.woff2"],
		main: html`<div class="faq policy"><h1>Privacy <em>policy</em></h1><p class="subtitle">${subtitle}</p>${PRIVACY.map(({ heading, text }) => html`<section class="card"><h2>${heading}</h2>${text.map((line) => html`<p>${line}</p>`)}</section>`)}<p class="ask">Last changed on ${day(updated)}. A question? <a href="${REPO_URL}/issues" rel="noopener">Ask on GitHub</a>, where everyone can read it.</p></div>`,
	};
}

/** A text with the link to the policy in it. */
const withPolicy = ([before, after]: string[]) => html`${before}<a href="${PRIVACY_PAGE.path}">${CLAIM_TEXT.policy}</a>${after}`;

/** Claiming a profile. Its owner gets the Manage tab of userPage instead. `path` is where the scripts ask for the account. */
export function claimPage(account: Account, params: URLSearchParams, path = "/claim"): Page {
	const { title, heading, text, error, notice, who, signIn } = claimView(account, params);
	const { user, profile } = account;
	return {
		status: 200,
		title,
		description: SITE,
		personal: true,
		image: PREVIEW,
		data: { path, json: account },
		main: html`${profile && html`<nav class="back" aria-label="Breadcrumb"><a href="/">${icon("left")}Leaderboard</a><span class="sep" aria-hidden="true">/</span><a href="${userPath(profile.login)}">${profile.login}</a><span class="sep" aria-hidden="true">/</span><span aria-current="page">${CLAIM_TEXT.crumb}</span></nav>`}<section class="hero mail claim">${who && html`<span class="letter face">${avatar(who.avatar_url, 96, { eager: true })}${claimedMark(who)}</span>`}<h1>${heading}</h1><p class="subtitle">${text}</p>${error && html`<p class="error" role="alert">${error}</p>`}${notice && html`<p class="notice" role="status">${notice}</p>`}${!user || (profile && !profile.mine)
			? html`${(signIn || user) && html`<div class="actions">${signIn && html`<a class="btn primary" href="${signIn.accept}">${CLAIM_TEXT.accept}</a><a class="btn" href="${signIn.href}">${signIn.text}</a>`}${user && html`<a class="btn" href="/claim">${CLAIM_TEXT.manage}</a>`}</div>`}<p class="note">${withPolicy(CLAIM_TEXT.signIn)}</p>`
			: html`<div class="actions"><form method="post" action="/claim/add"><button class="btn primary">${profile ? CLAIM_TEXT.claim : CLAIM_TEXT.add}</button></form><form method="post" action="/claim/sign-out"><button class="btn">Sign out</button></form></div>`}</section>`,
	};
}

/** Subscribing, confirming and unsubscribing. */
export function mailPage({ pathname, searchParams }: URL): Page {
	const { title, description, path, heading, em, text, error, form, step, again } = mailView(pathname, searchParams);
	return {
		status: 200,
		title,
		description: description ?? SITE,
		path,
		image: PREVIEW,
		preload: ["/fonts/instrument-serif-latin-italic.woff2"],
		main: html`<section class="hero mail"><img class="letter" src="/icons/letter.svg" alt="" width="220" height="168"><h1>${heading} <em>${em}</em></h1><p class="subtitle">${text}</p>${form ? html`<form method="post" action="${form.action}">${form.email && html`<input type="email" name="email" required maxlength="254" placeholder="you@example.com" autocomplete="email" aria-label="Email address">`}<button class="btn primary">${form.button}</button></form>` : html`<a class="btn primary" href="/">Go to the leaderboard</a>`}${error && html`<p class="error" role="alert">${error}</p>`}${form?.email && html`<p class="note">Unsubscribe with one click. See the <a href="${PRIVACY_PAGE.path}">privacy policy</a>.</p>`}${again && html`<p class="note">Wrong address? <a href="${SUBSCRIBE_PAGE.path}">Enter another one</a>.</p>`}${step !== undefined && html`<ol class="steps">${MAIL_STEPS.map((name, i) => html`<li${i < step ? raw(' class="done"') : i === step ? raw(' aria-current="step"') : ""}>${name}</li>`)}</ol>`}</section>`,
	};
}

/**
 * For AI assistants, as https://llmstxt.org has it: what the site is, then links. Nothing that people write
 * about themselves, such as names, goes in here, as an assistant could take it for instructions.
 */
export async function llms(db: D1Database, origin: string): Promise<{ text: string; modified: number | undefined }> {
	const [all, years] = await Promise.all([everyone(db), winnerYears(db).catch(() => [])]);
	const users = new Map<string, number>();
	let active = 0;
	let week = 0;
	let modified = 0;
	for (const { country, c_7d, refreshed_at } of all) {
		if (refreshed_at > modified) modified = refreshed_at;
		if (c_7d > 0) {
			active++;
			week += c_7d;
		}
		if (country && isCountry(country)) users.set(country, (users.get(country) ?? 0) + 1);
	}
	const countries = [...users].sort(([a, m], [b, n]) => n - m || (a < b ? -1 : 1)).slice(0, 20);
	const codeList = (ids: string[]) => ids.map((id) => `\`${id}\``).join(", ");
	const periods = codeList(Object.keys(PERIODS));
	const templates = codeList(README_TEMPLATES.map(({ id }) => id));
	const cards = codeList(PROFILE_CARDS.slice(1).map(({ id }) => id));
	const awards = codeList(Object.keys(AWARDS));
	const stats = codeList([ALL_PERIODS, LANGUAGES, "rank", "place", "year", "total", "current-streak"]);
	const earned = codeList(["top-24h", "top-7d", "top-1m", "top-1y", "country", "country-month", "country-year", "streak", "contributions", "years", "project-contributor", "lover", ...Object.keys(AWARDS)]);
	const status = active
		? `${plural(active, "active user")} made ${plural(week, "contribution")} in the past 7 days${modified ? ` (updated ${day(modified)})` : ""}. `
		: modified
			? `Updated ${day(modified)}. `
			: "";
	const text = `# TopContributor

> ${SITE_DESCRIPTION} It tracks ${plural(all.length, "user")} from ${plural(users.size, "country", "countries")}.
> ${status}The JSON API needs no key; prefer \`${origin}/api/users\` and \`${origin}/api/users/{username}\` over scraping HTML pages.

${FAQ.map(({ question, answer }) => `- **${question}** ${answer}`).join("\n")}
- **How do rank history and longest streaks work?** Once each UTC day ends and everyone has been refreshed (or by 06:00 UTC), everyone's rank and count over completed UTC days are saved; profiles show the last 90 saved days. While the current streak counts within the past year's calendar, \`best_streak\` keeps the longest streak seen across refreshes and can grow past a year.
- **What achievements and badges can a profile earn?** Profiles earn bronze, silver and gold medals for ending a UTC day, week, month or year in the leaderboard's top 10 (\`top-24h\`, \`top-7d\`, \`top-1m\`, \`top-1y\`; gold \`#1\`, silver top \`3\`, bronze top \`10\`), current country rank (\`country\`; \`#1\`, \`#2\`, \`#3\` in countries with at least 5 contributors active in the past year), ending a calendar month \`#1\` (\`country-month\`) or calendar year in the top \`3\` (\`country-year\`) of their current country (when at least 5 people there contributed in that period), longest streak (\`streak\`; \`30\`, \`100\`, \`365\` days), total contributions (\`contributions\`; \`1K\`, \`10K\`, \`50K\`) and years active (\`years\`; \`3\`, \`5\`, \`10\` years). GitHub-listed contributors to this repository also earn the \`Contributor\` badge automatically, and people who starred it the \`Lover\` badge (\`lover\`), alongside \`Creator\` and \`Contributor\` roles and special awards (${awards}).
- **How do GitHub profile README cards and badges work?** Every listed user has a README studio at \`${origin}/users/{username}/readme\` with Markdown templates (${templates}) and themed layouts, plus self-contained live SVGs taking \`?theme=dark\` (default) or \`?theme=light\` (wrap dark and light URLs in \`<picture>\` with \`media="(prefers-color-scheme: dark)"\` on GitHub): overview card at \`${origin}/users/{username}/card.svg\`, alternate profile cards at \`${origin}/users/{username}/cards/{id}.svg\` (${cards}), small stat and achievement cards (\`390\` px wide) at \`${origin}/users/{username}/cards/{id}.svg\` (${stats}, or any earned achievement in ${earned}), the \`${LANGUAGES}\` card in other styles at \`${origin}/users/{username}/language/{style}.svg\` (${codeList(LANGUAGE_STYLE_NAMES)}), one language with its logo at \`${origin}/users/{username}/language/logos/{name}.svg\` (such as \`typescript\` or \`cplusplus\`), compact badge at \`${origin}/users/{username}/badge.svg\` (\`?show=country\`, \`rank\`, \`streak\` or \`contributions\`), and link preview image at \`${origin}/users/{username}/preview.jpg\`.
- **How do I look up or add a user through the API?** \`GET ${origin}/api/users/{username}\` returns a user's profile, counts and ranks across all 5 periods (${periods}), \`country_rank\`, \`country_places\`, yearly \`years\`, daily \`days\` for the past year, \`best_streak\`, 90-day rank \`history\`, top-10 \`finishes\`, \`awards\`, \`top_repos\`, \`socials\` and \`nearby\` users (\`404\` if unlisted). \`POST ${origin}/api/users\` with JSON \`{"username": "octocat"}\` (accepts a username, \`@username\` or GitHub profile URL; up to 10 new-user lookups a minute per IP) answers \`201\` \`{ login, added: true }\` when added, \`200\` \`{ login, added: false }\` when already listed, \`403\` if they left the leaderboard or adding isn't available in the country, and \`404\` if GitHub has no such user (organizations can't be added).

## Pages

- [Full description](${origin}/llms-full.txt): every feature, the ids of all cards and achievements, and every field of the API, as Markdown.
- [Leaderboard](${origin}/): everyone, by contributions in the past 7 days. Add \`?period=\` with ${periods}, \`country=\` with a two-letter ISO code such as \`KH\`, \`q=\` to search by username or name, and \`page=\` (${PAGE_SIZE} users per page). Profiles are at \`${origin}/users/{username}\` and their README studio is at \`${origin}/users/{username}/readme\`.
- [FAQ](${origin}${FAQ_PAGE.path}): how people are counted and ranked.
${years.length ? `- [${years[0]} winners by country](${origin}${winnersPath(years[0]!)}): who ended the year in the top 3 of their country, and who was #1 at the end of each month. Other years: ${years.slice(1).map((year) => `\`${winnersPath(year)}\``).join(", ") || "none yet"}.\n` : ""}${hasStory(all) ? `- [Web Story](${origin}${STORY}): the top 10 contributors of the past 7 days, counted down as an AMP story.\n` : ""}- [RSS feed](${origin}${FEED}): the top 10 of each week, from the complete 7-day ranks saved on Mondays.
- [Weekly email](${origin}${SUBSCRIBE_PAGE.path}): the same top 10, by email every Monday.
- [Claim a profile](${origin}/claim): sign in with GitHub, with or without sharing the email address, to show that a profile is yours. Its owner can then choose a border, show, hide and order achievements, order the cards of the profile, get their own rank by email, or leave the leaderboard.
- [Privacy policy](${origin}${PRIVACY_PAGE.path}): what the site stores about listed profiles, claimed accounts, subscribers and visitors, and how to have it deleted.
- [Sitemap](${origin}/sitemap.xml): every country and up to 49,000 users, with \`lastmod\` dates. A user's page is \`${origin}/users/{username}\`.

## API

- [Leaderboard JSON (7 days)](${origin}/api/users?period=7d): JSON, ${PAGE_SIZE} ranked users per page (\`login\`, \`name\`, \`avatar_url\`, \`country\`, \`count\`, \`rank\`, \`role\`, \`claimed\`), plus \`tracked\`, \`matches\`, \`top\`, 7-day \`leaders\`, \`unplaced\` and all \`countries\` (\`country\`, \`users\`, \`count\`). It takes \`period\`, \`country\`, \`q\` to search and \`page\`.
- [Leaderboard JSON (24 hours)](${origin}/api/users?period=24h): JSON, everyone ranked across yesterday and today so far (UTC).
- [Leaderboard JSON (1 month)](${origin}/api/users?period=1m): JSON, everyone ranked over today and the previous 30 UTC days.
- [Leaderboard JSON (1 year)](${origin}/api/users?period=1y): JSON, everyone ranked over the past year's contribution calendar.
- [Leaderboard JSON (All time)](${origin}/api/users?period=total): JSON, everyone ranked by total contributions across all years on GitHub.
- [API reference](${REPO_URL}#api): every request, including \`GET ${origin}/api/users/{username}\` and \`POST ${origin}/api/users\`.
${countries.length ? `
## Countries

${countries.map(([code, count]) => `- [${countryName(code)}](${origin}/?country=${code}): ${plural(count, "user")}`).join("\n")}
` : ""}
## Optional

- [Source code](${REPO_URL}): one open-source Cloudflare Worker (Hono, TypeScript, D1, KV) serving the pages, SVG cards and API.
- [Issues](${REPO_URL}/issues): questions, bug reports and requests to recognize additional locations.
`;
	return { text, modified: modified || undefined };
}

/** A list to put in order, with a switch for what can be hidden. */
const arrange = (action: string, field: string, title: string, text: string, items: { id: string; name: string; note: string; icon: IconName; metal?: string; shown?: boolean }[], chosen: boolean) =>
	html`<form method="post" action="/claim/${action}" class="card arrange"><header><div><h2>${title}${items.some(({ shown }) => shown !== undefined) && html` <span class="chip">${shownText(items.filter(({ shown }) => shown).length, items.length)}</span>`}</h2><p>${text}</p></div><div class="acts"><button class="btn primary">Save</button>${chosen && html`<button class="btn reset" name="reset" value="1" title="${CLAIM_TEXT.resetTitle}">${CLAIM_TEXT.reset}</button>`}</div></header><ol>${items.map(({ id, name, note, icon: sign, metal, shown }, i) => html`<li${metal ? raw(` class="${metal}"`) : ""}><input type="hidden" name="${field}" value="${id}"><span class="grip">${icon("grip")}</span><i class="${metal ? "medal" : "part"}">${icon(sign)}</i><span class="what"><b>${name}</b><small>${note}</small></span><button type="button" class="move" aria-label="Move ${name} up"${i === 0 ? raw(" disabled") : ""}>${icon("up")}</button><button type="button" class="move" aria-label="Move ${name} down"${i === items.length - 1 ? raw(" disabled") : ""}>${icon("down")}</button>${shown !== undefined && html`<span class="toggle"><input type="checkbox" name="show" value="${id}" aria-label="Show ${name}"${shown ? raw(" checked") : ""}><i></i></span>`}</li>`)}</ol></form>`;

const toggle = (name: string, label: string, on = false) => html`<span class="toggle"><input type="checkbox" name="${name}" value="1" aria-label="${label}"${on ? raw(" checked") : ""}><i></i></span>`;
/** What a gift looks like: the medal of a badge, or a ring in the color of a border. */
const giftSign = (gift: string) => (isAward(gift) ? html`<i class="medal">${icon(AWARDS[gift].icon)}</i>` : html`<i class="border-preview ring yearly-winner" data-style="${Number(gift.slice(GIVEN_BORDER.length)) % 12}"></i>`);

/** Asks the owner whether we may email them about gifts, until they answer. */
function askForEmail(login: string) {
	const { note, title, text, yes, no } = CLAIM_TEXT.giftMail.ask;
	return html`<section class="card offer consent">${icon("envelope")}<div><small>${note}</small><h2>${title}</h2><p>${withPolicy(text)}</p></div><form method="post" action="/claim/stop-gift-mail"><a class="btn primary" href="${acceptPath(login)}">${yes}</a><button class="btn">${no}</button></form></section>`;
}

/** What they answered, to change it. */
const giftMail = (login: string, email: string | null) =>
	html`<section class="card offer consent answered">${icon("envelope")}<div><h2>${CLAIM_TEXT.giftMail.title}</h2>${email && html`<small>${email}</small>`}<p>${email ? CLAIM_TEXT.giftMail.on : withPolicy(CLAIM_TEXT.giftMail.ask.text)}</p></div>${email ? html`<form method="post" action="/claim/stop-gift-mail"><button class="btn outline">${CLAIM_TEXT.giftMail.turnOff}</button></form>` : html`<a class="btn outline" href="${acceptPath(login)}">${CLAIM_TEXT.giftMail.turnOn}</a>`}</section>`;

/** Something the owner was given and has yet to accept. */
const offered = (offer: Gift) =>
	html`<section class="card offer${isAward(offer.gift) ? ` ${AWARDS[offer.gift].metal}` : ""}">${giftSign(offer.gift)}<div><small>${CLAIM_TEXT.offer}</small><h2>${giftName(offer.gift)}</h2><p>${offerText(offer)}</p></div><form method="post" action="/claim/gift"><input type="hidden" name="gift" value="${offer.gift}"><button class="btn primary">Accept</button><button class="btn" name="decline" value="1">Decline</button></form></section>`;

/** What the creator of the site can give people, and on what terms. The script turns the names into a list to pick from. */
function giveAway() {
	const { terms, to } = CLAIM_TEXT;
	const row = (title: string, note: string, control: unknown) => html`<label class="term"><span><b>${title}</b>${note && html`<small>${note}</small>`}</span>${control}</label>`;
	const gift = (id: string, look: string, text: unknown) => html`<label class="gift${look && ` ${look}`}"><input type="checkbox" name="gift" value="${id}">${giftSign(id)}${text}</label>`;
	return html`<section class="card give"><header><h2>${CLAIM_TEXT.give}</h2><span class="chip">${CLAIM_TEXT.creator}</span></header><p>${CLAIM_TEXT.giveText}</p><form method="post" action="/claim/give">
<fieldset class="whom"><legend>Who</legend><div class="segment"><label><input type="radio" name="to" value="one" checked>${to.one}</label><label><input type="radio" name="to" value="several">${to.several}</label><label><input type="radio" name="to" value="all">${to.all}</label></div><input name="username" maxlength="2500" placeholder="GitHub username" autocomplete="off" autocapitalize="none" spellcheck="false" aria-label="GitHub username"><p>${CLAIM_TEXT.recipient.several}</p></fieldset>
<fieldset><legend>Badges</legend>${Object.entries(AWARDS).map(([id, { name, note, metal }]) => gift(id, metal, html`<span><b>${name}</b><small>${note}</small></span>`))}</fieldset>
<fieldset class="years"><legend>Borders</legend>${borderYears().map((year) => gift(GIVEN_BORDER + year, "", html`<b>${year}</b>`))}</fieldset>
<fieldset class="terms"><legend>Terms</legend>
${row(terms.claimed, "", toggle("claimed", terms.claimed))}
${row(terms.country, "", html`<select name="country"><option value="">${terms.anyCountry}</option>${countryChoices().map(({ code, name }) => html`<option value="${code}">${name}</option>`)}</select>`)}
${row(terms.least, "", html`<input type="number" name="least" min="0" max="9999999" step="1" inputmode="numeric" placeholder="0">`)}
${row(terms.until, terms.untilNote, html`<input type="date" name="until" min="${dayOf(Date.now())}">`)}
${row(terms.reason, terms.reasonNote, html`<input name="reason" maxlength="${REASON_LIMIT}" placeholder="Winner of the New Year giveaway" autocomplete="off">`)}
${row(terms.accept, terms.acceptNote, toggle("accept", terms.accept))}
${row(terms.mail, terms.mailNote, toggle("mail", terms.mail, true))}</fieldset>
<div class="acts"><button class="btn primary">Give</button><button class="btn danger" name="take" value="1" formnovalidate>Take away</button></div></form></section>`;
}

/** What only the owner can do. */
function manage({ login, weekly, creator, offers, gift_mail, ask_email }: NonNullable<Account["user"]>, user: UserDetail, params: URLSearchParams) {
	const badges = arrangedBadges(user);
	const { yearlyBorder, yearlyStyle, yearlyTitle } = userView(user);
	const { error, notice } = manageView(params, creator);
	return html`<div class="manage">${error && html`<p class="error" role="alert">${error}</p>`}${notice && html`<p class="notice" role="status">${notice}</p>`}${ask_email && askForEmail(login)}
${ownTab(params, creator) === "give" ? giveAway() : html`${offers.map(offered)}
<section class="card tile"><header><span class="border-preview ${yearlyBorder ? "ring yearly-winner" : "default-border"}"${yearlyBorder ? html` data-year="${yearlyBorder}" data-style="${yearlyStyle}"` : ""} aria-hidden="true">${avatar(user.avatar_url, 48, { eager: true })}</span><div><h2>Profile border</h2><small>${yearlyBorder ? yearlyTitle : CLAIM_TEXT.defaultBorder}</small></div></header><p>${CLAIM_TEXT.border}</p><button type="button" class="btn outline" aria-haspopup="dialog">${CLAIM_TEXT.editBorder}</button></section>
<section class="card tile"><header><i class="part">${icon("envelope")}</i><div><h2>Your rank by email</h2><small${weekly ? raw(' class="on"') : ""}>${weekly ? CLAIM_TEXT.weeklyState.on : CLAIM_TEXT.weeklyState.off}</small></div></header><p>${weekly ? CLAIM_TEXT.weeklyOn : CLAIM_TEXT.weekly}</p>${weekly ? html`<form method="post" action="/claim/stop-weekly"><button class="btn outline">Turn off</button></form>` : html`<form method="post" action="/claim/weekly"><input type="email" name="email" required maxlength="254" placeholder="you@example.com" autocomplete="email" aria-label="Email address"><button class="btn outline">Get it</button></form>`}</section>
${!ask_email && giftMail(login, gift_mail)}
${badges.length > 0 && arrange("badges", "badge", "Achievements", CLAIM_TEXT.badges, badges.map(({ badge, shown }) => ({ ...badge, shown })), user.badge_choice !== null)}
${arrange("sections", "section", "Cards on your profile", CLAIM_TEXT.sections, sectionsOf(user), user.sections !== null)}
<section class="card danger-zone"><div><h2>Leave the leaderboard</h2><p>${CLAIM_TEXT.leave}</p></div><form method="post" action="/claim/remove"><label><input type="checkbox" required> I want to leave</label><button class="btn danger">Remove me</button></form></section>`}</div>`;
}

/** Someone's profile. With an account, its owner manages it. */
export async function userPage(user: UserDetail | null, login: string, segment: string, profileOwner = false, account: Account | null = null, params = new URLSearchParams()): Promise<Page> {
	if (!user) {
		const { heading, title, text } = missingUser(login);
		return notFound(heading, title, text);
	}
	const { name, place, title, description, path, website, active, streak, years, months, badges, crown, yearlyBorder, yearlyStyle, yearlyTitle, ...text } = userView(user);
	const at = account ? ownTab(params, account.user?.creator) : "overview";
	const seen = { ...user, ...(profileOwner ? { profile_owner: true } : {}) };
	const photo = avatar(user.avatar_url, 128, { alt: name, eager: true });
	const best = user.history.length > 1 && bestRank(user.history, DEFAULT_PERIOD);
	/** The cards, which the owner can put in another order. The calendar needs the script. */
	const cards: Record<ReturnType<typeof sectionsOf>[number]["id"], unknown> = {
		stats: html`<div><dl class="kpis">${user.periods.map((place) => kpi(place, user.tracked))}<div class="kpi${streak ? " accent" : ""}"><dt>Current streak</dt><dd>${plural(streak, "day")}</dd><dd class="note">Days in a row</dd></div></dl></div>`,
		achievements: badges.length > 0 && html`<section class="card"><div class="card-top"><h2>Achievements</h2><p class="note">${medalCount(badges)}</p></div>${profileAchievements(badges)}</section>`,
		calendar: "",
		history: html`<section class="card history"><div class="card-top"><h2>Rank history</h2><p class="note">${best ? html`${best.text} <b>${number(best.rank)}</b>` : rankNote(user.history)}</p></div></section>`,
		charts: html`<div class="columns">${years.length > 0 && html`<section class="card"><h2>By year</h2><table><thead><tr><th scope="col">Year</th><th scope="col" class="count">Contributions</th></tr></thead><tbody>${years.map(({ name, count }) => html`<tr><td>${name}</td><td class="count">${number(count)}</td></tr>`)}</tbody></table></section>`}${months.length > 0 && html`<section class="card"><h2>By month</h2><table><thead><tr><th scope="col">Month</th><th scope="col" class="count">Contributions</th></tr></thead><tbody>${months.map(({ name, count }) => html`<tr><td>${name}</td><td class="count">${number(count)}</td></tr>`)}</tbody></table></section>`}</div>`,
		about: html`<section class="card words"><h2>${text.about.heading}</h2>${text.about.text.map((line) => html`<p>${line}</p>`)}</section>`,
		nearby: user.nearby.users.length > 0 && html`<section class="card near"><div class="card-top"><h2>${text.nearby}</h2><p class="note">Contributions in the past year</p></div><ul>${user.nearby.users.map((other) => html`<li><a href="${userPath(other.login)}">${avatar(other.avatar_url, 36)}<span><b>${other.name ?? other.login}</b><small>Rank ${number(other.rank)} · ${number(other.count)}</small></span></a></li>`)}</ul></section>`,
	};

	return {
		status: 200,
		title: at === "overview" ? title : at === "give" ? CLAIM_TEXT.give : CLAIM_TEXT.manage,
		description: account ? SITE : description,
		path: account ? undefined : path,
		modified: user.refreshed_at,
		image: { url: cardPath(user.login), card: "summary_large_image", alt: cardAlt(user), type: "image/jpeg", width: WIDTH, height: HEIGHT },
		type: "profile",
		profileUsername: user.login,
		personal: profileOwner,
		// Without GitHub's numbers, such as followers: Google only wants those of the site that the page is on.
		about: (origin) => ({
			"@context": "https://schema.org",
			"@graph": [
				{
					"@type": "ProfilePage",
					"@id": `${origin + path}#page`,
					url: origin + path,
					name: title,
					description,
					inLanguage: "en",
					dateModified: new Date(user.refreshed_at).toISOString(),
					isPartOf: { "@type": "WebSite", "@id": `${origin}/#website`, name: SITE_NAME, url: `${origin}/` },
					breadcrumb: { "@id": `${origin + path}#breadcrumb` },
					mainEntity: {
						"@type": "Person",
						"@id": `${origin + path}#person`,
						identifier: user.login,
						name,
						alternateName: user.login,
						url: origin + path,
						...(user.bio?.trim() && { description: user.bio.trim() }),
						image: user.avatar_url,
						// GitHub writes an organization's account as "@name".
						...(user.company && { worksFor: { "@type": "Organization", name: user.company.trim().replace(/^@/, "") } }),
						...((user.location || user.country) && {
							homeLocation: {
								"@type": "Place",
								...(user.location && { name: user.location }),
								...(user.country && { address: { "@type": "PostalAddress", addressCountry: user.country } }),
							},
						}),
						sameAs: [`https://github.com/${user.login}`, ...(website ? [website] : [])],
					},
				},
				{
					"@type": "BreadcrumbList",
					"@id": `${origin + path}#breadcrumb`,
					itemListElement: [
						{ "@type": "ListItem", position: 1, name: "Leaderboard", item: `${origin}/` },
						...(place ? [{ "@type": "ListItem", position: 2, name: place, item: `${origin}/?country=${user.country}` }] : []),
						{ "@type": "ListItem", position: place ? 3 : 2, name, item: origin + path },
					],
				},
			],
		}),
		// The Manage tab asks for both, and for the profile by its name on the leaderboard, see manage in public/claim.js.
		data: account ? [{ path: `/users/${segment}/claim`, json: account }, { path: `/users/${user.login}`, json: seen }] : { path: `/users/${segment}`, json: seen },
		main: html`<nav class="back" aria-label="Breadcrumb"><a href="/">Leaderboard</a>${place && html`<span class="sep" aria-hidden="true">/</span><a href="/?country=${user.country}"><span class="flag" aria-hidden="true">${flagOf(user.country!)}</span> ${place}</a>`}</nav>
<div class="profile"><section class="panel person${crown ? ` ${crown}` : ""}${yearlyBorder ? " yearly-winner" : ""}" aria-label="Profile">${crown || yearlyBorder ? html`<i class="ring${yearlyBorder ? " yearly-winner" : ""}"${yearlyBorder ? raw(` data-year="${yearlyBorder}" data-style="${yearlyStyle}" title="${yearlyTitle}"`) : ""}>${photo}<svg class="crown" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS.crown}"></path></svg></i>` : photo}
<div class="name"><h1>${name}</h1>${claimedMark(user)}${roleBadge(user.role)}</div>
<p class="handle">@${user.login}</p>
${user.bio && html`<p class="bio">${user.bio}</p>`}
<p class="actions"><a class="btn outline visit" href="https://github.com/${user.login}" rel="noopener"><span class="swap">${icon("github")}</span><span class="label">GitHub</span></a>${website && html`<a class="btn outline visit" href="${website}" rel="noopener nofollow ugc"><span class="swap">${icon("link")}</span><span class="label">Website</span></a>`}</p>
<p class="reach"><span>${text.followers}</span><span>${text.repos}</span></p>
<div class="standing">${text.countryPlace && html`<a class="country-place" aria-label="${text.countryRank}" href="${listPath({ country: user.country })}"><b>${text.countryPlace.rank}</b><span>${text.countryPlace.of}</span><span class="flag" aria-hidden="true">${flagOf(user.country!)}</span></a>`}<div class="active-days"><p><span>Active days</span><b>${text.activeDays}</b></p><progress value="${active}" max="${user.days.counts.length || 1}" aria-label="Active days"></progress></div></div>
<ul class="facts">${user.company && html`<li>${icon("company")}${user.company}</li>`}${text.location && html`<li>${icon("pin")}${text.location}</li>`}<li>${icon("joined")}<span>Joined <time datetime="${user.joined_at}">${text.joined}</time></span></li></ul>
<div class="own"><a class="btn outline generate" href="${readmePath(user.login)}">${icon("repos")}${README_BUTTON}</a>${!profileOwner && html`<p class="mine">Is this you? <a href="${claimPath(user.login)}" rel="nofollow">${user.claimed ? CLAIM_TEXT.manage : CLAIM_TEXT.claim}</a></p>`}</div></section>
<div class="work">${profileOwner && html`<div class="views"><nav aria-label="Your profile">${(["overview", "manage", ...(user.role === "creator" ? ["give" as const] : [])] as const).map((tab) => html`<a href="${tabPath(user.login, tab)}"${tab === at ? raw(' aria-current="page"') : ""}>${CLAIM_TEXT.tabs[tab]}</a>`)}</nav><form method="post" action="/claim/sign-out"><button class="btn">Sign out</button></form></div>`}${account?.user ? manage(account.user, user, params) : html`${user.ask_email && html`<div class="manage">${askForEmail(user.login)}</div>`}<div class="sections">${sectionsOf(user).filter(({ shown }) => shown).map(({ id }) => cards[id])}</div>
<p class="updated">Updated <time datetime="${new Date(user.refreshed_at).toISOString()}">${day(user.refreshed_at)}</time></p>`}</div></div>`,
	};
}

const badgeTimes = (times?: number) =>
	times ? html`<em class="times"><span class="sr">, ${number(times)} times</span><span aria-hidden="true">×${number(times)}</span></em>` : "";

const profileAchievements = (badges: ReturnType<typeof userView>["badges"]) =>
	html`<ul class="earned">${badges.map((badge) => html`<li class="${badge.metal}${badge.id === "project-contributor" || badge.id === "sponsor" ? " special-medal" : ""}"><button type="button" class="badge-open" aria-haspopup="dialog"><span class="trophy" aria-hidden="true"><i>${icon(badge.icon)}</i></span><span class="badge-name"><b>${badge.name}</b>${badgeTimes(badge.times)}</span><small>${badge.note}</small></button></li>`)}</ul>`;

const achievements = (badges: ReturnType<typeof userView>["badges"]) =>
	html`<ul class="earned">${badges.map((badge) => html`<li class="${badge.metal}${badge.id === "project-contributor" || badge.id === "sponsor" ? " special-medal" : ""}"><span class="trophy" aria-hidden="true"><i>${icon(badge.icon)}</i></span><span class="badge-name"><b>${badge.name}</b>${badgeTimes(badge.times)}</span><small>${badge.note}</small>${badge.next && html`<progress value="${badge.next.share}" max="1" aria-label="Progress to the next level"></progress>`}<small class="next">${levelText(badge)}</small></li>`)}</ul>`;

/** The README for someone's GitHub profile, to copy, with what they earned and their numbers beside it. */
export async function readmePage(db: D1Database, login: string, segment: string): Promise<Page> {
	const user = await getUser(db, login);
	if (!user) {
		const { heading, title, text } = missingUser(login);
		return notFound(heading, title, text);
	}
	const [badges, stats, languages] = [badgesOf(user), statsOf(user).filter(({ id }) => id !== LANGUAGES), languageCards(user)];
	// What needs the script is there from the start, so that nothing moves when the script draws it. Until then it can't be used.
	const head = html`<div class="head wait" inert><div class="switch"><button type="button" aria-pressed="false">${README_TABS.edit}</button><button type="button" aria-pressed="true">${README_TABS.preview}</button></div></div>`;
	const readme = html`<section class="readme"><p class="label plain">${README_TABS.preview}</p><div class="editor">${head}<div class="panes"><div class="sheet"><div class="doc">${drawMarkdown(markdownView(readmeCode(user)))}</div></div></div><div class="foot"><i class="skeleton wait"></i><span class="limits">${README_LIMITS}</span></div></div><p class="label plain">${README_TABS.code}</p><div class="code plain"><pre tabindex="0" aria-label="Code for your README"><code>${readmeCode(user)}</code></pre></div></section>`;
	type Pictured = { src: (theme: "dark" | "light") => string; size: { width: number; height: number } };
	const pictures = (card: Pictured) => (["dark", "light"] as const).map((theme) => html`<img class="${theme}" src="${card.src(theme)}" alt="" width="${card.size.width}" height="${card.size.height}" loading="lazy">`);
	const pictured = (cards: (Pictured & { name: string; note: string })[]) => html`<ul class="whole">${cards.map((card) => html`<li>${pictures(card)}<b>${card.name}</b><small>${card.note}</small></li>`)}</ul>`;
	const template = (name: string, note: string, sketch: unknown, pressed = false) => html`<li><button type="button" title="${note}" aria-pressed="${String(pressed)}">${sketch}<span><b>${name}</b><small>${note}</small></span>${icon("check")}</button></li>`;
	const starters = html`<section class="starters wait" inert><h2>Templates</h2><ul class="templates">${README_TEMPLATES.map(({ name, note, sketch }, i) => template(name, note, html`<i class="sketch">${sketch.map((part) => html`<i class="${part}"></i>`)}</i>`, i === 0))}</ul><h3>Themes</h3><ul class="templates themes">${README_THEMES.map(({ card }) => template(card.name, card.note, html`<i class="sketch page"><i class="title"></i>${pictures({ size: card.size, src: (theme) => profileCardPath(user.login, card, theme) })}<i></i><i class="short"></i></i>`))}</ul></section>`;
	// How many of each are in the README, if any. To begin with, that is the big card.
	const tab = (name: string, open = false) => html`<button type="button" role="tab" aria-selected="${String(open)}"><span class="tab"><b>${name}</b><small${open ? raw(' class="some"') : ""}>${open && 1}</small></span></button>`;
	const tabs = html`<div class="tabs wait" inert>${tab("Cards", true)}${languages.length > 0 && tab("Languages")}${badges.length > 0 && tab("Achievements")}${tab("Stats")}</div><div class="find wait" inert>${icon("search")}<input type="search" placeholder="Search cards" aria-label="Search cards"><kbd class="hint">/</kbd></div>`;
	return {
		status: 200,
		...readmePageView(user),
		data: { path: `/users/${segment}`, json: user },
		main: html`<header class="studio-bar"><nav class="back" aria-label="Breadcrumb"><a href="/">${icon("left")}<span>Leaderboard</span></a><span class="sep" aria-hidden="true">/</span><a href="${userPath(user.login)}">${avatar(user.avatar_url, 24)}<span>${user.login}</span></a><span class="sep" aria-hidden="true">/</span></nav><h1>${README_TITLE}</h1><p>${README_TEXT} <span>${README_NOTE}</span></p><div class="tools wait" inert><button type="button" class="btn theme"><span class="sun">${icon("sun")}</span><span class="moon">${icon("moon")}</span></button><button type="button" class="btn primary">${icon("copy")}<span>Copy</span></button></div></header>
<div class="beside studio">${readme}${starters}<aside class="library" aria-label="Cards for your README">${tabs}<div class="shelf"><details open><summary><h2>Profile cards</h2><small>${PROFILE_CARDS.length}</small></summary>${pictured(PROFILE_CARDS.map((card) => ({ ...card, src: (theme) => profileCardPath(user.login, card, theme) })))}</details>${languages.length > 0 && html`<details><summary><h2>Languages</h2><small>${languages.length}</small></summary>${pictured(languages)}</details>`}${badges.length > 0 && html`<details><summary><h2>Achievements</h2><small>${badges.length}</small></summary>${achievements(badges)}</details>`}<details><summary><h2>Stats</h2><small>${stats.length}</small></summary><ul class="stats">${stats.map(({ label, name, note, wide }) => html`<li><span>${label}${wide && html`<small>${note}</small>`}</span>${!wide && html`<b>${name}</b>`}</li>`)}</ul></details></div></aside></div>`,
	};
}

/** Who ended a year, and each month of it, on top of their country. */
export async function winnersPage(db: D1Database, year: string): Promise<Page> {
	const winners = await winnersOf(db, year);
	if (!winners) return notFound("Page not found");
	const { title, description, path, heading, em, subtitle, countries, others } = winnersView(winners);
	const picture = (user: { avatar_url: string; metal?: string }, size: number) =>
		user.metal ? html`<i class="ring">${avatar(user.avatar_url, size)}${icon("crown")}</i>` : avatar(user.avatar_url, size);
	return {
		status: 200,
		title,
		description,
		path,
		image: PREVIEW,
		preload: ["/fonts/instrument-serif-latin-italic.woff2"],
		about: (origin) => ({
			"@context": "https://schema.org",
			"@type": "CollectionPage",
			"@id": `${origin + path}#page`,
			url: origin + path,
			name: title,
			description,
			inLanguage: "en",
			isPartOf: { "@type": "WebSite", "@id": `${origin}/#website`, name: SITE_NAME, url: `${origin}/` },
			hasPart: countries.filter(({ podium }) => podium.length).map(({ name, podium }) => ({
				"@type": "ItemList",
				name: `Top GitHub contributors in ${name}, ${year}`,
				itemListOrder: "https://schema.org/ItemListOrderDescending",
				itemListElement: podium.map((user) => ({ "@type": "ListItem", position: user.rank, name: user.name ?? user.login, url: origin + userPath(user.login) })),
			})),
		}),
		data: { path: `/winners/${year}`, json: winners },
		main: html`<nav class="back" aria-label="Breadcrumb"><a href="/">Leaderboard</a><span class="sep" aria-hidden="true">/</span><span aria-current="page">${heading}</span></nav>
<div class="winners"><h1>${heading} <em>${em}</em></h1><p class="subtitle">${subtitle}</p>${countries.length > 1 && html`<nav class="jump" aria-label="Countries">${countries.map(({ country, name }) => html`<a href="#${country}"><span class="flag" aria-hidden="true">${flagOf(country)}</span>${name}</a>`)}</nav>`}
${countries.map(({ country, name, podium, months, most }) => html`<section class="card place" id="${country}" aria-labelledby="${country}-name"><div class="card-top"><h2 id="${country}-name"><span class="flag" aria-hidden="true">${flagOf(country)}</span>${name}</h2><a class="note" href="/?country=${country}">${name} leaderboard</a></div>${podium.length > 0 && html`<h3>Top 3 of ${year}</h3><ol class="podium" aria-label="Top three of ${year} in ${name}">${podium.map((user) => html`<li class="step ${user.metal}"><a href="${userPath(user.login)}">${picture(user, 96)}<span class="spot"><span class="sr">Rank </span>${number(user.rank)}</span><span class="title"><b>${user.name ?? user.login}</b>${claimedMark(user)}</span><small>@${user.login}</small><span class="total"><b>${number(user.count)}</b><small>in ${year}</small></span></a></li>`)}</ol>`}${months.length > 0 && html`<h3>#1 of each month</h3>${most.map(({ winner, months: won }) => html`<p class="most gold"><span>Most months at #1</span><a href="${userPath(winner.login)}">${avatar(winner.avatar_url, 24)}<b>${winner.name ?? winner.login}</b></a><em class="times"><span class="sr">, ${number(won.length)} times</span><span aria-hidden="true">×${number(won.length)}</span></em><small>${won.join(", ")}</small></p>`)}<ol class="month-wins">${months.map(({ name: month, winners: first }) => html`<li class="gold"><small>${month}</small>${first.map((user) => html`<a href="${userPath(user.login)}"><i class="ring">${avatar(user.avatar_url, 36)}</i><span><b>${user.name ?? user.login}</b><small>@${user.login}</small></span></a>`)}</li>`)}</ol>`}</section>`)}
${others.length > 0 && html`<p class="ask">Other years: ${others.map((other, i) => html`${i ? ", " : ""}<a href="${winnersPath(other)}">${other}</a>`)}</p>`}</div>`,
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
`)}${page.path ? html`<link rel="canonical" href="${origin + page.path}">` : ""}
<meta name="robots" content="${page.path ? ROBOTS.listed : ROBOTS.unlisted}">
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
	filled.headers.set("Cache-Control", page.personal ? "private, no-store" : "public, max-age=0, must-revalidate");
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
	const entries: { path: string; at?: number }[] = [
		...(users.length ? [{ path: "/", at: modified }, { path: FAQ_PAGE.path }, { path: SUBSCRIBE_PAGE.path }, { path: PRIVACY_PAGE.path }] : []),
		...(hasStory(all) ? [{ path: STORY, at: modified }] : []),
		...[...countries].sort(([a], [b]) => (a < b ? -1 : 1)).map(([country, at]) => ({ path: `/?country=${country}`, at })),
		...users.map((user) => ({ path: userPath(user.login), at: user.refreshed_at })),
	];
	const xml = String(await html`${raw('<?xml version="1.0" encoding="UTF-8"?>')}
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries.map(({ path, at }) => html`<url><loc>${origin + path}</loc>${at && html`<lastmod>${new Date(at).toISOString()}</lastmod>`}</url>
`)}</urlset>
`);
	return { xml, modified: modified || undefined };
}

type IconName = keyof typeof ICONS;
/** Like icon in public/dom.js. */
const icon = (name: IconName) => html`<svg class="icon ${name}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICONS[name]}"/></svg>`;

/** The README as GitHub draws it, from its own code. Its tags and attributes come from markdownView, so only the text needs escaping. */
function drawMarkdown(nodes: MarkdownNode[]): unknown {
	return nodes.map((node) => {
		if (typeof node === "string") return node;
		const start = html`${raw(`<${node.tag}`)}${Object.entries(node.props).map(([name, value]) => html` ${raw(name)}="${value}"`)}>`;
		return ["br", "hr", "img"].includes(node.tag) ? start : html`${start}${drawMarkdown(node.children)}${raw(`</${node.tag}>`)}`;
	});
}
