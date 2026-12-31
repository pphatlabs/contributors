import { html, raw } from "hono/html";
import { avatarUrl, countryName, currentStreak, day, longestStreak, monthsOf, number, PERIODS, plural, userPath } from "../public/shared.js";
import { everyone } from "./board";
import { listUsers, profilesOf, type Profile } from "./users";

/**
 * The Web Story for Google: the week's top contributors, counted down. It is an AMP page, with AMP's own rules
 * (https://amp.dev/documentation/components/amp-story), so it shares nothing with the frame of the other pages.
 * There is one, whose numbers move on. Not one for each user or country: Google ranks down pages made in bulk.
 */
export const STORY = "/stories/top-contributors";
/** Its number is also in the poster, which scripts/story.html draws. */
const TOP = 10;
const TITLE = `This week’s top ${TOP} GitHub contributors`;
const DESCRIPTION = `A countdown of the ${TOP} people with the most GitHub contributions in the past 7 days.`;
const PUBLISHER = "TopContributor";
/** How long a page stays before the next one. The numbers take 2 seconds to count up. The last page has no time, so it stays. */
const STAY = raw('auto-advance-after="7s"');

/** Whether enough people were active in the past 7 days to count down. */
export const hasStory = (all: { c_7d: number }[]) => all.filter((user) => user.c_7d > 0).length >= TOP;

/** AMP runs from its own server and adds styles to the page, which the site's own policy forbids. Google shows stories inside its pages. */
const POLICY = [
	"default-src 'none'",
	"script-src https://cdn.ampproject.org blob:",
	"worker-src blob:",
	"style-src 'unsafe-inline' https://cdn.ampproject.org https://fonts.googleapis.com",
	"font-src 'self' https://cdn.ampproject.org https://fonts.gstatic.com",
	"img-src 'self' data: https://avatars.githubusercontent.com https://cdn.ampproject.org",
	"connect-src 'self' https://cdn.ampproject.org",
	"form-action 'none'",
	"base-uri 'none'",
	"frame-ancestors 'self' https://google.com https://*.google.com https://*.ampproject.org https://*.cdn.ampproject.org",
].join("; ");

/** Word for word as AMP wants it. */
const BOILERPLATE = raw(
	`<style amp-boilerplate>body{-webkit-animation:-amp-start 8s steps(1,end) 0s 1 normal both;-moz-animation:-amp-start 8s steps(1,end) 0s 1 normal both;-ms-animation:-amp-start 8s steps(1,end) 0s 1 normal both;animation:-amp-start 8s steps(1,end) 0s 1 normal both}@-webkit-keyframes -amp-start{from{visibility:hidden}to{visibility:visible}}@-moz-keyframes -amp-start{from{visibility:hidden}to{visibility:visible}}@-ms-keyframes -amp-start{from{visibility:hidden}to{visibility:visible}}@-o-keyframes -amp-start{from{visibility:hidden}to{visibility:visible}}@keyframes -amp-start{from{visibility:hidden}to{visibility:visible}}</style><noscript><style amp-boilerplate>body{-webkit-animation:none;-moz-animation:none;-ms-animation:none;animation:none}</style></noscript>`,
);

const strip = (name: string, before: number[]) => `.${name} { --steps: ${before.length}; }\n.${name} i::before { content: "${before.join("\\a ")}"; }\n`;

const STYLE = raw(`<style amp-custom>
@font-face { font-family: Inter; src: url(/fonts/inter-latin-wght-normal.woff2) format("woff2"); font-weight: 100 900; font-display: swap; }
@font-face { font-family: Kantumruy; src: url(/fonts/kantumruy-pro-khmer-wght-normal.woff2) format("woff2"); font-weight: 100 700; font-display: swap; unicode-range: U+1780-17FF, U+19E0-19FF; }
@font-face { font-family: Instrument; src: url(/fonts/instrument-serif-latin-italic.woff2) format("woff2"); font-style: italic; font-display: swap; }
amp-story, amp-story-page { background: #14121f; color: #fff; font-family: Inter, Kantumruy, system-ui, sans-serif; }
h1, h2, p { margin: 0; }
h1, h2 { font-size: 34px; line-height: 1.12; font-weight: 600; letter-spacing: -0.03em; overflow-wrap: anywhere; }
h1 { font-size: 44px; line-height: 1.05; }
h1, .bare { text-shadow: 0 2px 20px rgba(0, 0, 0, 0.45); }
em { display: block; font: italic 400 1.14em/1 Instrument, serif; letter-spacing: 0; }
p { color: #f0eef6; font-size: 16px; line-height: 1.4; }
/* A person's own photo, out of focus. The blur is on the inside and the movement on the outside, so that a phone blurs it only once. */
.back { width: 100%; height: 100%; overflow: hidden; }
.drift { position: absolute; top: 0; right: 0; bottom: 0; left: 0; animation: drift 9s ease-in-out infinite alternate; }
.blur { position: absolute; top: 0; right: 0; bottom: 0; left: 0; filter: blur(38px) saturate(1.7); }
.shade { position: absolute; top: 0; right: 0; bottom: 0; left: 0; background: linear-gradient(rgba(10, 8, 20, 0.25), rgba(10, 8, 20, 0.6)); }
@keyframes drift { from { transform: scale(1.5); } to { transform: scale(1.8) rotate(8deg); } }
@media (prefers-reduced-motion: reduce) { .drift { animation: none; transform: scale(1.5); } }
.stage { grid-template-rows: 100%; align-content: stretch; padding: 0; }
.page { display: flex; flex-direction: column; align-items: center; justify-content: center; box-sizing: border-box; width: 100%; height: 100%; padding: 48px 20px 92px; }
.glass { box-sizing: border-box; border: 1px solid rgba(255, 255, 255, 0.32); border-radius: 34px; background: rgba(20, 18, 32, 0.5); box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.45), 0 24px 60px rgba(0, 0, 0, 0.3); }
/* The photo stands behind the card, which covers its lower edge. */
.photo { flex: none; box-sizing: border-box; width: 280px; height: 250px; padding: 8px 8px 0; border-radius: 48px 48px 0 0; overflow: hidden; }
.photo div { position: relative; width: 264px; height: 264px; border-radius: 40px 40px 0 0; overflow: hidden; }
.first .photo { background: conic-gradient(from 210deg, #ffd566, #ff8fd0, #8ab4ff, #7ff5e0, #fff3b0, #ffd566); }
.card { display: flex; flex-direction: column; width: 100%; max-width: 400px; height: 372px; padding: 24px; }
.card h2 { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; flex: none; margin: 8px 0; padding-bottom: 2px; overflow: hidden; }
.rank { color: #fff; font-size: 17px; font-weight: 600; }
.first .rank { color: #ffe08a; }
.count { margin-top: auto; color: #fff; font-size: 84px; line-height: 1.05; font-weight: 600; letter-spacing: -0.055em; }
.count.long { font-size: 72px; }
/* Each digit ends a strip of the digits before it, and the strip rolls up when the page opens. The first digit climbs from 0 to itself. The others go round once more. */
.roll { font-variant-numeric: tabular-nums; white-space: nowrap; }
.digit { display: inline-block; height: 1.1em; line-height: 1.1; clip-path: inset(0 -0.1em); }
.digit i { position: relative; display: block; font-style: normal; }
.digit i::before { position: absolute; right: 0; bottom: 100%; left: 0; white-space: pre; }
${Array.from({ length: 10 }, (_, d) => strip(`d${d}`, [...Array(10).keys(), ...Array(d).keys()]) + strip(`first${d}`, [...Array(d).keys()])).join("")}
amp-story-page[active] .digit i { animation: roll 1.4s cubic-bezier(0.16, 1, 0.3, 1) both; }
amp-story-page[active] .digit:nth-last-child(1) i { animation-duration: 2s; }
amp-story-page[active] .digit:nth-last-child(2) i { animation-duration: 1.7s; }
@keyframes roll { from { transform: translateY(calc(var(--steps) * 1.1em)); } to { transform: none; } }
@media (prefers-reduced-motion: reduce) { amp-story-page[active] .digit i { animation: none; } }
.deck { position: relative; flex: none; width: 310px; height: 384px; }
.deck i { position: absolute; box-sizing: border-box; height: 14px; border: 1px solid rgba(255, 255, 255, 0.35); border-bottom: 0; border-radius: 14px 14px 0 0; background: rgba(255, 255, 255, 0.14); }
.deck i:nth-child(1) { top: 0; right: 48px; left: 48px; }
.deck i:nth-child(2) { top: 13px; right: 36px; left: 36px; }
.deck i:nth-child(3) { top: 26px; right: 24px; left: 24px; }
.deck i:nth-child(4) { top: 39px; right: 12px; left: 12px; }
.deck b { position: absolute; top: 52px; right: 0; bottom: 0; left: 0; display: flex; align-items: center; justify-content: center; font-size: 220px; line-height: 1; font-weight: 700; letter-spacing: -0.05em; }
.title { width: 310px; margin-top: 40px; }
.title p { margin-top: 14px; }
.list { align-items: stretch; width: 100%; max-width: 440px; margin: 0 auto; }
.land { position: relative; margin-top: 18px; padding: 18px 24px; border-radius: 30px; overflow: hidden; }
.bar { position: absolute; top: 0; bottom: 0; left: 0; background: linear-gradient(90deg, rgba(255, 255, 255, 0.06), rgba(255, 255, 255, 0.26)); }
.land p { position: relative; font-size: 19px; font-weight: 600; }
.land .big { margin-top: 4px; color: #fff; font-size: 48px; line-height: 1.1; letter-spacing: -0.045em; }
/* AMP writes the words of the panel's button in black, 32px from the bottom. This makes them a button. */
.pill { position: absolute; bottom: 15px; left: 50%; width: 152px; height: 34px; margin-left: -76px; border-radius: 17px; background: #fff; }
/* The panel that a swipe up opens. */
/* AMP's own boxes, whose corners are much sharper than the cards inside. It insists on its border-radius, so these cut the corners instead. On desktops the outer box scrolls and can be taller than the panel, so the one inside is cut too. On a phone the panel comes up from the edge, so only its top is round. */
amp-story-page amp-story-page-attachment > div > div > div { clip-path: inset(0 0 -40px round 32px 32px 0 0); }
amp-story-page amp-story-page-attachment > div { scrollbar-width: thin; scrollbar-color: rgba(255, 255, 255, 0.4) transparent; }
.profile { position: relative; min-height: 100%; overflow: hidden; color: #fff; font-family: Inter, Kantumruy, system-ui, sans-serif; }
.profile .blur { transform: scale(1.5); }
.profile .shade { background: linear-gradient(#202125, rgba(24, 22, 34, 0.55) 45%, rgba(24, 22, 34, 0.7)); }
.cards { position: relative; display: grid; grid-gap: 14px; max-width: 800px; margin: 0 auto; padding: 20px 20px 40px; }
.cards > * { min-width: 0; }
.cards .glass { padding: 18px 20px; border-radius: 24px; box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.3); }
.cards h2 { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; font-size: 26px; overflow: hidden; }
.cards h3 { margin: 0 0 8px; font-size: 16px; line-height: 1.4; font-weight: 600; }
.who { display: flex; align-items: center; }
.who div { flex: 1; min-width: 0; margin-left: 16px; }
.who amp-img { flex: none; border-radius: 22px; }
.bio { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; margin-top: 16px; overflow: hidden; overflow-wrap: anywhere; }
.facts { margin: 14px 0 0; padding: 0; list-style: none; color: #dedbe8; font-size: 15px; line-height: 1.65; }
.facts li { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.cards table { width: 100%; border-collapse: collapse; font-size: 16px; line-height: 24px; font-variant-numeric: tabular-nums; }
.cards th, .cards td { padding: 7px 0; border-top: 1px solid rgba(255, 255, 255, 0.16); font-weight: 400; text-align: right; }
.cards th:first-child { text-align: left; }
.cards thead th { padding-top: 0; border: 0; color: #dedbe8; font-size: 14px; }
.cards td:last-child, .cards .week th, .cards .week td { font-weight: 600; }
.cards .week th, .cards .week td { color: #ffe08a; }
.about { display: flex; flex-direction: column; }
.stats { display: flex; margin-top: auto; padding-top: 16px; }
.stats p { flex: 1; min-width: 0; padding: 8px 16px; border-radius: 18px; background: rgba(255, 255, 255, 0.12); color: #dedbe8; font-size: 13px; }
.stats p + p { margin-left: 10px; }
.stats b { display: block; color: #fff; font-size: 18px; line-height: 1.3; font-weight: 600; }
.ranks { display: flex; flex-direction: column; }
.ranks table { flex: 1; }
.top { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; }
.top h3 { margin: 0 16px 0 0; }
.top p { color: #dedbe8; font-size: 14px; }
/* The number stands on the busiest month's bar, and the names hang below the bars. */
.months { display: flex; align-items: flex-end; justify-content: space-between; height: 80px; margin: 30px 0 22px; }
.months div { position: relative; flex: 1; max-width: 32px; min-height: 3px; margin-right: 5px; border-radius: 4px 4px 0 0; background: rgba(255, 255, 255, 0.38); }
.months div:last-child { margin-right: 0; }
.months .most { background: #fff; }
.months b, .months span { position: absolute; left: 50%; width: 80px; margin-left: -40px; font-size: 13px; line-height: 18px; text-align: center; }
.months b { bottom: 100%; margin-bottom: 3px; font-weight: 600; }
.months span { top: 100%; margin-top: 6px; color: #dedbe8; }
.full { display: block; align-self: end; padding: 13px 20px; border-radius: 25px; background: #fff; color: #14121f; font-size: 16px; line-height: 24px; font-weight: 600; text-align: center; text-decoration: none; }
/* Too narrow for every name. */
@media (max-width: 699px) { .months div:nth-child(even) span { display: none; } }
@media (min-width: 700px) {
.cards { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); grid-template-rows: 1fr auto auto; grid-gap: 16px 24px; padding: 20px 24px 24px; }
.ranks { grid-column: 2; grid-row: 1 / 3; }
.chart { grid-column: 1 / 3; grid-row: 3; }
.full { grid-column: 1; grid-row: 2; }
amp-story-page amp-story-page-attachment > div > div > div { clip-path: none; }
}
@media (min-width: 700px) and (min-height: 600px) {
.cards th, .cards td { padding: 11px 0; }
amp-story-page amp-story-page-attachment > div, amp-story-page amp-story-page-attachment > div > div { clip-path: inset(0 round 40px); }
}
.ask { max-width: 400px; padding: 36px 28px; }
.ask h2 { font-size: 48px; line-height: 1.05; }
.ask p { margin-top: 18px; font-size: 18px; }
@media (max-height: 740px) {
.page { padding: 32px 20px 84px; }
.photo { width: 220px; height: 196px; }
.photo div { width: 204px; height: 204px; }
.card { height: 330px; padding: 20px 24px; }
.count { font-size: 68px; }
.count.long { font-size: 60px; }
.deck { width: 260px; height: 300px; }
.deck b { font-size: 180px; }
.title { margin-top: 28px; }
.land { margin-top: 14px; padding: 12px 24px; }
}
/* Wide: side by side. */
@media (min-aspect-ratio: 1/1) {
.page { flex-direction: row; }
.photo { width: 372px; height: 372px; padding: 8px; border-radius: 48px; }
.photo div { width: 356px; height: 356px; border-radius: 40px; }
.card { width: 400px; margin-left: 24px; }
.title { width: 400px; margin: 0 0 0 56px; }
.list { flex-direction: column; }
}
@media (min-aspect-ratio: 1/1) and (max-height: 600px) {
.page { padding: 28px 72px 72px; }
h1, h2, .ask h2 { font-size: 26px; }
p, .ask p, .land p { font-size: 14px; }
.photo { width: 236px; height: 236px; padding: 6px; border-radius: 36px; }
.photo div { width: 224px; height: 224px; border-radius: 30px; }
.card { width: 320px; height: 236px; margin-left: 16px; padding: 16px 20px; border-radius: 28px; }
.card h2 { margin: 4px 0; }
.count, .count.long { font-size: 52px; }
.deck { width: 200px; height: 236px; }
.deck b { font-size: 136px; }
.title { width: 300px; margin-left: 36px; }
.land { margin-top: 8px; padding: 6px 20px; border-radius: 18px; }
.land .big { margin-top: 0; font-size: 26px; }
.ask { padding: 24px; }
}
</style>`);

/** A number whose digits roll up from 0. The digits themselves are the real number. */
const rolling = (count: number, name: string) => html`<p class="${name} roll ${count > 99_999 ? "long" : ""}" role="img" aria-label="${number(count)}">${[...number(count)].map((char, i) =>
	/\d/.test(char) ? html`<span class="digit ${i ? "d" : "first"}${char}"><i>${char}</i></span>` : html`<span>${char}</span>`,
)}</p>`;

/** A page of the story. The background is the site's own picture, or a person's photo. */
const layers = (content: unknown, avatar?: string, label = TITLE) => html`<amp-story-grid-layer template="fill"><div class="back" aria-hidden="true">${
	avatar
		? html`<div class="drift"><div class="blur"><amp-img src="${avatarUrl(avatar, 32)}" layout="fill" object-fit="cover" alt="${label}"></amp-img></div></div><div class="shade"></div>`
		: html`<amp-img src="/stories/background.png" layout="fill" object-fit="cover" alt="${label}"></amp-img>`
}</div></amp-story-grid-layer>
<amp-story-grid-layer template="vertical" class="stage">${content}</amp-story-grid-layer>`;

/** The profile that slides over the page on a swipe up. */
function panel(user: { rank: number; login: string; name: string | null; avatar_url: string; country: string | null }, profile: Profile, link: string) {
	const name = user.name ?? user.login;
	const { counts } = profile.days;
	const months = monthsOf(profile.days);
	const most = Math.max(1, ...months.map((month) => month.count));
	const busiest = months.findIndex((month) => month.count === most);
	const place = profile.location || (user.country && countryName(user.country));
	const facts = [place, profile.company, `On GitHub since ${day(profile.joined_at, { month: "long", year: "numeric" })}`];
	return html`<amp-story-page-attachment layout="nodisplay" theme="dark" cta-text="See the profile" title="Number ${number(user.rank)} this week"><div class="profile">
<div class="blur" aria-hidden="true"><amp-img src="${avatarUrl(user.avatar_url, 32)}" layout="fill" object-fit="cover" alt="${name}"></amp-img></div><div class="shade"></div>
<div class="cards">
<div class="about"><div class="who"><amp-img src="${avatarUrl(user.avatar_url, 80)}" width="80" height="80" layout="fixed" alt="${name}"></amp-img><div><h2>${name}</h2><p>@${user.login}</p></div></div>
${profile.bio?.trim() && html`<p class="bio">${profile.bio.trim()}</p>`}
<ul class="facts">${facts.filter(Boolean).map((fact) => html`<li>${fact}</li>`)}</ul>
<div class="stats"><p><b>${number(profile.followers)}</b> ${profile.followers === 1 ? "follower" : "followers"}</p><p><b>${number(profile.repos)}</b> ${profile.repos === 1 ? "public repository" : "public repositories"}</p></div></div>
<div class="ranks glass"><h3>Contributions and rank</h3>
<table><thead><tr><th>Period</th><th>Contributions</th><th>Rank</th></tr></thead><tbody>${profile.periods.map(({ period, count, rank }) => html`<tr class="${period === "7d" ? "week" : ""}"><th>${PERIODS[period]}</th><td>${number(count)}</td><td>${number(rank)}</td></tr>`)}</tbody></table></div>
${months.length > 1 && html`<div class="chart glass"><div class="top"><h3>Contributions by month</h3><p>Current streak ${plural(currentStreak(counts), "day")} · longest ${plural(longestStreak(counts), "day")}</p></div>
<div class="months" role="img" aria-label="${months.map((month) => `${month.name}: ${number(month.count)}`).join(", ")}">${months.map((month, i) => html`<div class="${i === busiest ? "most" : ""}" style="height: ${Math.round((100 * month.count) / most)}%">${i === busiest && html`<b>${number(month.count)}</b>`}<span>${month.label}</span></div>`)}</div></div>`}
<a class="full" href="${link}">Open the full profile</a>
</div></div></amp-story-page-attachment>`;
}

/** The story, or nothing if too few people were active. */
export async function story(db: D1Database, origin: string): Promise<Response | undefined> {
	const list = await listUsers(db, { period: "7d", search: "", page: 1, country: "" });
	const top = list.users.filter((user) => user.count > 0).slice(0, TOP);
	if (top.length < TOP) return;
	// Without the profiles, a swipe up leads to the user's page instead.
	const profiles = await profilesOf(db, top.map((user) => user.login)).catch((error) => {
		console.error(JSON.stringify({ message: "story profiles not read", error: String(error) }));
		return new Map<string, Profile>();
	});
	const all = await everyone(db);
	const topLogins = new Set(top.map((user) => user.login));
	const modified = all.reduce((latest, user) => (topLogins.has(user.login) ? Math.max(latest, user.refreshed_at) : latest), 0) || Date.now();
	const modifiedDate = new Date(modified);
	// Monday 00:00 UTC of the week of the latest refresh, so datePublished is always recent and never after dateModified.
	const published = Date.UTC(modifiedDate.getUTCFullYear(), modifiedDate.getUTCMonth(), modifiedDate.getUTCDate() - ((modifiedDate.getUTCDay() + 6) % 7));
	const datePublished = new Date(published).toISOString();
	const dateModified = modifiedDate.toISOString();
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
		datePublished,
		dateModified,
		url,
		mainEntityOfPage: url,
		inLanguage: "en",
		author: { "@type": "Organization", name: PUBLISHER, url: `${origin}/` },
		publisher: { "@type": "Organization", name: PUBLISHER, url: `${origin}/`, logo: { "@type": "ImageObject", url: logo, width: 192, height: 192 } },
	};
	const page = await html`<!doctype html>
<html amp lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<link rel="preconnect" href="https://cdn.ampproject.org">
<link rel="preload" as="script" href="https://cdn.ampproject.org/v0.js">
<link rel="preload" as="script" href="https://cdn.ampproject.org/v0/amp-story-1.0.js">
<link rel="preload" href="/fonts/inter-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/fonts/instrument-serif-latin-italic.woff2" as="font" type="font/woff2" crossorigin>
<script async src="https://cdn.ampproject.org/v0.js"></script>
<script async custom-element="amp-story" src="https://cdn.ampproject.org/v0/amp-story-1.0.js"></script>
<title>${TITLE}</title>
<meta name="description" content="${DESCRIPTION}">
<meta name="robots" content="max-image-preview:large">
<link rel="canonical" href="${url}">
<link rel="icon" href="/icons/favicon.png" type="image/png" sizes="96x96">
<link rel="icon" href="/icons/favicon.svg" type="image/svg+xml" sizes="any">
<link rel="apple-touch-icon" href="/icons/logo.png">
<meta property="og:type" content="article">
<meta property="og:locale" content="en_US">
<meta property="og:site_name" content="${PUBLISHER}">
<meta property="og:title" content="${TITLE}">
<meta property="og:description" content="${DESCRIPTION}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${poster}">
<meta property="og:image:type" content="image/png">
<meta property="og:image:width" content="960">
<meta property="og:image:height" content="1280">
<meta property="og:image:alt" content="${TITLE}">
<meta property="article:published_time" content="${datePublished}">
<meta property="article:modified_time" content="${dateModified}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${TITLE}">
<meta name="twitter:description" content="${DESCRIPTION}">
<meta name="twitter:image" content="${poster}">
<meta name="twitter:image:alt" content="${TITLE}">
<script type="application/ld+json">${raw(JSON.stringify(about).replace(/</g, "\\u003c"))}</script>
${BOILERPLATE}
${STYLE}
</head>
<body>
<amp-story standalone supports-landscape title="${TITLE}" publisher="${PUBLISHER}" publisher-logo-src="${logo}" poster-portrait-src="${poster}">
<amp-story-page id="cover" ${STAY}>
${layers(html`<div class="page"><div class="deck" aria-hidden="true"><i></i><i></i><i></i><i></i><b class="glass">${TOP}</b></div>
<div class="title"><h1>Top GitHub contributors <em>this week</em></h1><p>${plural(list.tracked, "user")} from ${plural(list.countries.length, "country", "countries")}. Here are the top ${TOP}.</p></div></div>`)}
</amp-story-page>
${top.toReversed().map((user, i) => ({ user, i, profile: profiles.get(user.login), link: origin + userPath(user.login) })).map(({ user, i, profile, link }) => html`<amp-story-page id="place-${TOP - i}" ${STAY}>
${layers(html`<div class="page ${user.rank === 1 ? "first" : ""}"><div class="photo"><div><amp-img src="${avatarUrl(user.avatar_url, 230)}" layout="fill" object-fit="cover" alt="${user.name ?? user.login}"></amp-img></div></div>
<div class="card glass"><p class="rank">Number ${number(user.rank)}</p>
<h2>${user.name ?? user.login}</h2>
<p>@${user.login}${user.country && ` · ${countryName(user.country)}`}</p>
${rolling(user.count, "count")}
<p>${user.count === 1 ? "contribution" : "contributions"} in the past 7 days</p></div></div>${profile && html`<div class="pill"></div>`}`, user.avatar_url, user.name ?? user.login)}
${profile ? panel(user, profile, link) : html`<amp-story-page-outlink layout="nodisplay"><a href="${link}">See the profile</a></amp-story-page-outlink>`}
</amp-story-page>
`)}${countries.length > 1 && html`<amp-story-page id="countries" ${STAY}>
${layers(html`<div class="page list"><h2 class="bare">The busiest <em>countries</em></h2>${countries.map((group) => html`<div class="land glass"><div class="bar" style="width: ${Math.round((100 * group.count) / countries[0]!.count)}%"></div><p>${countryName(group.country)}</p>${rolling(group.count, "big")}</div>`)}</div>`)}
</amp-story-page>
`}<amp-story-page id="end">
${layers(html`<div class="page"><div class="ask glass"><h2>Where do <em>you stand?</em></h2><p>Add your GitHub username and see your rank. The board is open to everyone.</p></div></div>`)}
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
			"Last-Modified": modifiedDate.toUTCString(),
			"Content-Security-Policy": POLICY,
			"X-Content-Type-Options": "nosniff",
			"Referrer-Policy": "strict-origin-when-cross-origin",
		},
	});
}
