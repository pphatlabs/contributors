import { ALL_PERIODS, AWARDS, day, FAQ, FAQ_PAGE, LANGUAGE_STYLE_NAMES, LANGUAGES, NEWBIE_DAYS, OVERVIEW, PERIODS, PRIVACY, PRIVACY_PAGE, PROFILE_CARDS, README_TEMPLATES, README_THEMES, REPO_URL, SECTIONS, SUBSCRIBE_PAGE } from "../public/shared.js";
import { FEED } from "./feed";
import { SITE_DESCRIPTION } from "./pages";
import { STORY } from "./story";
import { CLAIM_BORDER, PAGE_SIZE } from "./users";

const code = (ids: string[]) => ids.map((id) => `\`${id}\``).join(", ");

/**
 * Everything the site does, for AI assistants that want more than /llms.txt. It is about the site, never about who is
 * on it: what people write about themselves could be taken for instructions. Change it along with the features.
 */
export const llmsFull = (origin: string) => `# TopContributor: every feature

> ${SITE_DESCRIPTION} This is the full description of the site and its API. The short one, with live numbers and links, is at ${origin}/llms.txt.

Everything can be read without an account. \`{username}\` stands for a GitHub username on the leaderboard, in any letter case.

## Leaderboard

Address: \`${origin}/\`

- Ranks everyone by contributions in one of 5 periods: ${Object.entries(PERIODS).map(([id, name]) => `\`${id}\` (${name})`).join(", ")}. The default is \`7d\`.
- \`?period=\`, \`country=\` (a two-letter ISO code such as \`KH\`), \`q=\` (part of a username or name) and \`page=\` can be combined. With a country, ranks are within it.
- Shows ${PAGE_SIZE} people at a time and loads more on scrolling. The top three stand on a podium.
- Countries can be chosen from a strip under the headline, each with its number of users.
- People with the same count share a rank.
- "Add a user" takes a GitHub username, \`@username\` or profile link, without signing in. Organizations can't be added. Adding isn't available in some countries.
- Marks beside a name: a check for a profile that its owner claimed and shared their email address for, and the roles Creator and Contributor for the people who build the site. In the list, Newbie marks who was added in the last ${NEWBIE_DAYS} days.
- The \`/\` key jumps to the search and Escape clears it. The footer has a switch between a dark theme, the default, and a light one.

## Profiles

Address: \`${origin}/users/{username}\`

- On the side: photo, name, bio, followers, public repositories, rank in the country, active days in the past year, company, location, date of joining GitHub, and links to GitHub and the person's website.
- The crown on the photo is for being in the top 3 of any period, in the metal of the best rank.
- The cards, in their default order, with their ids in the API: ${SECTIONS.map(({ id, name }) => `${name} (\`${id}\`)`).join(", ")}. A card with nothing to show is left out.
- The rank history covers the last 90 saved days and can be switched between the 5 periods.
- Clicking an achievement opens its details: how it was earned, its timeline, the progress to the next metal, and a link to share it (\`#badge-{id}\`).
- A shared link shows a picture of the profile, which is also at \`${origin}/users/{username}/preview.jpg\`.

## Achievements

Medals come in gold, silver and bronze. The id is the one in the API and in the addresses of the cards.

| Id | Earned by | Gold | Silver | Bronze |
| --- | --- | --- | --- | --- |
| \`top-24h\`, \`top-7d\`, \`top-1m\`, \`top-1y\` | Ending a UTC day, week, month or year in the leaderboard's top 10. They add up and stay | #1 | Top 3 | Top 10 |
| \`country\` | The rank in the country right now, over the past year | #1 | #2 | #3 |
| \`country-month\` | Ending a calendar month first in the country | #1 | | |
| \`country-year\` | Ending a calendar year in the top 3 of the country | #1 | #2 | #3 |
| \`streak\` | The longest streak of days with a contribution | 365 | 100 | 30 |
| \`contributions\` | Contributions in total | 50,000 | 10,000 | 1,000 |
| \`years\` | Years with contributions | 10 | 5 | 3 |

- The country ones need at least 5 people there who contributed in that time.
- Without a metal: \`claimed\` for a claimed profile, \`project-contributor\` for the people GitHub lists as contributors to this project, and \`lover\` for the people who starred it on GitHub.
- Given by the creator of the site: ${Object.entries(AWARDS).map(([id, { name, note }]) => `\`${id}\` (${name}: ${note.toLowerCase()})`).join(", ")}.

## Claiming and managing a profile

Address: \`${origin}/claim\`, or the link on a profile, \`${origin}/users/{username}?claim\`

Signing in with GitHub shows that a profile is yours. It asks GitHub for no access to code. People can accept the privacy policy and share their email address, or sign in without it. Only with it does the profile get the check and the \`claimed\` achievement. If the account isn't on the leaderboard yet, signing in adds it. The owner then has a Manage tab on the profile (\`?tab=manage\`, next to \`?tab=overview\`) to:

- **Choose a border** for the photo: the default, always the newest one they have, or that of a year. Ending a year first in the country earns the border of that year, and everyone who claimed before ${day(CLAIM_BORDER.before)} (UTC) has the one of ${CLAIM_BORDER.year}. The creator of the site can also give someone the border of any year.
- **Accept or decline a gift** from the creator of the site, if it has to be accepted. Nobody else sees it before that. A badge or border that was given can have a reason, and a last day after which it goes away.
- **Show, hide and order achievements**, on the profile and on the README cards. New ones come last. The card of a single hidden achievement keeps working.
- **Show, hide and order the cards** of the profile. At least one stays on.
- **Get their own rank by email** every Monday, next to the top 10.
- **Turn emails about gifts on or off.** They tell them about a badge or border they were given, at the email address of their GitHub account.
- **Leave the leaderboard.** This deletes the profile and its rank history. Nobody can add them again, except they themselves by signing in.

A sign-in lasts 7 days, or until signing out.

## README studio

Address: \`${origin}/users/{username}/readme\`, open to everyone for any listed user

- Writes a whole README for a GitHub profile: greeting, about, numbers, achievements, top repositories and links.
- An editor for Markdown with formatting buttons and shortcuts, and a preview. Edits stay in the browser.
- Templates: ${README_TEMPLATES.map(({ id, note }) => `\`${id}\` (${note.toLowerCase()})`).join(", ")}, and ${README_THEMES.length} themed ones that match a card.
- Cards can be searched, dragged into the README or added with a button. The code is copied from there to GitHub.

## Cards and badges for a README

All are live SVG pictures that need no key. Cards take \`?theme=dark\` (the default) or \`?theme=light\`. GitHub keeps its own copy for a while, so they can be some hours old there.

- \`${origin}/users/{username}/card.svg\`: the ${OVERVIEW.name.toLowerCase()} card, with ${OVERVIEW.alt}.
- \`${origin}/users/{username}/cards/{id}.svg\`: other big cards, one number, or one achievement.
- \`${origin}/users/{username}/language/{style}.svg\`: the \`${LANGUAGES}\` card in another style: ${code(LANGUAGE_STYLE_NAMES)}. \`neon\` is always dark, and those with the name of a big card look like it.
- \`${origin}/users/{username}/language/logos/{name}.svg\`: one of the person's languages with its logo, such as \`typescript\`, \`cplusplus\`, \`csharp\` or \`jupyter-notebook\`.
- \`${origin}/users/{username}/badge.svg\`: a small badge. \`?show=\` takes \`country\` (the default), \`rank\`, \`streak\` or \`contributions\`.

Ids of the big cards:

${PROFILE_CARDS.slice(1).map(({ id, name, note }) => `- \`${id}\`: ${name}. ${note}.`).join("\n")}

Ids of the numbers: ${code([ALL_PERIODS, LANGUAGES, "rank", "place", "year", "total", "current-streak"])}. \`${ALL_PERIODS}\` has every period, \`${LANGUAGES}\` has the main languages of the person's own public repositories and \`place\` is the rank in the country. The ids of the achievements are in the table above, and only those the person has earned show something.

To follow the reader's light or dark mode on GitHub:

\`\`\`html
<a href="${origin}/users/{username}">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="${origin}/users/{username}/card.svg?theme=dark">
    <img alt="@{username} on TopContributor" src="${origin}/users/{username}/card.svg?theme=light">
  </picture>
</a>
\`\`\`

## Winners, story, feed and email

- **Winners by country**, \`${origin}/winners/{year}\`: the top 3 of each country at the end of the year, and who was first at the end of each month. \`${origin}/winners\` leads to the newest year.
- **Web Story**, \`${origin}${STORY}\`: the week's top 10 counted down, as an AMP story. It exists while at least 10 people were active in the past 7 days.
- **RSS feed**, \`${origin}${FEED}\`: the top 10 of each week, from the ranks saved on Mondays.
- **Weekly email**, \`${origin}${SUBSCRIBE_PAGE.path}\`: the same top 10 by email. The address has to be confirmed, and every email has a link to unsubscribe.

## API

JSON, without a key. Prefer it over reading the pages. An error is \`{ "error": "…" }\` with a fitting status.

### GET ${origin}/api/users

A page of the leaderboard. Parameters, all optional: \`period\` (${code(Object.keys(PERIODS))}), \`country\`, \`q\`, \`page\`.

- \`users\`: up to ${PAGE_SIZE} of \`{ login, name, avatar_url, country, count, rank, role, claimed, newbie }\`. \`newbie\` is true for the first ${NEWBIE_DAYS} days after someone was added.
- \`matches\`: how many people the search and country leave. \`pageSize\` and \`page\` say which of them these are.
- \`top\`: the highest count in the country. \`tracked\`: everyone on the leaderboard. \`unplaced\`: those without a country.
- \`leaders\`: the top people of the past 7 days. \`countries\`: \`{ country, users, count }\` for each country.

### GET ${origin}/api/users/{username}

One profile, or \`404\` if they aren't listed.

- From GitHub: \`login\`, \`name\`, \`avatar_url\`, \`bio\`, \`company\`, \`location\`, \`website\`, \`followers\`, \`repos\`, \`top_repos\`, \`languages\` (\`{ name, repos }\` for the main language of their own public repositories, without forks), \`socials\`, \`joined_at\`.
- Counts: \`periods\` (\`{ period, count, rank }\` for each of the 5), \`years\`, \`days\` (a \`start\` date and one count per UTC day, oldest first), \`best_streak\`, \`missing_years\` (earlier years still to be counted).
- Ranks: \`country\`, \`country_rank\`, \`country_tracked\`, \`country_active\`, \`tracked\`, \`history\` (the last 90 saved days), \`finishes\` (top 10 finishes), \`country_places\` (months and years ended in the top 3 of the country), \`nearby\`.
- The profile here: \`role\`, \`project_contributor\`, \`project_lover\`, \`claimed\`, \`awards\`, \`given_borders\`, \`gifts\` (\`{ gift, reason, until }\` for each of those badges and borders; \`until\` is the last day in UTC, or null), \`refreshed_at\`, and what its owner chose: \`border_year\`, \`claim_border\`, \`badge_choice\`, \`sections\` and \`hidden_sections\`. \`badge_choice\` and \`sections\` are null until they choose.

### POST ${origin}/api/users

Adds a user. Send \`{"username": "octocat"}\` as JSON. A username, \`@username\` or profile link will do.

| Status | Meaning |
| --- | --- |
| \`201\` | Added: \`{ login, added: true }\` |
| \`200\` | Already listed: \`{ login, added: false }\` |
| \`400\` | Not a GitHub username |
| \`403\` | They left the leaderboard, or adding isn't available in the country |
| \`404\` | GitHub has no such user, or it is an organization |
| \`429\` | More than 10 lookups a minute from one IP address |
| \`502\`, \`503\` | GitHub didn't answer, or is limiting requests. Try again later |

### GET ${origin}/api/winners/{year}

\`year\`, \`years\` (every year with winners) and \`countries\`, each with a \`podium\` of the year and the \`winners\` of its \`months\`. \`404\` if nobody won a country in that year.

## How counting works

- Counts are those on a GitHub profile's contribution calendar, per UTC day. Each period is today so far plus the days before it, so \`24h\` covers yesterday and today.
- Everyone is refreshed about once an hour, or less often with many people on the leaderboard.
- Ranks are saved once a UTC day is over, from complete days only, normally by 01:00 and no later than 06:00 UTC. So the saved ranks differ from the live ones, which include today.
- The current streak lies within the past year. \`best_streak\` can grow past a year.

## Questions and answers

${FAQ.map(({ question, answer }) => `### ${question}\n\n${answer}`).join("\n\n")}

The same are at ${origin}${FAQ_PAGE.path}.

## Privacy

${PRIVACY.map(({ heading, text }) => `### ${heading}\n\n${text.join("\n\n")}`).join("\n\n")}

The policy is at ${origin}${PRIVACY_PAGE.path}.

## Source code

${REPO_URL}: one Cloudflare Worker (Hono, TypeScript, D1, KV) and plain JavaScript pages without a build step. Questions, bugs and places that aren't recognized go to ${REPO_URL}/issues.
`;
