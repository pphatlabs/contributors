import { html, raw } from "hono/html";
import { isCountry } from "./country";
import { getUser, isPeriod, listUsers, type Period } from "./users";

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
	image?: { url: string; card: "summary" | "summary_large_image"; alt: string };
	type?: "website" | "profile";
	/** Structured data, as schema.org has it. */
	about?: (origin: string) => object;
	main: unknown;
	/** The answer to the first request that the scripts would make, so they don't have to. */
	data?: { path: string; json: unknown };
}

const SITE = "GitHub contributors leaderboard";
const PREVIEW = { url: "/preview.png", card: "summary_large_image", alt: "GitHub contributors, ranked by their work." } as const;
const PERIOD_NAMES: Record<Period, string> = { "24h": "24h", "7d": "7 days", "1m": "1 month", "1y": "1 year", total: "Total" };

const regions = new Intl.DisplayNames(["en"], { type: "region" });
const countryName = (code: string) => regions.of(code)!.replace(/ SAR China$/, "");
const flag = (code: string) => String.fromCodePoint(...[...code].map((letter) => letter.charCodeAt(0) + 0x1f1a5));
const number = (n: number) => n.toLocaleString("en");
const plural = (n: number, one: string) => `${number(n)} ${one}${n === 1 ? "" : "s"}`;
const userPath = (login: string) => `/users/${encodeURIComponent(login)}`;
/** For inside a script element, which `</script>` in somebody's bio would end. */
const json = (value: unknown) => raw(JSON.stringify(value).replace(/</g, "\\u003c"));

function avatar(url: string, size: number) {
	const src = new URL(url);
	src.searchParams.set("s", String(size * 2));
	return html`<img class="avatar" src="${src.href}" alt="" width="${size}" height="${size}">`;
}

export async function listPage(db: D1Database, query: URLSearchParams): Promise<Page> {
	const asked = query.get("period") ?? "";
	const period = isPeriod(asked) ? asked : "7d";
	const q = (query.get("q") ?? "").trim();
	const country = (query.get("country") ?? "").toUpperCase();
	if (country && !isCountry(country)) return notFound("Page not found");
	const list = await listUsers(db, { period, search: q.slice(0, 100), page: 1, country });

	const place = country && countryName(country);
	// A period only sorts the same people anew, so all of them count as one page. Search results aren't pages at all.
	const path = q || (country && !list.users.length) ? undefined : country ? `/?country=${country}` : "/";
	const link = (key: Period, code = country) => {
		const params = new URLSearchParams({ ...(key !== "7d" && { period: key }), ...(code && { country: code }), ...(q && { q }) });
		return params.size ? `/?${params}` : "/";
	};
	return {
		status: 200,
		title: place ? `${place}: top GitHub contributors` : SITE,
		description: place
			? `GitHub users from ${place}, ranked by their contributions over 24 hours, 7 days, 1 month, 1 year and all time. ${plural(list.matches, "user")} so far, and anyone can be added.`
			: `See who contributes the most on GitHub: ${plural(list.tracked, "user")} from ${list.countries.length} countries, ranked over 24 hours, 7 days, 1 month, 1 year and all time.`,
		path,
		image: PREVIEW,
		type: "website",
		about: (origin) => ({
			"@context": "https://schema.org",
			"@graph": [
				{ "@type": "WebSite", name: SITE, url: `${origin}/` },
				{
					"@type": "ItemList",
					name: place ? `Top GitHub contributors: ${place}` : "Top GitHub contributors",
					numberOfItems: list.users.length,
					itemListElement: list.users.map((user, i) => ({ "@type": "ListItem", position: i + 1, name: user.name ?? user.login, url: origin + userPath(user.login) })),
				},
			],
		}),
		data: { path: `/users?${new URLSearchParams({ period, country, q, page: "1" })}`, json: list },
		main: html`<section class="hero${!asked && !q && !country && " intro"}">
<a class="badge" href="https://github.com/pphatlabs/contributors" rel="noopener"><b>Open source</b> · Counts from GitHub</a>
<h1>GitHub contributors, <em>ranked by their work.</em></h1>
<p class="subtitle">See who contributes the most in a day, a week, a month, a year or all time. Anyone can be added.</p>
<div class="hero-actions"><button type="button" class="slide"><span>Add a user</span><i></i></button></div>
<nav class="countries" aria-label="Countries"><a href="${link(period, "")}"><span><b>All countries</b><small>${plural(list.tracked, "user")}</small></span></a>
<ul class="strip">${list.countries.map((group) => html`<li><a href="${link(period, group.country!)}"><span class="flag" aria-hidden="true">${flag(group.country!)}</span><span><b>${countryName(group.country!)}</b><small>${plural(group.users, "user")}</small></span></a></li>`)}</ul></nav>
</section>
<div class="toolbar"><nav class="pills" aria-label="Period">${Object.entries(PERIOD_NAMES).map(([key, name]) => html`<a href="${link(key as Period)}">${name}</a>`)}</nav></div>
<section id="board" aria-label="Leaderboard"><div class="panel">${place && html`<h2>${place}</h2>`}
<table class="board"><thead><tr><th scope="col" class="rank">Rank</th><th scope="col" class="who">User</th><th scope="col" class="count">Contributions</th></tr></thead>
<tbody>${list.users.map((user) => html`<tr><td class="rank"><span>${number(user.rank)}</span></td><td class="who"><a href="${userPath(user.login)}">${avatar(user.avatar_url, 38)}<span><b>${user.name ?? user.login}</b><small>@${user.login}</small></span></a></td><td class="count">${number(user.count)}</td></tr>`)}</tbody></table>
</div></section>`,
	};
}

export async function userPage(db: D1Database, login: string, segment: string): Promise<Page> {
	const user = await getUser(db, login);
	if (!user) return notFound(`${login} isn’t on the leaderboard`, "User not found", "If this is a GitHub user, you can add them.");
	const name = user.name ?? user.login;
	const year = user.periods.find(({ period }) => period === "1y")!;
	const total = user.periods.find(({ period }) => period === "total")!;
	const facts = [user.company, user.location, plural(user.followers, "follower")].filter(Boolean);
	const path = userPath(user.login);
	return {
		status: 200,
		title: `${user.name ? `${user.name} (@${user.login})` : `@${user.login}`} · GitHub contributions and rank`,
		description: `${name} made ${plural(year.count, "contribution")} on GitHub in the past year, rank ${number(year.rank)} of ${number(user.tracked)} on the leaderboard, and ${number(total.count)} in total. See every day, month and year.`,
		path,
		image: { url: user.avatar_url, card: "summary", alt: name },
		type: "profile",
		about: (origin) => ({
			"@context": "https://schema.org",
			"@type": "ProfilePage",
			url: origin + path,
			dateModified: new Date(user.refreshed_at).toISOString(),
			mainEntity: {
				"@type": "Person",
				name,
				alternateName: user.login,
				...(user.bio && { description: user.bio }),
				image: user.avatar_url,
				sameAs: [`https://github.com/${user.login}`],
			},
		}),
		data: { path: `/users/${segment}`, json: user },
		main: html`<p class="back"><a href="/">Leaderboard</a></p>
<div class="profile"><section class="panel person" aria-label="Profile">${avatar(user.avatar_url, 128)}
<div class="name"><h1>${name}</h1></div>
<p class="handle">@${user.login}</p>
${user.bio && html`<p class="bio">${user.bio}</p>`}
<p class="actions"><a class="btn primary" href="https://github.com/${user.login}" rel="noopener">View on GitHub</a></p>
<ul class="facts">${facts.map((fact) => html`<li>${fact}</li>`)}</ul></section>
<div class="work"><dl class="kpis">${user.periods.map(({ period, count, rank }) => html`<div class="kpi"><dt>${PERIOD_NAMES[period]}</dt><dd>${number(count)}</dd><dd class="note"><a href="${period === "7d" ? "/" : `/?period=${period}`}">Rank ${number(rank)} of ${number(user.tracked)}</a></dd></div>`)}</dl></div></div>`,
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
${page.path ? html`<link rel="canonical" href="${origin + page.path}">` : html`<meta name="robots" content="noindex">`}
${page.path && page.image && html`<meta property="og:site_name" content="${SITE}">
<meta property="og:type" content="${page.type}">
<meta property="og:title" content="${page.title}">
<meta property="og:description" content="${page.description}">
<meta property="og:url" content="${origin + page.path}">
<meta property="og:image" content="${image}">
<meta property="og:image:alt" content="${page.image.alt}">
${page.image === PREVIEW && html`<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">`}
<meta name="twitter:card" content="${page.image.card}">`}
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
	return filled;
}

/** Search engines take up to 50,000 addresses per file. */
const SITEMAP_USERS = 49_000;

export async function sitemap(db: D1Database, origin: string) {
	const [users, countries] = await db.batch([
		db.prepare("SELECT login, refreshed_at FROM users ORDER BY c_total DESC, login LIMIT ?").bind(SITEMAP_USERS),
		db.prepare("SELECT country, MAX(refreshed_at) AS refreshed_at FROM users GROUP BY country ORDER BY country"),
	]);
	const groups = countries!.results as { country: string | null; refreshed_at: number }[];
	const entries = [
		...(groups.length ? [{ path: "/", at: Math.max(...groups.map((group) => group.refreshed_at)) }] : []),
		...groups.filter((group) => group.country).map((group) => ({ path: `/?country=${group.country}`, at: group.refreshed_at })),
		...(users!.results as { login: string; refreshed_at: number }[]).map((user) => ({ path: userPath(user.login), at: user.refreshed_at })),
	];
	return String(await html`${raw('<?xml version="1.0" encoding="UTF-8"?>')}
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries.map(({ path, at }) => html`<url><loc>${origin + path}</loc><lastmod>${new Date(at).toISOString()}</lastmod></url>
`)}</urlset>
`);
}
