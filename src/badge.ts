import { html } from "hono/html";
import { badgesOf, countryName, currentStreak, medalCount, number, plural } from "../public/shared.js";
import { everyone, type Entry } from "./board";
import { getUser } from "./users";

/** The badge that people put in their README, as an SVG. GitHub shows it through its own proxy, so it can load nothing itself. */

const HEIGHT = 28;
const LABEL = "TopContributor";

/** About how wide the text is in Verdana, 11 pixels. `textLength` then makes it fit, whatever font there is. */
const widthOf = (text: string) => Math.round([...text].reduce((sum, letter) => sum + (/[ilIjtfr.,'’ -]/.test(letter) ? 4.6 : /[mwMW#%]/.test(letter) ? 9.8 : /[A-Z]/.test(letter) ? 7.6 : 6.7), 0));

const placeOf = (all: Entry[], user: Entry) => all.filter((other) => other.c_1y > user.c_1y).length + 1;

async function textOf(db: D1Database, login: string, show: string): Promise<string> {
	const all = await everyone(db);
	// After a rename someone else can take the old name; the entry checked last is the right one.
	const [user] = all.filter((one) => one.login.toLowerCase() === login.toLowerCase()).sort((a, b) => b.refreshed_at - a.refreshed_at);
	if (!user) return "not on the list";
	if (show === "contributions") return `${plural(user.c_1y, "contribution")} in a year`;
	// The same ones as on the profile, worked out from the same numbers, so they go when the numbers no longer reach them.
	if (show === "achievements") {
		const detail = await getUser(db, user.login);
		const badges = detail ? badgesOf(detail) : [];
		if (!badges.length) return "no achievements yet";
		const medals = medalCount(badges);
		return `${plural(badges.length, "achievement")}${medals ? ` · ${medals}` : ""}`;
	}
	if (show === "streak") {
		const row = await db.prepare("SELECT days FROM users WHERE github_id = ?").bind(user.github_id).first<{ days: string }>();
		return `${number(currentStreak(row ? JSON.parse(row.days).counts : []))}-day streak`;
	}
	if (show !== "rank" && user.country) return `#${number(placeOf(all.filter(({ country }) => country === user.country), user))} in ${countryName(user.country)}`;
	return `#${number(placeOf(all, user))} of ${number(all.length)}`;
}

/** Answers for people who aren't listed too, as a README would show a broken image otherwise. */
export async function badge(db: D1Database, login: string, show: string): Promise<string> {
	const text = await textOf(db, login, show);
	const [left, right] = [widthOf(LABEL), Math.round(widthOf(text) * 1.1)];
	const middle = 30 + left + 10;
	const width = middle + right + 20;
	return String(await html`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${HEIGHT}" viewBox="0 0 ${width} ${HEIGHT}" role="img" aria-label="${LABEL}: ${text}"><title>${LABEL}: ${text}</title><defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="#1b4a78"/><stop offset="1" stop-color="#135a63"/></linearGradient><clipPath id="c"><rect width="${width}" height="${HEIGHT}" rx="8"/></clipPath></defs><g clip-path="url(#c)"><path fill="#17191c" d="M0 0h${middle}v${HEIGHT}H0z"/><path fill="url(#g)" d="M${middle} 0h${width - middle}v${HEIGHT}H${middle}z"/></g><rect x=".5" y=".5" width="${width - 1}" height="${HEIGHT - 1}" rx="7.5" fill="none" stroke="#fff" stroke-opacity=".14"/><path d="m13 10.5-3.5 3.5 3.5 3.5M20 10.5l3.5 3.5-3.5 3.5M17.7 9l-2.6 10" fill="none" stroke="#55cfff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/><g fill="#fff" font-family="Verdana,Geneva,DejaVu Sans,sans-serif" font-size="11"><text x="30" y="18" textLength="${left}" fill-opacity=".85">${LABEL}</text><text x="${middle + 10}" y="18" textLength="${right}" font-weight="bold">${text}</text></g></svg>`);
}
