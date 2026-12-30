import { html, raw } from "hono/html";
import { countryName, day, plural, userPath } from "../public/shared.js";

/** The RSS feed: the top 10 of each week, from the ranks saved on Mondays. */
export const FEED = "/rss.xml";
const TITLE = "TopContributor: the week’s top GitHub contributors";
const DESCRIPTION = "Each Monday, the ten people on the leaderboard with the most GitHub contributions in the past 7 days.";
const TOP = 10;
const WEEKS = 12;

export interface Place {
	day: string;
	taken_at: number;
	rank: number;
	count: number;
	login: string;
	name: string | null;
	avatar_url: string;
	country: string | null;
}

/** Feed readers ask often and the answer changes once a week, but reading it takes a row for each user and week. */
const KEEP = 60 * 60_000;
let kept: { at: number; places: Place[] } | undefined;
export const forgetFeed = () => void (kept = undefined);

/** The top 10 of the last weeks, newest first. The weekly email uses it too. */
export async function topWeeks(db: D1Database): Promise<Place[]> {
	if (kept && Date.now() - kept.at < KEEP) return kept.places;
	// The first day ever saved counts too, so that the feed is never empty and no entry changes its day.
	// CROSS JOIN keeps this order of tables. The other way round, it would read the whole history.
	const { results } = await db
		.prepare(
			`WITH weeks AS MATERIALIZED (
				SELECT day, taken_at FROM snapshots
				WHERE strftime('%w', day) = '1' OR day = (SELECT MIN(day) FROM snapshots)
				ORDER BY day DESC LIMIT ?
			)
			SELECT weeks.day, weeks.taken_at, saved.r_7d AS rank, saved.c_7d AS count, users.login, users.name, users.avatar_url, saved.country
			FROM weeks CROSS JOIN users CROSS JOIN rank_history AS saved
			WHERE saved.github_id = users.github_id AND saved.day = weeks.day AND saved.r_7d <= ? AND saved.c_7d > 0
			ORDER BY weeks.day DESC, rank, users.login`,
		)
		.bind(WEEKS, TOP)
		.all<Place>();
	kept = { at: Date.now(), places: results };
	return results;
}

/** XML has no place for most control characters, not even escaped, and one in a name would break the whole feed. */
const clean = (text: string) => text.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, "");

export async function feed(db: D1Database, origin: string): Promise<string> {
	const weeks = Map.groupBy(await topWeeks(db), (place) => place.day);
	const entries = await Promise.all(
		[...weeks].map(async ([date, places]) => ({
			date,
			title: `Top GitHub contributors, ${day(date, { day: "numeric", month: "long", year: "numeric" })}`,
			at: new Date(places[0]!.taken_at).toUTCString(),
			// HTML, which the feed then holds as escaped text.
			text: String(
				await html`<p>The most GitHub contributions in the 7 days up to this date:</p><ol>${places.map(({ rank, count, login, name, country }) => html`<li value="${rank}"><a href="${origin + userPath(login)}">${name ?? login}</a> (@${login}${country && `, ${countryName(country)}`}): ${plural(count, "contribution")}</li>`)}</ol><p><a href="${origin}/">See the leaderboard now</a></p>`,
			),
		})),
	);
	return clean(
		String(await html`${raw('<?xml version="1.0" encoding="UTF-8"?>')}
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
<title>${TITLE}</title>
<link>${origin}/</link>
<description>${DESCRIPTION}</description>
<language>en</language>
<atom:link href="${origin + FEED}" rel="self" type="application/rss+xml"/>
<image><url>${origin}/icons/logo.png</url><title>${TITLE}</title><link>${origin}/</link></image>
${entries[0] && html`<lastBuildDate>${entries[0].at}</lastBuildDate>
`}${entries.map(({ date, title, at, text }) => html`<item>
<title>${title}</title>
<link>${origin}/</link>
<guid isPermaLink="false">topcontributor-week-${date}</guid>
<pubDate>${at}</pubDate>
<description>${text}</description>
</item>
`)}</channel>
</rss>
`),
	);
}
