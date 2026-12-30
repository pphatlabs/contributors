# contributors

A leaderboard of GitHub users, ranked by their contributions over 24 hours, 7 days, 1 month, 1 year and all time. Anyone can add a user. One Cloudflare Worker serves the pages and the API, with a D1 database behind it.

## Screenshots

The live site is at [topcontributor.dev](https://topcontributor.dev).

<table>
<tr>
<td align="center" valign="top"><a href="public/screenshots/home-desktop.webp"><img src="public/screenshots/home-desktop.webp" alt="Leaderboard, on a computer" width="270"></a><br>Leaderboard</td>
<td align="center" valign="top"><a href="public/screenshots/profile-desktop.webp"><img src="public/screenshots/profile-desktop.webp" alt="Profile, on a computer" width="270"></a><br>Profile</td>
<td align="center" valign="top"><a href="public/screenshots/claim-signed-in-desktop.webp"><img src="public/screenshots/claim-signed-in-desktop.webp" alt="Your own profile, on a computer" width="270"></a><br>Your own profile</td>
</tr>
</table>

<details>
<summary>The other pages</summary>

<table>
<tr>
<td align="center" valign="top"><a href="public/screenshots/country-desktop.webp"><img src="public/screenshots/country-desktop.webp" alt="One country, on a computer" width="270"></a><br>One country</td>
<td align="center" valign="top"><a href="public/screenshots/faq-desktop.webp"><img src="public/screenshots/faq-desktop.webp" alt="FAQ, on a computer" width="270"></a><br>FAQ</td>
<td align="center" valign="top"><a href="public/screenshots/privacy-desktop.webp"><img src="public/screenshots/privacy-desktop.webp" alt="Privacy policy, on a computer" width="270"></a><br>Privacy policy</td>
</tr>
<tr>
<td align="center" valign="top"><a href="public/screenshots/subscribe-desktop.webp"><img src="public/screenshots/subscribe-desktop.webp" alt="Weekly email, on a computer" width="270"></a><br>Weekly email</td>
<td align="center" valign="top"><a href="public/screenshots/subscribe-confirm-desktop.webp"><img src="public/screenshots/subscribe-confirm-desktop.webp" alt="Confirming an address, on a computer" width="270"></a><br>Confirming an address</td>
<td align="center" valign="top"><a href="public/screenshots/unsubscribe-desktop.webp"><img src="public/screenshots/unsubscribe-desktop.webp" alt="Unsubscribing, on a computer" width="270"></a><br>Unsubscribing</td>
</tr>
<tr>
<td align="center" valign="top"><a href="public/screenshots/claim-desktop.webp"><img src="public/screenshots/claim-desktop.webp" alt="Claiming a profile, on a computer" width="270"></a><br>Claiming a profile</td>
<td align="center" valign="top"><a href="public/screenshots/claim-email-desktop.webp"><img src="public/screenshots/claim-email-desktop.webp" alt="Confirming a rank by email, on a computer" width="270"></a><br>Confirming a rank by email</td>
<td align="center" valign="top"><a href="public/screenshots/story-desktop.webp"><img src="public/screenshots/story-desktop.webp" alt="Web Story, on a computer" width="270"></a><br>Web Story</td>
</tr>
<tr>
<td align="center" valign="top"><a href="public/screenshots/not-found-desktop.webp"><img src="public/screenshots/not-found-desktop.webp" alt="Page not found, on a computer" width="270"></a><br>Page not found</td>
</tr>
</table>

</details>

<details>
<summary>On a phone</summary>

<table>
<tr>
<td align="center" valign="top"><a href="public/screenshots/home-mobile.webp"><img src="public/screenshots/home-mobile.webp" alt="Leaderboard, on a phone" width="190"></a><br>Leaderboard</td>
<td align="center" valign="top"><a href="public/screenshots/profile-mobile.webp"><img src="public/screenshots/profile-mobile.webp" alt="Profile, on a phone" width="190"></a><br>Profile</td>
<td align="center" valign="top"><a href="public/screenshots/claim-signed-in-mobile.webp"><img src="public/screenshots/claim-signed-in-mobile.webp" alt="Your own profile, on a phone" width="190"></a><br>Your own profile</td>
<td align="center" valign="top"><a href="public/screenshots/country-mobile.webp"><img src="public/screenshots/country-mobile.webp" alt="One country, on a phone" width="190"></a><br>One country</td>
</tr>
<tr>
<td align="center" valign="top"><a href="public/screenshots/faq-mobile.webp"><img src="public/screenshots/faq-mobile.webp" alt="FAQ, on a phone" width="190"></a><br>FAQ</td>
<td align="center" valign="top"><a href="public/screenshots/privacy-mobile.webp"><img src="public/screenshots/privacy-mobile.webp" alt="Privacy policy, on a phone" width="190"></a><br>Privacy policy</td>
<td align="center" valign="top"><a href="public/screenshots/subscribe-mobile.webp"><img src="public/screenshots/subscribe-mobile.webp" alt="Weekly email, on a phone" width="190"></a><br>Weekly email</td>
<td align="center" valign="top"><a href="public/screenshots/subscribe-confirm-mobile.webp"><img src="public/screenshots/subscribe-confirm-mobile.webp" alt="Confirming an address, on a phone" width="190"></a><br>Confirming an address</td>
</tr>
<tr>
<td align="center" valign="top"><a href="public/screenshots/unsubscribe-mobile.webp"><img src="public/screenshots/unsubscribe-mobile.webp" alt="Unsubscribing, on a phone" width="190"></a><br>Unsubscribing</td>
<td align="center" valign="top"><a href="public/screenshots/claim-mobile.webp"><img src="public/screenshots/claim-mobile.webp" alt="Claiming a profile, on a phone" width="190"></a><br>Claiming a profile</td>
<td align="center" valign="top"><a href="public/screenshots/claim-email-mobile.webp"><img src="public/screenshots/claim-email-mobile.webp" alt="Confirming a rank by email, on a phone" width="190"></a><br>Confirming a rank by email</td>
<td align="center" valign="top"><a href="public/screenshots/story-mobile.webp"><img src="public/screenshots/story-mobile.webp" alt="Web Story, on a phone" width="190"></a><br>Web Story</td>
</tr>
<tr>
<td align="center" valign="top"><a href="public/screenshots/not-found-mobile.webp"><img src="public/screenshots/not-found-mobile.webp" alt="Page not found, on a phone" width="190"></a><br>Page not found</td>
</tr>
</table>

</details>

They are in `public/screenshots/`, from 30 December 2026. They show people on the leaderboard, so replace them if one of those people leaves it.

## Commands

| Command | What it does |
| --- | --- |
| `pnpm dev` | Migrate the local database and start the dev server |
| `pnpm typecheck` | Generate the binding types, then run TypeScript on the Worker and on the scripts in `public/` |
| `pnpm test` | Tests, in the Workers runtime, with GitHub replaced by a stand-in |
| `pnpm run deploy` | Deploy to Cloudflare |
| `pnpm migrate` | Migrate the deployed database |
| `pnpm preview` | Deploy the current branch to its own preview address |
| `pnpm migrate:preview` | Migrate the database the previews share |

For local work, copy `.dev.vars.example` to `.dev.vars` and fill in `GITHUB_TOKEN`. To run the scheduled refresh by hand, open `http://localhost:8787/cdn-cgi/handler/scheduled`.

## Before a push

`pnpm install` turns on `.githooks/pre-push`. It runs the typecheck, the tests and a dry-run deploy, as CI does, and stops the push if one fails. It also refuses a push straight to `main`, which would go live: open a pull request instead. The checks read the files as they are on disk, including changes you haven't committed. To skip the hook in an emergency, use `git push --no-verify`. Coding agents also follow `AGENTS.md`.

## First deploy

1. Make a GitHub token. It only reads public data, so a fine-grained token with no extra permissions is enough.
2. `pnpm run deploy`. This creates the database.
3. `pnpm migrate`
4. `pnpm wrangler secret put GITHUB_TOKEN`

Canonical links and the sitemap use the address a page was asked for at. The live site is at `topcontributor.dev`, and `src/index.ts` redirects its old address, `contributors.sophat.workers.dev`, there. That needs `workers_dev` to stay on. With another domain of your own, set `workers_dev` to `false` in `wrangler.jsonc`, so that search engines don't find the site twice. Then give them `/sitemap.xml`.

## Previews

Workers Builds deploys `main` to the live site and every other branch to a preview, and posts the preview's address on the pull request. The settings are under `previews` in `wrangler.jsonc`.

- All previews share one database, `contributors-preview`. What you add there never reaches the live site.
- The build doesn't migrate it. If your branch adds a migration, run `pnpm migrate:preview` before you push.
- Previews have no schedule, so their counts stay as they are.
- Adding a user needs a token: `pnpm wrangler preview base-config secret put GITHUB_TOKEN`. Only previews created after that get it. For an existing one, use `pnpm wrangler preview secret put GITHUB_TOKEN --name <preview>`.
- Anyone with the address can open a preview. Search engines are told not to list them.

## How counting works

- Counts are the ones on a GitHub profile's contribution calendar. They include private contributions only if the user shows them on their profile.
- GitHub reports contributions per UTC day, not per hour. Each period is today so far plus the days before it, so "24h" covers yesterday and today.
- "Total" adds up the years GitHub lists for the user. Commits dated before the account existed aren't in it.
- Every 5 minutes the Worker refreshes up to 20 users, those checked longest ago, and nobody more than about once an hour. That is up to 240 users an hour. With more users than that, counts can be over an hour old. `BATCH` in `src/users.ts` sets the number. Each user takes up to two requests, and Cloudflare's free plan allows 50 per run.
- The two latest years are read on every refresh. Earlier years are read once and kept, because GitHub refuses to answer for many years at once on very active accounts.
- A user's country is worked out from their GitHub location by `src/country.ts`. If the text doesn't say, they have none. To teach it a place, add it there; users move at their next refresh.
- `REPO` and `CREATOR` in `src/users.ts` say who gets the Creator and Contributor badges. The contributors are read from GitHub once an hour, so a new one gets the badge within the hour.
- Once a UTC day, normally at midnight, everyone's rank and count in each period is saved in `rank_history`. If that fails, the next hour tries again. A user's page shows their last 90 days.
- A renamed account keeps its entry. A deleted one is removed at its next refresh, with its history.

## The Web Story

`/stories/top-contributors` is an AMP page, which Google can show in Search and Discover. It exists while at least 10 people were active in the past 7 days. If you change it, check it with `pnpm dlx amphtml-validator http://localhost:8787/stories/top-contributors`: Google leaves out a story that isn't valid AMP. Its Content-Security-Policy is its own, as AMP runs from `cdn.ampproject.org`.

## The weekly email

People subscribe at `/subscribe` or in the footer, and get the top 10 after they confirm their address. It is sent from the ranks saved on Monday, the same ones as in the RSS feed. [Resend](https://resend.com) delivers it, as Cloudflare's own email service doesn't allow newsletters.

1. Make a free Resend account, add the domain `topcontributor.dev` there and create the DNS records it asks for. For another domain, change `FROM` in `src/subscribers.ts`.
2. Make an API key that can only send, then `pnpm wrangler secret put RESEND_API_KEY`. Without it, the form says that the email couldn't be sent.
3. `pnpm migrate`

- The free plan sends 100 emails a day and 3,000 a month. `CONFIRMS` and `WEEKLY` in `src/subscribers.ts` split them: 25 a day for confirmations and 70 for the weekly email. Beyond 70 subscribers, the rest get it on the days after Monday, which works for up to 490.
- Leave click and open tracking off in Resend. The privacy policy doesn't mention any.
- Previews have no key, so they send nothing. Neither does `pnpm dev` without `RESEND_API_KEY` in `.dev.vars`: it prints the confirmation email in the terminal, with its link.
- The privacy policy is in `public/shared.js`. If what the site stores changes, change it too.

## Claiming a profile

People sign in with GitHub at `/claim` to show that a profile is theirs. They can then get their own rank in the weekly email, or take themselves off the leaderboard. `src/claims.ts` has the details.

1. Make a GitHub OAuth app (Settings, Developer settings, OAuth Apps). Its callback URL is `https://topcontributor.dev/auth/github/callback`. Add `http://localhost:8787/auth/github/callback` as a second one for local work, or make another app for it.
2. `pnpm wrangler secret put GITHUB_CLIENT_ID` and `pnpm wrangler secret put GITHUB_CLIENT_SECRET`. For local work, put them in `.dev.vars`. Without them, the page says that signing in isn't available.
3. `pnpm migrate`, before the deploy: nobody can be added or refreshed without the new tables.

- It asks GitHub for no scope, uses the token once to read who signed in, and doesn't keep it.
- Who leaves is deleted. Only their account number stays, in `removed`, so that nobody can add them again. They can come back by signing in.
- To take someone off by hand, add their number to `removed` and delete them from `users`, `rank_history` and `claims`.

## Staying within D1's free plan

The free plan allows 5 million rows read and 100,000 rows written a day, and D1 refuses to answer beyond that.

- `src/board.ts` reads everyone at once and keeps them in memory for 2 minutes. Lists, searches, ranks and the sitemap come from there, so they cost nothing in between. A new user can take that long to show up in the list for others.
- If D1 stops answering, the lists keep showing what was read last, for as long as that copy of the Worker lives.
- To see what is used: `pnpm wrangler d1 info contributors`.

## API

| Request | Answer |
| --- | --- |
| `GET /api/users?period=7d&country=KH&q=&page=1` | 25 users per page, and the list of countries. `period` is `24h`, `7d`, `1m`, `1y` or `total`. With `country`, ranks are within it |
| `GET /api/claim` | Who is signed in, for the page at `/claim` |
| `GET /api/users/:login` | Profile, count and rank in each period, daily counts for the past year, ranks on the last 90 saved days, who stands nearby |
| `POST /api/users` with `{"username": "octocat"}` | `201` if added, `200` if already listed, `403` if they left the leaderboard. 10 lookups a minute per IP address |

## Where things are

- `src/github.ts`: reads a user from GitHub.
- `src/board.ts`: everyone on the leaderboard, kept in memory.
- `src/users.ts`: lists, ranks, adding and refreshing.
- `src/history.ts`: saves everyone's rank once a day, and reads it back for a user's page.
- `src/index.ts`: the routes and the schedule.
- `src/api.ts`: the types of what the API answers.
- `src/pages.ts`: the pages without JavaScript, for search engines and link previews, and the sitemap.
- `src/feed.ts`: the RSS feed at `/rss.xml`, with one entry a week from the ranks saved on Mondays.
- `src/subscribers.ts`: subscribing, and sending the weekly email. `src/mail.ts` is what the emails look like.
- `src/claims.ts`: signing in with GitHub, and what people can do with their own profile. `public/claim.js` is the page.
- `src/story.ts`: the Web Story at `/stories/top-contributors`, the week's top 10 counted down, for Google. `scripts/story.html` draws its pictures and says how.
- `public/faq.js`: the FAQ at `/faq`. Its questions are in `public/shared.js`. `/llms.txt`, which tells AI assistants about the site, repeats them, so a change to how counting works needs a change there.
- `public/mail.js`: the pages at `/subscribe`, `/unsubscribe` and `/privacy`.
- `public/`: the pages. Plain JavaScript modules, no build step. Their types are in JSDoc comments, and `tsconfig.public.json` checks them.
- `public/shared.js`: what the Worker and the browser both need: titles, descriptions and other text, periods, addresses, dates and the streak.
- `public/countries.js`: the strip of countries that glides under the headline and filters the list.
- `public/ranks.js`: the rank history on a user's page.
- `public/globe.js`: the globe behind the headline. Its dots are in `public/land.js`, made by `scripts/make-land.mjs`.

## Credits

Flags are from [Twemoji](https://github.com/jdecked/twemoji) (CC BY 4.0), as a font made by [country-flag-emoji-polyfill](https://github.com/talkjs/country-flag-emoji-polyfill). The other fonts are Inter, Instrument Serif and Kantumruy Pro (SIL Open Font License). The globe's land is from [Natural Earth](https://www.naturalearthdata.com) (public domain).
