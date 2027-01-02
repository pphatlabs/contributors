import { html, raw } from "hono/html";
import { AWARDS, avatarUrl, countryName, day, GIVEN_BORDER, giftName, isAward, number, plural, readmePath, untilText, userPath } from "../public/shared.js";
import type { UserDetail } from "./api";
import type { Place } from "./feed";

/** What the emails look like and say. src/subscribers.ts sends them. */
export interface Mail {
	subject: string;
	html: string;
	text: string;
}

/**
 * Mail programs know little CSS: no flexbox, no variables, and some drop <style>. So these are tables with
 * their styles on each element, in the colors of public/style.css. The <style> only helps small screens.
 */
const FONT = "font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const SERIF = "font-family:'Instrument Serif',Georgia,'Times New Roman',serif;font-style:italic;font-weight:400";
const MUTED = "#a8a8a8";
const TABLE = raw('role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"');

/** Control characters in a name could break the message. */
const clean = (text: string) => text.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u2028-\u202e\u2066-\u2069]/g, "");

const button = (href: string, label: string) =>
	html`<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="#ffffff" style="border-radius:26px"><a href="${href}" style="display:inline-block;padding:14px 26px;${FONT};font-size:14px;line-height:16px;font-weight:600;color:#0d0d0d;text-decoration:none">${label}</a></td></tr></table>`;

/** What all emails share: the logo above, the reason for the email below. */
async function frame({ origin, title, preview, main, foot }: { origin: string; title: string; preview: string; main: unknown; foot: unknown }) {
	return clean(
		String(await html`${raw("<!doctype html>")}
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="dark">
<meta name="supported-color-schemes" content="dark">
<title>${title}</title>
<style>:root { color-scheme: dark; } @media (max-width: 480px) { .pad { padding-left: 18px !important; padding-right: 18px !important; } .big { font-size: 32px !important; line-height: 36px !important; } }</style>
</head>
<body bgcolor="#121212" style="margin:0;padding:0;background-color:#121212">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${preview}</div>
<table ${TABLE} bgcolor="#121212" style="background-color:#121212"><tr><td align="center" style="padding:32px 12px">
<table ${TABLE} style="max-width:560px">
<tr><td class="pad" style="padding:0 28px 24px"><a href="${origin}/" style="${FONT};font-size:15px;line-height:28px;font-weight:600;color:#ffffff;text-decoration:none"><img src="${origin}/icons/logo.png" width="28" height="28" alt="" style="vertical-align:middle;border:0;border-radius:8px;margin-right:10px">TopContributor</a></td></tr>
${main}
<tr><td class="pad" style="padding:28px 28px 0;${FONT};font-size:12px;line-height:19px;color:${MUTED}">${foot}</td></tr>
</table>
</td></tr></table>
</body>
</html>`),
	);
}

const link = (href: string, label: string) => html`<a href="${href}" style="color:#ededed;text-decoration:underline">${label}</a>`;

const GAP = html`<tr><td height="12" style="height:12px;font-size:0;line-height:0">&nbsp;</td></tr>`;

/** A card with a few points, each behind a sign in the accent color. */
const points = (items: { sign: string; title: string; text: string; href?: string }[]) => html`<tr><td class="pad" bgcolor="#181818" style="padding:8px 28px;background-color:#181818;border-radius:24px">
<table ${TABLE}>${items.map(({ sign, title, text, href }, i) => {
	const line = i ? "border-top:1px solid #292929;" : "";
	const look = "font-size:16px;line-height:22px;font-weight:600;color:#ffffff";
	return html`<tr>
<td width="34" valign="top" style="${line}padding:16px 0;${SERIF};font-size:24px;line-height:24px;color:#55cfff">${sign}</td>
<td style="${line}padding:16px 0;${FONT};font-size:13px;line-height:20px;color:${MUTED}">${href ? html`<a href="${href}" style="${look};text-decoration:underline">${title}</a>` : html`<span style="${look}">${title}</span>`}<br>${text}</td>
</tr>`;
})}</table>
</td></tr>`;

/** What both emails share that ask for a confirmation. `em` ends the heading. */
async function askMail(origin: string, { subject, heading, em, ask, href, label, gets, ignore }: { subject: string; heading: string; em: string; ask: string; href: string; label: string; gets: { title: string; text: string }[]; ignore: string }): Promise<Mail> {
	// The page asks again, as mail scanners open links by themselves.
	const how = "This opens our site, where one more click confirms it. The link works for 7 days.";
	return {
		subject,
		html: await frame({
			origin,
			title: subject,
			preview: `${gets[0]!.title}. ${gets[0]!.text}`,
			main: html`<tr><td class="pad" bgcolor="#13242d" style="padding:36px 28px;background-color:#13242d;border-radius:24px">
<h1 class="big" style="margin:0;${FONT};font-size:36px;line-height:40px;font-weight:500;letter-spacing:-0.03em;color:#ffffff">${heading} <span style="${SERIF};letter-spacing:0">${em}</span></h1>
<p style="margin:16px 0 26px;${FONT};font-size:16px;line-height:25px;color:#cfcfcf;word-break:break-word">${ask}</p>
${button(href, label)}
<p style="margin:16px 0 0;${FONT};font-size:13px;line-height:20px;color:${MUTED}">${how}</p>
</td></tr>
${GAP}
${points(gets.map((one) => ({ sign: "\u2713\ufe0e", ...one })))}
<tr><td class="pad" style="padding:28px 28px 0;${FONT};font-size:12px;line-height:19px;color:${MUTED}">The button doesn’t work? Open this address in your browser:<br><a href="${href}" style="color:#ededed;text-decoration:underline;word-break:break-all">${href}</a></td></tr>`,
			foot: html`${ignore}<br>${link(`${origin}/privacy`, "Privacy policy")}`,
		}),
		text: `${ask}\n\n${label}:\n${href}\n\n${how}\n\nWhat you get:\n${gets.map(({ title, text }) => `- ${title}: ${text}`).join("\n")}\n\n${ignore}\n\nPrivacy policy: ${origin}/privacy\n`,
	};
}

const STOP = { title: "Easy to stop", text: "Every email has an unsubscribe link, which deletes your address." };

/** Sent to whoever is entered in the form, so it says nothing that a stranger could have chosen. */
export const confirmMail = (origin: string, token: string) =>
	askMail(origin, {
		subject: "Confirm your weekly top 10",
		heading: "Is this your",
		em: "email?",
		ask: "Someone, hopefully you, asked us to send the week’s top 10 GitHub contributors to this address.",
		href: `${origin}/subscribe/confirm?token=${token}`,
		label: "Confirm my email",
		gets: [
			{ title: "The week’s top 10", text: "Who leads on GitHub, and how much they did in 7 days." },
			{ title: "Who moved", text: "Who climbed, who fell and who is new, since the week before." },
			{ title: "One email a week", text: "On Monday, or in the days after." },
			STOP,
		],
		ignore: "If this wasn’t you, ignore this email. Without your confirmation we don’t send the top 10, and we delete your address within 8 days.",
	});

/** Sent to an address that someone signed in with GitHub gave us. It may not be theirs, so it names them. */
export const linkMail = (origin: string, token: string, login: string) =>
	askMail(origin, {
		subject: "Confirm your rank by email",
		heading: "Your rank,",
		em: "every Monday.",
		ask: `@${login} on GitHub wants their own rank in the weekly email to this address, next to the top 10.`,
		href: `${origin}/claim/email?token=${token}`,
		label: "Confirm my rank",
		gets: [
			{ title: "Your own rank", text: "Where you stand, and how far you moved since the week before." },
			{ title: "The way to the top 10", text: "How many more contributions it would have taken." },
			{ title: "The week’s top 10", text: "In the same email, once a week." },
			STOP,
		],
		ignore: "If this isn’t you, ignore this email. Nothing changes without your confirmation, and this request is deleted within 8 days.",
	});

/** Where the reader stood that Monday, if they claimed their profile and asked for it. */
export interface Standing {
	login: string;
	name: string | null;
	rank: number;
	count: number;
	/** Their rank the Monday before. */
	last: number | null;
	tracked: number;
}

/** How someone moved since the week before. Nothing if that week wasn't saved. */
function moveOf(place: Place, before: Place[]) {
	if (!before.length) return null;
	const last = before.find(({ login }) => login === place.login);
	if (!last) return { text: "New", color: "#55cfff" };
	return moved(last.rank, place.rank);
}

function moved(from: number, to: number) {
	const up = from - to;
	return up > 0 ? { text: `▲ ${up}`, color: "#6fdc8c" } : up < 0 ? { text: `▼ ${-up}`, color: "#ff9a90" } : { text: "Same", color: MUTED };
}

const MEDALS = ["#ffd566", "#d5dae2", "#e6a06f"];

/** How much of something, as a line. `share` is from 0 to 1. */
function bar(share: number, color: string, rest: string) {
	const width = Math.max(1, Math.min(100, Math.round(share * 100)));
	const part = (size: number, fill: string) => html`<td width="${size}%" height="4" bgcolor="${fill}" style="width:${size}%;height:4px;background-color:${fill};border-radius:2px;font-size:0;line-height:0">&nbsp;</td>`;
	return html`<table ${TABLE} style="margin-top:8px"><tr>${part(width, color)}${width < 100 && part(100 - width, rest)}</tr></table>`;
}

/** What happened in the top 10 since the week before, as sentences of names and what is said about them. Empty if that week wasn't saved. */
function newsOf(places: Place[], before: Place[]): [names: string, rest: string][] {
	if (!before.length) return [];
	const was = new Map(before.map(({ login, rank }) => [login, rank]));
	const nameOf = ({ name, login }: Place) => name?.trim() || login;
	const ups = places.flatMap((place) => (was.has(place.login) ? [{ place, up: was.get(place.login)! - place.rank }] : [])).sort((a, b) => b.up - a.up);
	const fresh = places.filter(({ login }) => !was.has(login));
	return [
		// If two climbed as much, neither did the most.
		...(ups[0] && ups[0].up > 0 && ups[0].up !== ups[1]?.up ? [[nameOf(ups[0].place), ` climbed the most, by ${plural(ups[0].up, "place")}.`] as [string, string]] : []),
		...(fresh.length === 1 ? [[nameOf(fresh[0]!), ` joined the top ${places.length}.`] as [string, string]] : fresh.length ? [[`${fresh.length} people`, ` joined the top ${places.length}.`] as [string, string]] : []),
	];
}

/** The week's top 10. Only the token, `me` and `invite` differ between readers. `invite` is for who hasn't asked for their own rank. */
export async function weeklyMail(origin: string, token: string, { places, before, me, invite }: { places: Place[]; before: Place[]; me?: Standing; invite?: boolean }): Promise<Mail> {
	const date = day(places[0]!.day, { day: "numeric", month: "long", year: "numeric" });
	const top = `Top ${places.length} GitHub contributors, ${date}`;
	const unsubscribe = `${origin}/unsubscribe?token=${token}`;
	const total = places.reduce((sum, { count }) => sum + count, 0);
	const [first, ...behind] = places as [Place, ...Place[]];
	const [medals, others] = [behind.slice(0, 2), behind.slice(2)];
	const nameOf = ({ name, login }: Pick<Place, "name" | "login">) => name?.trim() || login;
	const about = ({ login, country }: Place) => `@${login}${country ? ` · ${countryName(country)}` : ""}`;
	const photo = (place: Place, size: number) =>
		html`<img src="${avatarUrl(place.avatar_url, size)}" width="${size}" height="${size}" alt="" style="display:block;border:0;border-radius:50%;background-color:#2a2a2a">`;
	const move = (place: Place) => {
		const step = moveOf(place, before);
		return step && html`<span style="color:${step.color}">${step.text}</span>`;
	};
	const mine = me && me.last !== null ? moved(me.last, me.rank) : null;
	// Names stay out of it, as anyone can choose theirs.
	const subject = me ? `You’re number ${number(me.rank)} this week${me.last !== null && me.last !== me.rank ? `, ${me.last > me.rank ? "up" : "down"} ${number(Math.abs(me.last - me.rank))}` : ""}. ${top}` : top;
	// Only against as many people as then.
	const more = before.length === places.length ? total - before.reduce((sum, { count }) => sum + count, 0) : 0;
	const sum = places.length > 1 ? `Together they made ${plural(total, "contribution")} in 7 days${more ? `, ${number(Math.abs(more))} ${more > 0 ? "more" : "fewer"} than the top ${places.length} the week before` : ""}.` : "";
	const news = newsOf(places, before);
	const lead = behind[0] ? first.count - behind[0].count : 0;
	const last = places.at(-1)!;
	const inside = me && places.some(({ login }) => login === me.login);
	const goal = !me || places.length < 10 ? "" : inside ? `You’re in the top ${places.length}.` : `${plural(Math.max(1, last.count - me.count + 1), "more contribution")} would have put you in the top ${places.length}.`;
	const offer = "Want your own rank in this email?";
	const why = "You get this every week because you subscribed and confirmed this address.";
	const span = "Contributions in the 7 days up to this date, as GitHub counts them.";

	return {
		subject,
		html: await frame({
			origin,
			title: subject,
			preview: `${nameOf(first)} leads with ${plural(first.count, "contribution")}.`,
			main: html`<tr><td class="pad" style="padding:0 28px 28px">
<p style="margin:0 0 10px;${FONT};font-size:13px;line-height:18px;color:${MUTED}">${date}</p>
<h1 class="big" style="margin:0;${FONT};font-size:40px;line-height:44px;font-weight:500;letter-spacing:-0.03em;color:#ffffff">The week’s top ${places.length}, <span style="${SERIF};letter-spacing:0">ranked by their work.</span></h1>
${sum && html`<p style="margin:14px 0 0;${FONT};font-size:15px;line-height:23px;color:${MUTED}">${sum}</p>`}${news.length > 0 && html`<p style="margin:6px 0 0;${FONT};font-size:15px;line-height:23px;color:${MUTED}">${news.map(([names, rest], i) => html`${i > 0 && " "}<span style="color:#ededed">${names}</span>${rest}`)}</p>`}
</td></tr>
${me && html`<tr><td class="pad" bgcolor="#13242d" style="padding:20px 28px;background-color:#13242d;border-radius:24px">
<table ${TABLE}><tr>
<td style="${FONT};font-size:13px;line-height:19px;color:${MUTED}"><span style="color:#55cfff;font-weight:600">You</span><br><a href="${origin + userPath(me.login)}" style="font-size:17px;line-height:24px;font-weight:600;color:#ffffff;text-decoration:none;word-break:break-word">${nameOf(me)}</a><br>${plural(me.count, "contribution")}</td>
<td align="right" style="${FONT};font-size:12px;line-height:18px;color:${MUTED};white-space:nowrap"><span style="font-size:30px;line-height:36px;font-weight:600;letter-spacing:-0.03em;color:#ffffff">#${number(me.rank)}</span><br>of ${number(me.tracked)}${mine && html` &nbsp;<span style="color:${mine.color}">${mine.text}</span>`}</td>
</tr></table>
${goal && html`${!inside && bar(me.count / last.count, "#55cfff", "#28404c")}<p style="margin:10px 0 0;${FONT};font-size:13px;line-height:19px;color:#cfcfcf">${goal}</p>`}
</td></tr>
${GAP}
`}<tr><td class="pad" bgcolor="#221f16" style="padding:24px 28px;background-color:#221f16;border-radius:24px">
<table ${TABLE}><tr>
<td width="84" valign="middle"><a href="${origin + userPath(first.login)}">${photo(first, 68)}</a></td>
<td valign="middle" style="${FONT};font-size:13px;line-height:19px;color:${MUTED}"><span style="color:${MEDALS[0]};font-weight:600">Number 1</span> ${move(first)}<br><a href="${origin + userPath(first.login)}" style="font-size:20px;line-height:27px;font-weight:600;color:#ffffff;text-decoration:none;word-break:break-word">${nameOf(first)}</a><br>${about(first)}</td>
</tr><tr><td colspan="2" style="padding-top:16px;${FONT};font-size:14px;line-height:20px;color:${MUTED}"><span style="font-size:44px;line-height:48px;font-weight:600;letter-spacing:-0.04em;color:#ffffff">${number(first.count)}</span>&nbsp; ${first.count === 1 ? "contribution" : "contributions"}${lead > 0 && html`<br>${number(lead)} ahead of number 2`}</td></tr></table>
</td></tr>
${medals.length > 0 && html`${GAP}
<tr><td><table ${TABLE} style="table-layout:fixed"><tr>${medals.map((place, i) => {
				const tint = ["#1e2023", "#231c18"][i]!;
				return html`${i > 0 && html`<td width="12" style="width:12px;font-size:0;line-height:0">&nbsp;</td>`}<td class="pad" valign="top" bgcolor="${tint}" style="padding:22px 24px;background-color:${tint};border-radius:24px;${FONT};font-size:12px;line-height:18px;color:${MUTED};word-break:break-word"><a href="${origin + userPath(place.login)}">${photo(place, 52)}</a>
<div style="margin-top:12px;font-size:13px;line-height:19px"><span style="color:${MEDALS[place.rank - 1] ?? MUTED};font-weight:600">Number ${place.rank}</span> ${move(place)}</div>
<a href="${origin + userPath(place.login)}" style="font-size:16px;line-height:22px;font-weight:600;color:#ffffff;text-decoration:none;word-break:break-word">${nameOf(place)}</a><br>${about(place)}
<div style="margin-top:10px"><span style="font-size:26px;line-height:32px;font-weight:600;letter-spacing:-0.03em;color:#ffffff">${number(place.count)}</span><br>${place.count === 1 ? "contribution" : "contributions"}</div></td>`;
			})}</tr></table></td></tr>
`}${others.length > 0 && html`${GAP}
<tr><td class="pad" bgcolor="#181818" style="padding:8px 28px;background-color:#181818;border-radius:24px">
<table ${TABLE}>${others.map((place, i) => {
				const line = i ? "border-top:1px solid #292929;" : "";
				return html`<tr>
<td width="32" style="${line}padding:13px 0;${FONT};font-size:15px;line-height:20px;font-weight:600;color:${MEDALS[place.rank - 1] ?? MUTED}">${place.rank}</td>
<td width="52" style="${line}padding:13px 0"><a href="${origin + userPath(place.login)}">${photo(place, 40)}</a></td>
<td style="${line}padding:13px 10px 13px 0;${FONT};font-size:12px;line-height:18px;color:${MUTED}"><a href="${origin + userPath(place.login)}" style="font-size:15px;line-height:20px;font-weight:600;color:#ffffff;text-decoration:none;word-break:break-word">${nameOf(place)}</a><br>${about(place)}${bar(place.count / first.count, "#8a8a8a", "#292929")}</td>
<td align="right" style="${line}padding:13px 0;${FONT};font-size:12px;line-height:18px;color:${MUTED};white-space:nowrap"><span style="font-size:16px;line-height:20px;font-weight:600;color:#ffffff">${number(place.count)}</span><br>${move(place)}</td>
</tr>`;
			})}</table>
</td></tr>`}
<tr><td class="pad" style="padding:28px 28px 0">${button(`${origin}/`, "See the full leaderboard")}${invite && html`<p style="margin:20px 0 0;${FONT};font-size:14px;line-height:21px;color:#cfcfcf">${offer} ${link(`${origin}/claim`, "Claim your profile")}</p>`}</td></tr>`,
			foot: html`${span}<br><br>${why}<br>${link(unsubscribe, "Unsubscribe")} &nbsp;·&nbsp; ${link(`${origin}/privacy`, "Privacy policy")}`,
		}),
		text: clean(
			`The week's top ${places.length} GitHub contributors, ${date}\n\n${[sum, ...news.map((one) => one.join(""))].filter(Boolean).map((line) => `${line}\n`).join("")}${sum || news.length ? "\n" : ""}${me ? `You: rank ${number(me.rank)} of ${number(me.tracked)}, ${plural(me.count, "contribution")}${mine ? ` [${mine.text}]` : ""}\n${goal && `${goal}\n`}\n` : ""}${places
				.map((place) => {
					const step = moveOf(place, before);
					return `${place.rank}. ${nameOf(place)} (@${place.login}${place.country ? `, ${countryName(place.country)}` : ""}): ${plural(place.count, "contribution")}${step ? ` [${step.text}]` : ""}`;
				})
				.join("\n")}\n\nThe full leaderboard: ${origin}/\n${invite ? `${offer} Claim your profile: ${origin}/claim\n` : ""}\n${span}\n\n${why}\nUnsubscribe: ${unsubscribe}\nPrivacy policy: ${origin}/privacy\n`,
		),
	};
}

/** Someone who was given something, and accepted emails about that. */
export interface Receiver {
	email: string;
	/** Of the link that unsubscribes. */
	token: string;
	login: string;
	name: string | null;
	avatar_url: string;
	gifts: string[];
}

/** Each badge's medal: its color in public/style.css, and a sign on it, as text and not as the colorful emoji. */
const SIGNS: Record<keyof typeof AWARDS, { sign: string; face: string; ink: string }> = {
	sponsor: { sign: "\u2665\ufe0e", face: "#ff8fb1", ink: "#5c1230" },
	early: { sign: "\u2605\ufe0e", face: "#b69cff", ink: "#2d1a66" },
};

/** The color of a year's border in public/style.css, hsl(year % 12 * 30deg 90% 72%), which not every mail program knows. */
function borderColor(year: number) {
	const channel = (n: number) => {
		const k = (n + year % 12) % 12;
		return Math.round(255 * (0.72 - 0.252 * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, "0");
	};
	return `#${channel(0)}${channel(8)}${channel(4)}`;
}

/** A dark shade of a color, for the card behind it. Mail programs know no transparent colors. */
const shade = (color: string) => `#${[1, 3, 5].map((at) => Math.round(24 + (parseInt(color.slice(at, at + 2), 16) - 24) * 0.14).toString(16).padStart(2, "0")).join("")}`;

/** Tells someone what they were given. `accept` if it waits until they agree. */
export async function giftMail(origin: string, { token, login, name, avatar_url, gifts }: Receiver, { reason, until, accept }: { reason: string | null; until: string | null; accept: boolean }): Promise<Mail> {
	const one = gifts.length === 1;
	const subject = one ? `A gift for you: ${giftName(gifts[0]!)}` : `${gifts.length} gifts for you`;
	const unsubscribe = `${origin}/unsubscribe?gifts&token=${token}`;
	// It sends owners on to their Manage tab, and lets everyone else sign in first.
	const href = accept ? `${origin}/claim` : origin + userPath(login);
	const label = accept ? "Accept or decline" : "See your profile";
	const it = one ? "it" : "them";
	const called = name?.trim() || login;
	const borders = gifts.filter((gift) => !isAward(gift));
	const intro = accept
		? `${called}, TopContributor has ${one ? "something" : `${gifts.length} things`} for your profile. Do you want ${it}?`
		: `${called}, TopContributor gave you ${one ? "something" : `${gifts.length} things`} for your profile.`;
	const lasts = until ? `${untilText(until)}, then ${one ? "it goes" : "they go"} away` : `${one ? "It’s" : "They’re"} yours to keep`;
	const next = accept
		? [
				{ title: `Sign in as @${login}`, text: "With GitHub, as before." },
				{ title: "Accept or decline", text: `The choice is at the top of your Manage tab. Nobody else sees ${it} until you accept.` },
			]
		: [
				...(borders.length < gifts.length ? [{ title: gifts.length - borders.length === 1 ? "Your badge is on your profile" : "Your badges are on your profile", text: "Among your achievements, for everyone to see." }] : []),
				...(borders.length ? [{ title: borders.length === 1 ? "Your border is ready" : "Your borders are ready", text: "Pick the one around your photo on your Manage tab.", href: `${origin}/claim` }] : []),
			];
	const noteOf = (gift: string) => (isAward(gift) ? `Badge · ${AWARDS[gift].note}` : "Border · Around your photo");
	const colorOf = (gift: string) => (isAward(gift) ? SIGNS[gift].face : borderColor(Number(gift.slice(GIVEN_BORDER.length))));
	const look = (gift: string, size: number) => {
		if (!isAward(gift)) {
			const line = Math.round(size / 18);
			const photo = size - 4 * line;
			return html`<img src="${avatarUrl(avatar_url, photo)}" width="${photo}" height="${photo}" alt="" style="display:block;padding:${line}px;border:${line}px solid ${colorOf(gift)};border-radius:50%">`;
		}
		const { sign, face, ink } = SIGNS[gift];
		return html`<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td width="${size}" height="${size}" align="center" valign="middle" bgcolor="${face}" style="width:${size}px;height:${size}px;border-radius:${Math.round(size * 0.3)}px;background-color:${face};font-family:Arial,sans-serif;font-size:${Math.round(size * 0.52)}px;line-height:${size}px;color:${ink}">${sign}</td></tr></table>`;
	};
	const tint = shade(colorOf(gifts[0]!));
	const why = "You get this because you accepted emails about badges and borders. Unsubscribing deletes your address, and your profile loses the verified badge.";

	return {
		subject: clean(subject),
		html: await frame({
			origin,
			title: subject,
			preview: reason ?? `${gifts.map(giftName).join(", ")}. ${lasts}.`,
			main: html`<tr><td class="pad" style="padding:0 28px 28px">
<h1 class="big" style="margin:0;${FONT};font-size:40px;line-height:44px;font-weight:500;letter-spacing:-0.03em;color:#ffffff">${one ? "A gift" : `${gifts.length} gifts`} <span style="${SERIF};letter-spacing:0">for you.</span></h1>
<p style="margin:14px 0 0;${FONT};font-size:16px;line-height:25px;color:#cfcfcf;word-break:break-word">${intro}</p>
</td></tr>
${one
	? html`<tr><td class="pad" align="center" bgcolor="${tint}" style="padding:40px 28px 34px;background-color:${tint};border-radius:24px">
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td>${look(gifts[0]!, 108)}</td></tr></table>
<p style="margin:22px 0 0;${FONT};font-size:26px;line-height:32px;font-weight:600;letter-spacing:-0.02em;color:#ffffff">${giftName(gifts[0]!)}</p>
<p style="margin:4px 0 0;${FONT};font-size:14px;line-height:21px;color:#cfcfcf">${noteOf(gifts[0]!)}</p>
<p style="margin:14px 0 0;${FONT};font-size:13px;line-height:19px;color:${colorOf(gifts[0]!)}">${lasts}</p>
</td></tr>`
	: html`<tr><td class="pad" bgcolor="${tint}" style="padding:10px 28px 18px;background-color:${tint};border-radius:24px">
<table ${TABLE}>${gifts.map((gift) => html`<tr>
<td width="76" valign="middle" style="padding:12px 0">${look(gift, 60)}</td>
<td valign="middle" style="padding:12px 0;${FONT};font-size:13px;line-height:19px;color:#cfcfcf"><span style="font-size:18px;line-height:25px;font-weight:600;color:#ffffff">${giftName(gift)}</span><br>${noteOf(gift)}</td>
</tr>`)}</table>
<p style="margin:8px 0 0;${FONT};font-size:13px;line-height:19px;color:${colorOf(gifts[0]!)}">${lasts}</p>
</td></tr>`}
${reason && html`${GAP}
<tr><td class="pad" bgcolor="#181818" style="padding:22px 28px;background-color:#181818;border-radius:24px;${FONT};font-size:13px;line-height:19px;color:${MUTED}">Why you got ${it}<br><span style="${SERIF};font-size:24px;line-height:32px;color:#ffffff;word-break:break-word">${reason}</span></td></tr>`}
${GAP}
${points(next.map((step, i) => ({ sign: accept ? String(i + 1) : "\u2713\ufe0e", ...step })))}
<tr><td class="pad" style="padding:28px 28px 0">${button(href, label)}</td></tr>`,
			foot: html`${why}<br>${link(unsubscribe, "Unsubscribe")} &nbsp;·&nbsp; ${link(`${origin}/privacy`, "Privacy policy")}`,
		}),
		text: clean(
			`${intro}\n\n${gifts.map((gift) => `- ${giftName(gift)}: ${noteOf(gift)}`).join("\n")}\n\n${reason ? `Reason: ${reason}\n` : ""}${lasts}.\n\n${next.map(({ title, text }) => `${title}. ${text}`).join("\n")}\n\n${label}: ${href}\n\n${why}\nUnsubscribe: ${unsubscribe}\nPrivacy policy: ${origin}/privacy\n`,
		),
	};
}

/** Someone who just shared their email address, and where they stand. */
export type Newcomer = Pick<UserDetail, "login" | "name" | "avatar_url" | "tracked" | "periods"> & { token: string };

/** Sent once, when someone first shares their email address. */
export async function welcomeMail(origin: string, { token, login, name, avatar_url, tracked, periods }: Newcomer): Promise<Mail> {
	const subject = "Welcome to TopContributor";
	const unsubscribe = `${origin}/unsubscribe?gifts&token=${token}`;
	const called = name?.trim() || login;
	const profile = origin + userPath(login);
	const intro = "Your profile is verified. Everyone on the leaderboard now sees that it’s yours.";
	const ranks = ([["7d", "7 days"], ["1y", "1 year"], ["total", "All time"]] as const).flatMap(([id, label]) => {
		const place = periods.find(({ period }) => period === id);
		return place ? [{ label, ...place }] : [];
	});
	const steps = [
		{ title: "Show it on GitHub", text: "Put your rank and achievements in your README.", href: origin + readmePath(login) },
		{ title: "Make it yours", text: "Choose what your profile shows, and in what order.", href: `${origin}/claim` },
		{ title: "Follow your rank", text: "Get it by email every Monday, next to the top 10.", href: `${origin}/claim` },
	];
	const why = "You get this once, because you shared your email address when you signed in. After this, we only write when you get a badge or border. Unsubscribing deletes your address, and your profile loses the verified badge.";

	return {
		subject,
		html: await frame({
			origin,
			title: subject,
			preview: intro,
			main: html`<tr><td class="pad" style="padding:0 28px 28px">
<h1 class="big" style="margin:0;${FONT};font-size:40px;line-height:44px;font-weight:500;letter-spacing:-0.03em;color:#ffffff;word-break:break-word">Welcome, <span style="${SERIF};letter-spacing:0">${called}.</span></h1>
<p style="margin:14px 0 0;${FONT};font-size:16px;line-height:25px;color:#cfcfcf">${intro}</p>
</td></tr>
<tr><td class="pad" bgcolor="#13242d" style="padding:24px 28px;background-color:#13242d;border-radius:24px">
<table ${TABLE}><tr>
<td width="80" valign="middle"><a href="${profile}"><img src="${avatarUrl(avatar_url, 64)}" width="64" height="64" alt="" style="display:block;border:0;border-radius:50%;background-color:#2a2a2a"></a></td>
<td valign="middle" style="${FONT};font-size:13px;line-height:19px;color:${MUTED};word-break:break-word"><span style="color:#55cfff;font-weight:600">\u2713\ufe0e Verified</span><br><a href="${profile}" style="font-size:20px;line-height:27px;font-weight:600;color:#ffffff;text-decoration:none">${called}</a><br>@${login}</td>
</tr></table>
${ranks.length > 0 && html`<table ${TABLE} style="margin-top:20px;table-layout:fixed"><tr>${ranks.map(({ label, rank, count }) => html`<td valign="top" style="${FONT};font-size:12px;line-height:18px;color:${MUTED}">${label}<br><span style="font-size:24px;line-height:32px;font-weight:600;letter-spacing:-0.03em;color:#ffffff">#${number(rank)}</span><br>${number(count)}</td>`)}</tr></table>
<p style="margin:14px 0 0;${FONT};font-size:12px;line-height:18px;color:${MUTED}">Your rank of ${plural(tracked, "person", "people")}, with your contributions below it.</p>`}
</td></tr>
${GAP}
${points(steps.map((step, i) => ({ sign: String(i + 1), ...step })))}
<tr><td class="pad" style="padding:28px 28px 0">${button(profile, "See your profile")}</td></tr>`,
			foot: html`${why}<br>${link(unsubscribe, "Unsubscribe")} &nbsp;·&nbsp; ${link(`${origin}/privacy`, "Privacy policy")}`,
		}),
		text: clean(
			`Welcome, ${called}.\n\n${intro}\n\n${ranks.map(({ label, rank, count }) => `${label}: rank ${number(rank)} of ${number(tracked)}, ${plural(count, "contribution")}\n`).join("")}${ranks.length ? "\n" : ""}${steps.map(({ title, text, href }, i) => `${i + 1}. ${title}: ${text}\n   ${href}`).join("\n")}\n\nSee your profile: ${profile}\n\n${why}\nUnsubscribe: ${unsubscribe}\nPrivacy policy: ${origin}/privacy\n`,
		),
	};
}
