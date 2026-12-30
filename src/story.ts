import { html, raw } from "hono/html";
import { avatarUrl, countryName, number, plural, userPath } from "../public/shared.js";
import { listUsers } from "./users";

/**
 * The Web Story for Google: the week's top contributors, counted down. It is an AMP page, with AMP's own rules
 * (https://amp.dev/documentation/components/amp-story), so it shares nothing with the frame of the other pages.
 * There is one, whose numbers move on. Not one for each user or country: Google ranks down pages made in bulk.
 */
export const STORY = "/stories/top-contributors";
const TITLE = "This week’s top 5 GitHub contributors";
const DESCRIPTION = "A countdown of the five people with the most GitHub contributions in the past 7 days.";
const PUBLISHER = "TopContributor";
const TOP = 5;

/** Whether enough people were active in the past 7 days to count down. */
export const hasStory = (all: { c_7d: number }[]) => all.filter((user) => user.c_7d > 0).length >= TOP;

/** AMP runs from its own server and adds styles to the page, which the site's own policy forbids. Google shows stories inside its pages. */
const POLICY = [
	"default-src 'none'",
	"script-src https://cdn.ampproject.org blob:",
	"worker-src blob:",
	"style-src 'unsafe-inline' https://cdn.ampproject.org",
	"font-src 'self'",
	"img-src 'self' data: https://avatars.githubusercontent.com",
	"connect-src 'self' https://cdn.ampproject.org",
	"form-action 'none'",
	"base-uri 'none'",
	"frame-ancestors 'self' https://*.google.com https://*.ampproject.org https://*.cdn.ampproject.org",
].join("; ");

/** Word for word as AMP wants it. */
const BOILERPLATE = raw(
	`<style amp-boilerplate>body{-webkit-animation:-amp-start 8s steps(1,end) 0s 1 normal both;-moz-animation:-amp-start 8s steps(1,end) 0s 1 normal both;-ms-animation:-amp-start 8s steps(1,end) 0s 1 normal both;animation:-amp-start 8s steps(1,end) 0s 1 normal both}@-webkit-keyframes -amp-start{from{visibility:hidden}to{visibility:visible}}@-moz-keyframes -amp-start{from{visibility:hidden}to{visibility:visible}}@-ms-keyframes -amp-start{from{visibility:hidden}to{visibility:visible}}@-o-keyframes -amp-start{from{visibility:hidden}to{visibility:visible}}@keyframes -amp-start{from{visibility:hidden}to{visibility:visible}}</style><noscript><style amp-boilerplate>body{-webkit-animation:none;-moz-animation:none;-ms-animation:none;animation:none}</style></noscript>`,
);

const STYLE = raw(`<style amp-custom>
@font-face { font-family: Inter; src: url(/fonts/inter-latin-wght-normal.woff2) format("woff2"); font-weight: 100 900; font-display: swap; }
@font-face { font-family: Kantumruy; src: url(/fonts/kantumruy-pro-khmer-wght-normal.woff2) format("woff2"); font-weight: 100 700; font-display: swap; unicode-range: U+1780-17FF, U+19E0-19FF; }
@font-face { font-family: Instrument; src: url(/fonts/instrument-serif-latin-italic.woff2) format("woff2"); font-style: italic; font-display: swap; }
amp-story, amp-story-page { background: #121212; color: #fff; font-family: Inter, Kantumruy, system-ui, sans-serif; }
.text { align-content: center; justify-items: center; padding: 48px 28px 96px; text-align: center; }
h1, h2 { margin: 0; font-size: 36px; line-height: 1.12; font-weight: 500; letter-spacing: -0.02em; overflow-wrap: anywhere; }
em { font: italic 400 1.2em/1.1 Instrument, serif; letter-spacing: 0; color: #cfe6f5; }
.line { display: block; }
h2 { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; overflow: hidden; }
p { margin: 0; color: #c4c8ce; font-size: 18px; line-height: 1.45; }
.rank { color: #55cfff; font-size: 20px; font-weight: 500; }
.first .rank, .first .count { color: #ffd566; }
.face { position: relative; width: 176px; height: 176px; border-radius: 50%; overflow: hidden; box-shadow: 0 0 0 4px rgba(85, 207, 255, 0.5); }
.first .face { box-shadow: 0 0 0 5px #ffd566; }
.count { color: #fff; font-size: 52px; line-height: 1; font-weight: 500; letter-spacing: -0.02em; }
@media (max-height: 600px) {
.text { grid-gap: 8px; padding: 24px 28px 72px; }
h1, h2 { font-size: 24px; }
p { font-size: 15px; }
.rank { font-size: 16px; }
.face { width: 72px; height: 72px; }
.count { font-size: 32px; }
}
</style>`);

const layer = (content: unknown, name = "") => html`<amp-story-grid-layer template="fill"><amp-img src="/stories/background.png" width="960" height="1280" layout="responsive" alt=""></amp-img></amp-story-grid-layer>
<amp-story-grid-layer template="vertical" class="text ${name}">${content}</amp-story-grid-layer>`;

/** The story, or nothing if too few people were active. */
export async function story(db: D1Database, origin: string): Promise<Response | undefined> {
	const list = await listUsers(db, { period: "7d", search: "", page: 1, country: "" });
	const top = list.users.filter((user) => user.count > 0).slice(0, TOP);
	if (top.length < TOP) return;
	const countries = list.countries.filter((group) => group.count > 0).slice(0, 3);
	const url = origin + STORY;
	const poster = `${origin}/stories/poster.png`;
	const logo = `${origin}/icons/logo.png`;
	const about = {
		"@context": "https://schema.org",
		"@type": "Article",
		headline: TITLE,
		description: DESCRIPTION,
		image: [poster],
		mainEntityOfPage: url,
		inLanguage: "en",
		author: { "@type": "Organization", name: PUBLISHER, url: `${origin}/` },
		publisher: { "@type": "Organization", name: PUBLISHER, logo: { "@type": "ImageObject", url: logo, width: 192, height: 192 } },
	};
	const page = await html`<!doctype html>
<html amp lang="en">
<head>
<meta charset="utf-8">
<script async src="https://cdn.ampproject.org/v0.js"></script>
<script async custom-element="amp-story" src="https://cdn.ampproject.org/v0/amp-story-1.0.js"></script>
<title>${TITLE}</title>
<meta name="viewport" content="width=device-width">
<meta name="description" content="${DESCRIPTION}">
<meta name="robots" content="max-image-preview:large">
<link rel="canonical" href="${url}">
<link rel="icon" href="/icons/favicon.svg" type="image/svg+xml">
<meta property="og:type" content="article">
<meta property="og:site_name" content="${PUBLISHER}">
<meta property="og:title" content="${TITLE}">
<meta property="og:description" content="${DESCRIPTION}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${poster}">
<meta property="og:image:width" content="960">
<meta property="og:image:height" content="1280">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${raw(JSON.stringify(about).replace(/</g, "\\u003c"))}</script>
${BOILERPLATE}
${STYLE}
</head>
<body>
<amp-story standalone supports-landscape title="${TITLE}" publisher="${PUBLISHER}" publisher-logo-src="${logo}" poster-portrait-src="${poster}">
<amp-story-page id="cover">
${layer(html`<h1>Top GitHub contributors <em class="line">this week</em></h1><p>${plural(list.tracked, "user")} from ${plural(list.countries.length, "country", "countries")}. Here are the top ${TOP}.</p>`)}
</amp-story-page>
${top.toReversed().map((user, i) => html`<amp-story-page id="place-${TOP - i}">
${layer(html`<p class="rank">Number ${number(user.rank)}</p>
<div class="face"><amp-img src="${avatarUrl(user.avatar_url, 230)}" layout="fill" alt="${user.name ?? user.login}"></amp-img></div>
<h2>${user.name ?? user.login}</h2>
<p>@${user.login}${user.country && ` · ${countryName(user.country)}`}</p>
<p class="count" animate-in="fly-in-bottom" animate-in-duration="0.5s">${number(user.count)}</p>
<p>${user.count === 1 ? "contribution" : "contributions"} in the past 7 days</p>`, user.rank === 1 ? "first" : "")}
<amp-story-page-outlink layout="nodisplay"><a href="${origin + userPath(user.login)}">See the profile</a></amp-story-page-outlink>
</amp-story-page>
`)}${countries.length > 1 && html`<amp-story-page id="countries">
${layer(html`<h2>The busiest <em>countries</em></h2>${countries.map((group, i) => html`<p><b>${i + 1}. ${countryName(group.country)}</b><br>${plural(group.count, "contribution")}</p>`)}`)}
</amp-story-page>
`}<amp-story-page id="end">
${layer(html`<h2>Where do <em>you</em> stand?</h2><p>Add your GitHub username and see your rank. The board is open to everyone.</p>`)}
<amp-story-page-outlink layout="nodisplay"><a href="${origin}/">Open the leaderboard</a></amp-story-page-outlink>
</amp-story-page>
</amp-story>
</body>
</html>`;
	return new Response(String(page), {
		headers: {
			"Content-Type": "text/html; charset=utf-8",
			"Content-Language": "en",
			"Cache-Control": "public, max-age=0, must-revalidate",
			"Content-Security-Policy": POLICY,
			"X-Content-Type-Options": "nosniff",
			"Referrer-Policy": "strict-origin-when-cross-origin",
		},
	});
}
