import { html, raw } from "hono/html";
import { AWARDS, avatarUrl, countryName, day, GIVEN_BORDER, giftName, isAward, number, plural, untilText, userPath } from "../public/shared.js";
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

/** Sent to whoever is entered in the form, so it says nothing that a stranger could have chosen. */
export async function confirmMail(origin: string, token: string): Promise<Mail> {
	const subject = "Confirm your weekly top 10";
	const href = `${origin}/subscribe/confirm?token=${token}`;
	const ignore = "If this wasn’t you, ignore this email. Without your confirmation we don’t send the top 10, and we delete your address within 8 days.";
	return {
		subject,
		html: await frame({
			origin,
			title: subject,
			preview: "One click, and the top 10 arrives every Monday.",
			main: html`<tr><td class="pad" bgcolor="#181818" style="padding:36px 28px;background-color:#181818;border-radius:24px">
<h1 class="big" style="margin:0;${FONT};font-size:36px;line-height:40px;font-weight:500;letter-spacing:-0.03em;color:#ffffff">Is this your <span style="${SERIF};letter-spacing:0">email?</span></h1>
<p style="margin:16px 0 26px;${FONT};font-size:16px;line-height:25px;color:#cfcfcf">Someone, hopefully you, asked us to send the week’s top 10 GitHub contributors to this address. Confirm it to start.</p>
${button(href, "Confirm my email")}
</td></tr>`,
			foot: html`${ignore}<br>${link(`${origin}/privacy`, "Privacy policy")}`,
		}),
		text: `Someone, hopefully you, asked us to send the week's top 10 GitHub contributors to this address.\n\nConfirm it to start:\n${href}\n\n${ignore}\n\nPrivacy policy: ${origin}/privacy\n`,
	};
}

/** Sent to an address that someone signed in with GitHub gave us. It may not be theirs, so it names them. */
export async function linkMail(origin: string, token: string, login: string): Promise<Mail> {
	const subject = "Confirm your rank by email";
	const href = `${origin}/claim/email?token=${token}`;
	const ask = `@${login} on GitHub wants their own rank in the weekly email to this address, next to the top 10, and an email when they are given a badge or border.`;
	const ignore = "If this isn’t you, ignore this email. Nothing changes without your confirmation, and this request is deleted within 8 days.";
	return {
		subject,
		html: await frame({
			origin,
			title: subject,
			preview: "One click, and your rank arrives every Monday.",
			main: html`<tr><td class="pad" bgcolor="#181818" style="padding:36px 28px;background-color:#181818;border-radius:24px">
<h1 class="big" style="margin:0;${FONT};font-size:36px;line-height:40px;font-weight:500;letter-spacing:-0.03em;color:#ffffff">Your rank, <span style="${SERIF};letter-spacing:0">every Monday.</span></h1>
<p style="margin:16px 0 26px;${FONT};font-size:16px;line-height:25px;color:#cfcfcf">${ask}</p>
${button(href, "Confirm")}
</td></tr>`,
			foot: html`${ignore}<br>${link(`${origin}/privacy`, "Privacy policy")}`,
		}),
		text: `${ask}\n\nConfirm it:\n${href}\n\n${ignore}\n\nPrivacy policy: ${origin}/privacy\n`,
	};
}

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

/** The week's top 10. Only the token and `me` differ between readers. */
export async function weeklyMail(origin: string, token: string, { places, before, me }: { places: Place[]; before: Place[]; me?: Standing }): Promise<Mail> {
	const date = day(places[0]!.day, { day: "numeric", month: "long", year: "numeric" });
	const subject = `Top ${places.length} GitHub contributors, ${date}`;
	const unsubscribe = `${origin}/unsubscribe?token=${token}`;
	const total = places.reduce((sum, { count }) => sum + count, 0);
	const [first, ...others] = places as [Place, ...Place[]];
	const nameOf = ({ name, login }: Pick<Place, "name" | "login">) => name?.trim() || login;
	const about = ({ login, country }: Place) => `@${login}${country ? ` · ${countryName(country)}` : ""}`;
	const photo = (place: Place, size: number) =>
		html`<img src="${avatarUrl(place.avatar_url, size)}" width="${size}" height="${size}" alt="" style="display:block;border:0;border-radius:50%;background-color:#2a2a2a">`;
	const move = (place: Place) => {
		const step = moveOf(place, before);
		return step && html`<span style="color:${step.color}">${step.text}</span>`;
	};
	const mine = me && me.last !== null ? moved(me.last, me.rank) : null;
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
<p style="margin:14px 0 0;${FONT};font-size:15px;line-height:23px;color:${MUTED}">Together they made ${plural(total, "contribution")} in 7 days.</p>
</td></tr>
${me && html`<tr><td class="pad" bgcolor="#13242d" style="padding:20px 28px;background-color:#13242d;border-radius:24px">
<table ${TABLE}><tr>
<td style="${FONT};font-size:13px;line-height:19px;color:${MUTED}"><span style="color:#55cfff;font-weight:600">You</span><br><a href="${origin + userPath(me.login)}" style="font-size:17px;line-height:24px;font-weight:600;color:#ffffff;text-decoration:none;word-break:break-word">${nameOf(me)}</a><br>${plural(me.count, "contribution")}</td>
<td align="right" style="${FONT};font-size:12px;line-height:18px;color:${MUTED};white-space:nowrap"><span style="font-size:30px;line-height:36px;font-weight:600;letter-spacing:-0.03em;color:#ffffff">#${number(me.rank)}</span><br>of ${number(me.tracked)}${mine && html` &nbsp;<span style="color:${mine.color}">${mine.text}</span>`}</td>
</tr></table>
</td></tr>
<tr><td height="12" style="height:12px;font-size:0;line-height:0">&nbsp;</td></tr>
`}<tr><td class="pad" bgcolor="#221f16" style="padding:24px 28px;background-color:#221f16;border-radius:24px">
<table ${TABLE}><tr>
<td width="84" valign="middle"><a href="${origin + userPath(first.login)}">${photo(first, 68)}</a></td>
<td valign="middle" style="${FONT};font-size:13px;line-height:19px;color:${MUTED}"><span style="color:${MEDALS[0]};font-weight:600">Number 1</span> ${move(first)}<br><a href="${origin + userPath(first.login)}" style="font-size:20px;line-height:27px;font-weight:600;color:#ffffff;text-decoration:none;word-break:break-word">${nameOf(first)}</a><br>${about(first)}</td>
</tr><tr><td colspan="2" style="padding-top:16px;${FONT};font-size:14px;line-height:20px;color:${MUTED}"><span style="font-size:44px;line-height:48px;font-weight:600;letter-spacing:-0.04em;color:#ffffff">${number(first.count)}</span>&nbsp; ${first.count === 1 ? "contribution" : "contributions"}</td></tr></table>
</td></tr>
${others.length > 0 && html`<tr><td height="12" style="height:12px;font-size:0;line-height:0">&nbsp;</td></tr>
<tr><td class="pad" bgcolor="#181818" style="padding:8px 28px;background-color:#181818;border-radius:24px">
<table ${TABLE}>${others.map((place, i) => {
				const line = i ? "border-top:1px solid #292929;" : "";
				return html`<tr>
<td width="32" style="${line}padding:13px 0;${FONT};font-size:15px;line-height:20px;font-weight:600;color:${MEDALS[place.rank - 1] ?? MUTED}">${place.rank}</td>
<td width="52" style="${line}padding:13px 0"><a href="${origin + userPath(place.login)}">${photo(place, 40)}</a></td>
<td style="${line}padding:13px 10px 13px 0;${FONT};font-size:12px;line-height:18px;color:${MUTED}"><a href="${origin + userPath(place.login)}" style="font-size:15px;line-height:20px;font-weight:600;color:#ffffff;text-decoration:none;word-break:break-word">${nameOf(place)}</a><br>${about(place)}</td>
<td align="right" style="${line}padding:13px 0;${FONT};font-size:12px;line-height:18px;color:${MUTED};white-space:nowrap"><span style="font-size:16px;line-height:20px;font-weight:600;color:#ffffff">${number(place.count)}</span><br>${move(place)}</td>
</tr>`;
			})}</table>
</td></tr>`}
<tr><td class="pad" style="padding:28px 28px 0">${button(`${origin}/`, "See the full leaderboard")}</td></tr>`,
			foot: html`${span}<br><br>${why}<br>${link(unsubscribe, "Unsubscribe")} &nbsp;·&nbsp; ${link(`${origin}/privacy`, "Privacy policy")}`,
		}),
		text: clean(
			`The week's top ${places.length} GitHub contributors, ${date}\n\n${me ? `You: rank ${number(me.rank)} of ${number(me.tracked)}, ${plural(me.count, "contribution")}${mine ? ` [${mine.text}]` : ""}\n\n` : ""}${places
				.map((place) => {
					const step = moveOf(place, before);
					return `${place.rank}. ${nameOf(place)} (@${place.login}${place.country ? `, ${countryName(place.country)}` : ""}): ${plural(place.count, "contribution")}${step ? ` [${step.text}]` : ""}`;
				})
				.join("\n")}\n\nThe full leaderboard: ${origin}/\n\n${span}\n\n${why}\nUnsubscribe: ${unsubscribe}\nPrivacy policy: ${origin}/privacy\n`,
		),
	};
}

/** Someone who was given something, and whose address is known. */
export interface Receiver {
	email: string;
	/** Of their subscription. */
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

/** Tells someone what they were given. `accept` if it waits until they agree. */
export async function giftMail(origin: string, { token, login, name, avatar_url, gifts }: Receiver, { reason, until, accept }: { reason: string | null; until: string | null; accept: boolean }): Promise<Mail> {
	const one = gifts.length === 1;
	const subject = one ? `A gift for you: ${giftName(gifts[0]!)}` : `${gifts.length} gifts for you`;
	const unsubscribe = `${origin}/unsubscribe?token=${token}`;
	// It sends owners on to their Manage tab, and lets everyone else sign in first.
	const href = accept ? `${origin}/claim` : origin + userPath(login);
	const label = accept ? "Accept or decline" : "See your profile";
	const it = one ? "it" : "them";
	const intro = `${name?.trim() || login}, TopContributor gave you ${one ? "something" : `${gifts.length} things`} for your profile.`;
	const next = accept
		? `Nobody else sees ${it} until you accept. Sign in with GitHub as @${login} to choose.`
		: `${one ? "It’s" : "They’re"} on your profile already.${gifts.some((gift) => !isAward(gift)) ? " You can pick your border on the Manage tab." : ""}`;
	const noteOf = (gift: string) => (isAward(gift) ? "A badge, first on your profile" : "A border around your photo");
	const look = (gift: string) => {
		if (!isAward(gift)) return html`<img src="${avatarUrl(avatar_url, 46)}" width="46" height="46" alt="" style="display:block;padding:3px;border:3px solid ${borderColor(Number(gift.slice(GIVEN_BORDER.length)))};border-radius:50%">`;
		const { sign, face, ink } = SIGNS[gift];
		return html`<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td width="58" height="58" align="center" valign="middle" bgcolor="${face}" style="width:58px;height:58px;border-radius:18px;background-color:${face};font-family:Arial,sans-serif;font-size:30px;line-height:58px;color:${ink}">${sign}</td></tr></table>`;
	};
	const why = "You get this because you asked for your rank by email. Unsubscribing ends both, and deletes your address.";

	return {
		subject: clean(subject),
		html: await frame({
			origin,
			title: subject,
			preview: reason ?? next,
			main: html`<tr><td class="pad" bgcolor="#181818" style="padding:36px 28px;background-color:#181818;border-radius:24px">
<h1 class="big" style="margin:0;${FONT};font-size:36px;line-height:40px;font-weight:500;letter-spacing:-0.03em;color:#ffffff">${one ? "A gift" : `${gifts.length} gifts`} <span style="${SERIF};letter-spacing:0">for you.</span></h1>
<p style="margin:16px 0 12px;${FONT};font-size:16px;line-height:25px;color:#cfcfcf">${intro}</p>
<table ${TABLE}>${gifts.map((gift, i) => {
				const line = i ? "border-top:1px solid #292929;" : "";
				return html`<tr>
<td width="74" valign="middle" style="${line}padding:14px 0">${look(gift)}</td>
<td valign="middle" style="${line}padding:14px 0;${FONT};font-size:13px;line-height:19px;color:${MUTED}"><span style="font-size:18px;line-height:25px;font-weight:600;color:#ffffff">${giftName(gift)}</span><br>${noteOf(gift)}</td>
</tr>`;
			})}</table>
${(reason || until) && html`<table ${TABLE} style="margin-top:10px"><tr><td bgcolor="#222222" style="padding:16px 18px;background-color:#222222;border-radius:16px;${FONT};font-size:15px;line-height:23px;color:#ededed;word-break:break-word">${reason}${reason && until && raw("<br>")}${until && html`<span style="font-size:13px;line-height:20px;color:${MUTED}">${untilText(until)}</span>`}</td></tr></table>`}
<p style="margin:20px 0 24px;${FONT};font-size:15px;line-height:23px;color:#cfcfcf">${next}</p>
${button(href, label)}
</td></tr>`,
			foot: html`${why}<br>${link(unsubscribe, "Unsubscribe")} &nbsp;·&nbsp; ${link(`${origin}/privacy`, "Privacy policy")}`,
		}),
		text: clean(
			`${intro}\n\n${gifts.map((gift) => `- ${giftName(gift)}: ${noteOf(gift)}`).join("\n")}\n\n${reason ? `Reason: ${reason}\n` : ""}${until ? `${untilText(until)}\n` : ""}${reason || until ? "\n" : ""}${next}\n\n${label}: ${href}\n\n${why}\nUnsubscribe: ${unsubscribe}\nPrivacy policy: ${origin}/privacy\n`,
		),
	};
}
