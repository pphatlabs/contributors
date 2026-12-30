import { html, raw } from "hono/html";
import { avatarUrl, day, flagOf, levelsOf, medalOf, number, PERIODS, plural, ROLES, userPath, userView } from "../public/shared.js";
import type { Days, UserDetail } from "./api";
import { everyone } from "./board";
import { findUser, getUser } from "./users";

/**
 * The picture that link previews show for each person. Cloudflare's hosted browser draws it, as that takes more
 * computing than the free plan gives a request, and it is then kept in KV under the account number.
 */
export const cardPath = (login: string) => `${userPath(login)}/preview.jpg`;

/** Raise it when the design changes, to have every picture drawn again. */
const DESIGN = 1;
/** The numbers change all day, but the free plan has 10 minutes of the browser a day, and a picture takes some seconds. */
const FRESH = 23 * 3_600_000;
/** In seconds. Clears up after people who are gone, whatever went wrong when they left. */
const KEEP = 7 * 86_400;

export const WIDTH = 1200;
export const HEIGHT = 630;

/** As in public/dom.js, which only runs in a browser. */
const ICONS = {
	pin: "M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11M12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5",
	people: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8",
	joined: "M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2",
	flame: "M12 3q1 4 4 6.5t3 5.5a1 1 0 0 1-14 0 5 5 0 0 1 1-3 1 1 0 0 0 5 0c0-2-1.5-3-1.5-5q0-2 2.5-4",
};
const icon = (name: keyof typeof ICONS) => html`<svg viewBox="0 0 24 24"><path d="${ICONS[name]}"/></svg>`;

/** The profile page as public/style.css has it, larger, as chat apps show the picture small. */
const STYLE = `
* { margin: 0; padding: 0; box-sizing: border-box; }
body { display: grid; grid-template-columns: 346px 1fr; gap: 22px; width: ${WIDTH}px; height: ${HEIGHT}px; padding: 28px; overflow: hidden; background: #121212; color: #fff; font: 400 20px/1.4 Inter, Kantumruy, Flags, sans-serif; }
.panel { border-radius: 28px; background: radial-gradient(110% 80% at 0% 0%, rgb(24 66 110 / 0.42), transparent 62%), radial-gradient(90% 90% at 100% 0%, rgb(38 92 92 / 0.4), transparent 60%), #181818; box-shadow: inset 0 0 0 1px rgb(255 255 255 / 0.09); }
svg { flex: none; width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
.person { display: flex; flex-direction: column; min-width: 0; min-height: 0; padding: 28px; }
.photo { flex: none; width: 136px; height: 136px; border-radius: 50%; background: #131313; box-shadow: 0 0 0 1px rgb(255 255 255 / 0.1); }
h1 { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; flex: none; margin-top: 18px; overflow: hidden; font-size: 34px; line-height: 40px; font-weight: 500; letter-spacing: -0.025em; overflow-wrap: anywhere; }
h1.long { font-size: 27px; line-height: 33px; }
.handle { display: flex; flex: none; align-items: center; gap: 8px; margin-top: 2px; color: #a5a5a5; }
.handle span:first-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.handle img { flex: none; width: 24px; }
.bio { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; flex: none; margin-top: 14px; overflow: hidden; color: #ededed; font-size: 19px; line-height: 26px; overflow-wrap: anywhere; }
.role { flex: none; padding: 0 9px; border: 1.5px solid; border-radius: 999px; font-size: 13px; line-height: 22px; font-weight: 600; letter-spacing: 0.05em; text-transform: uppercase; }
.creator { border-color: #8957e5; color: #ab7df8; } .contributor { border-color: #238636; color: #3fb950; }
ul { display: grid; align-content: start; gap: 8px; margin-top: 18px; padding-top: 18px; border-top: 1px solid rgb(255 255 255 / 0.1); color: #b4b4b4; font-size: 18px; line-height: 24px; list-style: none; }
li { display: flex; align-items: center; gap: 11px; min-width: 0; } li span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
li.top { color: #fff; }
.brand { display: flex; align-items: center; gap: 10px; margin-top: auto; font-size: 19px; font-weight: 500; }
.brand img { width: 30px; border-radius: 8px; }
.work { display: grid; grid-template-rows: auto 1fr; gap: 22px; min-width: 0; }
dl { display: grid; grid-template-columns: repeat(3, 1fr); gap: 1px; border: 1px solid rgb(255 255 255 / 0.1); border-radius: 28px; background: rgb(255 255 255 / 0.09); overflow: hidden; }
dl div { padding: 17px 22px 18px; background: #1b1c1d; }
dt { color: #a0a0a0; font-size: 17px; line-height: 22px; font-weight: 500; }
dd { display: flex; align-items: center; gap: 8px; font-size: 37px; line-height: 46px; font-weight: 500; letter-spacing: -0.025em; font-variant-numeric: tabular-nums; white-space: nowrap; }
dd svg { width: 27px; height: 27px; }
dd.note { display: inline-block; margin: 4px 0 0 -8px; padding: 3px 11px; border-radius: 999px; background: rgb(255 255 255 / 0.07); color: #ededed; font-size: 17px; line-height: 24px; font-weight: 400; letter-spacing: 0; }
.gold { --metal: #ffd566; } .silver { --metal: #cfd8e6; } .bronze { --metal: #f0a873; }
dd.note:is(.gold, .silver, .bronze) { background: color-mix(in srgb, var(--metal) 16%, transparent); color: var(--metal); }
dl .streak { background: linear-gradient(135deg, #17262d, #1a1f24); }
.streak dd { color: #55cfff; } .last dd.note { margin-left: 0; padding-inline: 0; background: none; color: #a0a0a0; } 
.year { display: flex; flex-direction: column; justify-content: center; padding: 0 24px; }
h2 { margin-bottom: 14px; font-size: 22px; line-height: 28px; font-weight: 600; letter-spacing: -0.01em; }
.months, .days { display: grid; grid-template-columns: repeat(var(--weeks), 1fr); gap: 3px; }
.months { margin-bottom: 7px; color: #a0a0a0; font-size: 15px; line-height: 18px; } .months span { white-space: nowrap; }
.days { grid-auto-flow: column; grid-template-rows: repeat(7, auto); }
.foot { display: flex; align-items: center; justify-content: space-between; margin-top: 16px; padding-top: 14px; border-top: 1px solid rgb(255 255 255 / 0.1); color: #b4b4b4; font-size: 17px; line-height: 22px; }
.key { display: flex; align-items: center; gap: 5px; } .key i { width: 14px; } .key i:first-of-type { margin-left: 4px; } .key i:last-of-type { margin-right: 4px; }
i { aspect-ratio: 1; border-radius: 3px; }
.l0 { background: rgb(255 255 255 / 0.06); } .l1 { background: rgb(14 92 196 / 0.42); } .l2 { background: rgb(29 146 240 / 0.62); } .l3 { background: rgb(85 207 255 / 0.82); } .l4 { background: #a6ecff; box-shadow: 0 0 9px rgb(85 207 255 / 0.4); }
`;

/** What the picture says, for who can't see it. */
export function cardAlt(user: UserDetail) {
	const { name, streak } = userView(user);
	const year = user.periods.find(({ period }) => period === "1y")!;
	return `${name} (@${user.login}) on TopContributor: rank ${number(year.rank)} of ${number(user.tracked)}, ${plural(year.count, "contribution")} in the past year${streak ? ` and a streak of ${plural(streak, "day")}` : ""}.`;
}

/** As on the page: a column per week, starting on Sunday. */
function calendar({ start, counts }: Days) {
	const first = Date.parse(start);
	const offset = new Date(first).getUTCDay();
	const weeks = Math.ceil((offset + counts.length) / 7);
	const months = counts.flatMap((_, i) => {
		const date = first + i * 86_400_000;
		const column = Math.ceil((i + offset) / 7) + 1;
		return new Date(date).getUTCDate() === 1 && column < weeks - 1 ? [`<span style="grid-area:1/${column}">${day(date, { month: "short" })}</span>`] : [];
	});
	const cells = levelsOf(counts).map((level, i) => `<i class="l${level}"${i ? "" : ` style="grid-row-start:${offset + 1}"`}></i>`);
	return raw(`<div style="--weeks:${weeks}"><div class="months">${months.join("")}</div><div class="days">${cells.join("")}</div></div>`);
}

/** The page that the picture is taken of. `origin` has the fonts and icons. */
export async function cardHtml(user: UserDetail, origin: string): Promise<string> {
	const { name, place, streak, countryRank, followers, joined, activity } = userView(user);
	const year = user.periods.find(({ period }) => period === "1y")!;
	const font = (family: string, file: string, range = "") => `@font-face { font-family: ${family}; src: url(${origin}/fonts/${file}.woff2); font-weight: 100 900;${range && ` unicode-range: ${range};`} }`;
	return String(await html`<!doctype html><html lang="en"><meta charset="utf-8"><style>${raw(
		font("Inter", "inter-latin-wght-normal") + font("Kantumruy", "kantumruy-pro-khmer-wght-normal", "U+1780-17FF, U+19E0-19FF, U+200C-200D") + font("Flags", "twemoji-country-flags", "U+1F1E6-1F1FF") + STYLE,
	)}</style>
<div class="panel person"><img class="photo" src="${avatarUrl(user.avatar_url, 136)}" alt=""><h1${raw(name.length > 15 ? ' class="long"' : "")}>${name}</h1>
<p class="handle"><span>@${user.login}</span>${user.claimed && html`<img src="${origin}/icons/verified.svg" alt="">`}${user.role && html`<span class="role ${user.role}">${ROLES[user.role][0]}</span>`}</p>
${user.bio?.trim() && html`<p class="bio">${user.bio}</p>`}
<ul>${countryRank ? html`<li class="top"><b>${flagOf(user.country!)}</b><span>#${number(user.country_rank!)} of ${number(user.country_tracked)} in ${place}</span></li>` : user.location && html`<li>${icon("pin")}<span>${user.location}</span></li>`}<li>${icon("people")}<span>${followers}</span></li><li>${icon("joined")}<span>Joined ${joined}</span></li></ul>
<p class="brand"><img src="${origin}/icons/logo.png" alt="">topcontributor.dev</p></div>
<div class="work"><dl>${user.periods.map((one) => html`<div><dt>${PERIODS[one.period]}</dt><dd>${number(one.count)}</dd><dd class="note ${medalOf(one) ?? ""}">Rank ${number(one.rank)} of ${number(user.tracked)}</dd></div>`)}<div class="last${streak ? " streak" : ""}"><dt>Current streak</dt><dd>${plural(streak, "day")}${streak > 0 && icon("flame")}</dd><dd class="note">Days in a row</dd></div></dl>
<div class="panel year"><h2>${plural(year.count, "contribution")} in the past year</h2>${calendar(user.days)}<div class="foot"><span>${activity}</span><span class="key">Less${raw([0, 1, 2, 3, 4].map((level) => `<i class="l${level}"></i>`).join(""))}More</span></div></div></div></html>`);
}

interface Drawn {
	at: number;
	design: number;
}

/** Null if the browser is busy, or has used up its time for today. */
async function draw(env: Env, id: number, user: UserDetail, origin: string): Promise<ArrayBuffer | null> {
	try {
		const answer = await env.BROWSER.quickAction("screenshot", {
			html: await cardHtml(user, origin),
			viewport: { width: WIDTH, height: HEIGHT },
			screenshotOptions: { type: "jpeg", quality: 88 },
			setJavaScriptEnabled: false,
			gotoOptions: { waitUntil: "networkidle0", timeout: 15_000 },
		});
		if (!answer.ok) throw new Error(`${answer.status} ${(await answer.text()).slice(0, 200)}`);
		const picture = await answer.arrayBuffer();
		await env.CARDS.put(String(id), picture, { expirationTtl: KEEP, metadata: { at: Date.now(), design: DESIGN } satisfies Drawn });
		console.log(JSON.stringify({ message: "picture drawn", login: user.login, bytes: picture.byteLength, ms: Number(answer.headers.get("X-Browser-Ms-Used")) }));
		return picture;
	} catch (error) {
		console.error(JSON.stringify({ message: "picture not drawn", login: user.login, error: String(error) }));
		return null;
	}
}

/** Someone's picture, drawn now if there is none yet. Null if there can't be one. */
export async function cardOf(env: Env, login: string, origin: string): Promise<ReadableStream | ArrayBuffer | null> {
	// Previews have neither, so that they don't use up the browser's time.
	if (!env.CARDS || !env.BROWSER) return null;
	const row = await findUser(env.DB, login);
	if (!row) return null;
	const kept = await env.CARDS.get(String(row.github_id), "stream");
	if (kept) return kept;
	const user = await getUser(env.DB, row.login);
	return user && draw(env, row.github_id, user, origin);
}

/** Draws one picture, of someone who has none or whose picture is a day old. At random, so that one that keeps failing doesn't hold up the rest. */
export async function redrawCard(env: Env, origin: string) {
	if (!env.CARDS || !env.BROWSER) return;
	const drawn = new Map<string, number>();
	let cursor: string | undefined;
	do {
		const list: KVNamespaceListResult<Drawn> = await env.CARDS.list<Drawn>({ cursor });
		for (const { name, metadata } of list.keys) if (metadata?.design === DESIGN) drawn.set(name, metadata.at);
		cursor = list.list_complete ? undefined : list.cursor;
	} while (cursor);
	const due = (await everyone(env.DB)).filter(({ github_id }) => Date.now() - (drawn.get(String(github_id)) ?? 0) >= FRESH);
	const next = due[Math.floor(Math.random() * due.length)];
	if (!next) return;
	const user = await getUser(env.DB, next.login);
	if (user) await draw(env, next.github_id, user, origin);
}

export const forgetCard = async (env: Env, id: number) => env.CARDS?.delete(String(id));
