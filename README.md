# contributors

[![TopContributor: GitHub contributors, ranked by their work. A profile on a computer and on a phone.](public/cover.png)](https://topcontributor.dev)

A leaderboard of GitHub users, ranked by their contributions over 24 hours, 7 days, 1 month, 1 year and all time. Anyone can add a user. One Cloudflare Worker serves the pages and the API, with a D1 database behind it.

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
2. `pnpm run deploy`. This creates the database and the KV namespace.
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
- Once a UTC day, everyone's rank and count in each period is saved in `rank_history`, as the day before ended: the 24h list counts only that day, and the others the days back to the same date a week, month or year before. So a Monday's 7 days are the week that ended, the 1st's month is the month, and 1 January's year is the year. Today doesn't count, so these aren't the leaderboard's numbers. The save waits until everyone was read from GitHub since midnight, normally by 01:00, as only then is their day complete, but no later than 06:00. If it fails, the next hour tries again. A user's page shows their last 90 days.
- A renamed account keeps its entry. A deleted one is removed at its next refresh, with its history.

## Pictures of profiles

A shared link to a profile shows a picture of that person's rank, contributions, streak and calendar, at `/users/:login/preview.jpg`. `src/card.ts` has its design, as HTML. Cloudflare's hosted browser (Browser Run) draws it, and KV keeps it.

- The schedule draws one picture every 10 minutes, so each is about a day old at most with up to 144 people. A profile without one gets it when it is first asked for.
- The free plan has 10 minutes of the browser a day and one picture every 10 seconds. If it refuses, the link shows the site's own picture, `public/preview.png`. The logs say how long each picture took (`picture drawn`).
- After a change to the design, raise `DESIGN`, so that every picture is drawn again.
- Previews don't draw any and always show the site's picture. `pnpm dev` draws them with a Chrome of its own.

## Badges

- A profile shows achievements in bronze, silver and gold, each with how near the next metal is: top 10 finishes, rank in the country, longest streak, contributions and years active. Claiming a profile and sharing the email address also adds an ungraded `Claimed profile` badge and the check beside the name (`VERIFIED` in `src/board.ts`). `badgesOf` in `public/shared.js` has the steps. Only what is earned shows, and owners can hide badges and order them on the Manage tab of their profile (`badges` in the table `claims`). That holds for the profile and the README cards, except that a card of a single badge keeps working, as it may be in a README already. The API still says what is hidden. The order of the cards on a profile is next to it, in `sections`, with a minus before each one that the owner hides (at least one stays), and the cards themselves are in `SECTIONS`. Contributions and years active only grow. The longest streak is kept in `best_streak`, as GitHub's calendar only covers the past year: a streak that fills the calendar keeps its start in `streak_since`, so it grows past a year. The rank in the country is the one now, and only counts in a country with at least 5 people who contributed in the past year, so it goes when they drop out of the top 3. Run `pnpm migrate` before the deploy that added `best_streak`: nobody can be added or refreshed without it. Streaks start from what the calendar shows then.
- Top 10 finishes are the exception: they add up and stay. Ending a day, a week, a month or a year (UTC) in the top 10 of the 24h, 7 days, 1 month or 1 year list adds one to that achievement, such as "Weekly top 10" earned 3 times. A badge earned more than once shows how often (`times` in `badgesOf`): in a pill beside its name on the profile and in the README studio, in a chip on its medal on the SVG cards, and after its name where there is no medal, as in the README's list. Clicking a badge on a profile opens a dialog (`badgeDetail` in `public/shared.js`, `#badge-<id>`) with how it was earned and its full timeline. The metal is for the best of those ranks. `finishesOf` in `src/history.ts` counts them from the ranks saved each day, so they start with the first day saved, and a day that wasn't saved doesn't count. Days saved before the save waited for complete days counted yesterday and today so far, so those finishes stay as they were.
- Ending a calendar month (UTC) first in your country gives "Monthly #1" (ribbon medal), and ending a year in its top 3 gives "Yearly #2" (trophy cup) with the metal for the best rank, contrasting with the live "Current #1" (pin) and the leaderboard's "Monthly top 10" (crown). The card's one line names the month when there is one, or the years ("Cambodia · 2026") when there are several, as the ×N pill has the count; the dialog lists every month. Second and third places in a month are saved too, but give no badge. A country counts in a month or year once at least 5 people in it contributed then. `saveRanks` in `src/history.ts` saves them in `country_places` with the ranks of the 1st, and of 1 January for the year, from the same counts, with the country people had then. A profile only shows those of the country it is in now, so someone who changes or clears their location on GitHub no longer shows where they were. The others stay saved, and show again if they come back. `node scripts/backfill-places.ts --remote` (or `--preview`, `--local`) filled in 2026 from the calendars, with everyone's country at the time it ran. It changes nothing when run again. Run `pnpm migrate` before the deploy that added the table: no profile can be read without it.
- The `Contributor` badge is earned automatically when GitHub lists a profile as a contributor to `pphatlabs/contributors`. The project contributor list refreshes about once an hour; the profile must be on the leaderboard for the badge to appear.
- The list marks people as `Newbie` for the first 3 days after they were added to the leaderboard (`NEWBIE_DAYS` in `public/shared.js`, from `added_at`). It is about the leaderboard, not the age of the GitHub account, and isn't an achievement, so profiles and cards don't show it.
- The `Lover` badge is earned by starring `pphatlabs/contributors` on GitHub, and goes when the star does. The stars are read in the same hourly run, and who has the badge is in the table `awards` as `lover`, which the creator can't give. Only the 300 newest stars are read. Past that, new ones still earn the badge, but taking a star back no longer removes it.
- The creator (`CREATOR` in `src/users.ts`), signed in at `/claim`, has a Give away tab (`?tab=give`) to give people badges such as Sponsor, and take them away. Which there are is in `AWARDS` in `public/shared.js`, and who has them in the table `awards`. Run `pnpm migrate` before the deploy: nobody can leave without that table.
- The creator can give people the profile border of a year there too, from 2008 on. It is in `awards` as `border-2025`, and in `given_borders` in the API. Its owner can choose it like an earned one. Until they choose, the newest border they have shows.
- Giving goes to one person, up to 50 by name, or everyone who is on the leaderboard then, with several badges and borders together, on optional terms. Who qualifies: a claimed profile, a country, and a number of contributions in the past year, checked once, when it is given. Who doesn't is skipped, and the creator sees why (`unfit` and `SKIPPED` in `public/shared.js`). The last day (UTC) is in `until`: after it the gift counts for nothing, and the hourly run deletes it. `reason` is public, in the badge's dialog and in `gifts` in the API. With `pending`, it waits on their Manage tab until they accept or decline it, and only they can see it. Giving something again changes its terms, but what someone already has doesn't wait again. Run `pnpm migrate` before the deploy that added these columns: nothing can be given or accepted without them.
- `/users/:login/card.svg` is a card for a GitHub profile README, drawn by `src/readme.ts`: the photo, the ranks, contributions, the current streak, the past 30 weeks and the best 5 achievements. `theme` is `dark` (the default) or `light`. `/users/:login/readme`, which the "Generate README" button on a profile opens, has a whole profile README to copy, written by `readmeCode` in `public/shared.js`: a greeting, "About me" from the bio, company, location, languages and the date they joined, the card in a `<picture>` that lets GitHub pick the version for its own mode, their numbers with the date they are from, their achievements, the 4 own repositories with the most stars and the links on the GitHub profile. The repositories and links come in the same GitHub query as the rest of the profile, are stored in `top_repos` and `socials`, and fill in as profiles refresh. Run `pnpm migrate` before the deploy that added them: nobody can be added or refreshed without those columns. Beside it are the big cards and cards of their achievements and numbers, to drag into it or add with a button, with a search through all of them. On its other side are templates to start from: a few layouts (`README_TEMPLATES`), and one for each themed card with headings to match (`README_THEMES`). The page is an editor that fills a wide window, with the Markdown or its preview. It opens on the preview. The edits stay in the browser, and `markdownView` in `public/shared.js` draws the preview from the Markdown, as elements and never as HTML. GitHub only shows images through its own proxy, which lets an SVG load nothing, so the photo is inside the card and the fonts are the reader's own.
- `/users/:login/cards/:id.svg` is one achievement or number as a card for a README, `contribution-stats` with every period, `languages` with the main languages of their own public repositories, or another layout of the big card: `activity`, with a graph of the past year, `projects`, with the top repositories, `neon`, which is dark in both, `cyberpunk`, `tactile`, `desk`, `glass`, `neubrutalism`, `blocks`, `bento`, `magazine`, `retro`, `chaos`, `product`, `radar`, `pixel`, `diagram`, `flow` or `isometric`, also in `dark` or `light`. Where a card moves, it starts from the whole picture, as some viewers show only that, and it stands still for who asked for less motion. The ids are in `badgesOf`, `statsOf` and `PROFILE_CARDS` in `public/shared.js`. They are in people's READMEs, so don't change them.
- `/users/:login/language/:style.svg` is the `languages` card in another style: `rings`, `neon`, which is dark in both themes, `icons`, with the look of [pphatdev/icons](https://github.com/pphatdev/icons), `logos`, or the id of a profile card in `LANGUAGE_STYLES`. In the code their ids start with `language-`. The first two were at `/cards/language-rings.svg` and `/cards/language-neon.svg`, which still work.
- `/users/:login/language/logos/:name.svg` is a small card of one of their languages, with its logo, such as `typescript`, `cplusplus` or `jupyter-notebook` (`languageSlug` in `public/shared.js`). The studio offers each, after the card with all the logos.
- The `languages` card and its other styles count repositories, not lines of code: the main language, as GitHub says, of each of the 100 that were pushed to last, without forks. They come in the same GitHub query, are stored in `languages`, and fill in as profiles refresh. Until then the studio doesn't offer them. They are on a tab of their own (`languageCards` in `public/shared.js`), and go into a README like the small ones. Each style is in `LANGUAGE_CARDS`. Those that match a profile card have a file each in `src/languages/`, a line in `src/languages/styles.ts` and one in `LANGUAGE_STYLES` in `public/shared.js`. The logos are in `src/languages/logos-data.ts`, which says where they are from and under which licenses. A language without one gets its first letter. Run `pnpm migrate` before the deploy that added the column: nobody can be added or refreshed without it.
- `/users/:login/badge.svg` is a smaller live badge, drawn by `src/badge.ts`. `show` is `country` (the default), `rank`, `streak` or `contributions`. READMEs from before the card still use it.
- GitHub keeps its own copy of both for a while, so they can be some hours old there.

## The Web Story

`/stories/top-contributors` is an AMP page, which Google can show in Search and Discover. It exists while at least 10 people were active in the past 7 days. If you change it, check it with `pnpm dlx amphtml-validator http://localhost:8787/stories/top-contributors`: Google leaves out a story that isn't valid AMP. Its Content-Security-Policy is its own, as AMP runs from `cdn.ampproject.org`.

## The weekly email

People subscribe at `/subscribe` or in the footer, and get the top 10 after they confirm their address. It is sent from the ranks saved on Monday, the same ones as in the RSS feed. [Resend](https://resend.com) delivers it, as Cloudflare's own email service doesn't allow newsletters.

1. Make a free Resend account, add the domain `topcontributor.dev` there and create the DNS records it asks for. For another domain, change `FROM` in `src/subscribers.ts`.
2. Make an API key that can only send, then `pnpm wrangler secret put RESEND_API_KEY`. Without it, the form says that the email couldn't be sent.
3. `pnpm migrate`

- The free plan sends 100 emails a day and 3,000 a month. `CONFIRMS` and `WEEKLY` in `src/subscribers.ts` split them: 25 a day for confirmations and 70 for the weekly email. Beyond 70 subscribers, the rest get it on the days after Monday, which works for up to 490.
- When the creator gives a badge or border, `giftMail` tells who accepted that, as nobody else’s address is known. These emails get what confirmations and the weekly email leave of the day: at least 5, and up to 75 when no weekly email is due. Beyond that, people get the gift without an email. The form has a switch for it, and says how many were sent.
- `welcomeMail` greets people once, when they first share their email address at the sign-in. It comes out of the same share of the day, and is left out when that is used up.
- Dots in the name of a Gmail address are removed, as Gmail ignores them: one inbox is one subscriber. Other providers don’t, so their addresses stay as they are.
- Leave click and open tracking off in Resend. The privacy policy doesn't mention any.
- Previews have no key, so they send nothing. Neither does `pnpm dev` without `RESEND_API_KEY` in `.dev.vars`: it prints the confirmation email in the terminal, with its link, and the email about a gift.
- The privacy policy is in `public/shared.js`. If what the site stores changes, change it too.

## Claiming a profile

People sign in with GitHub to show that a profile is theirs. The link on a profile leads to `/users/:login?claim`, which is about that profile, and signing in leads back to it. Its owner goes on to `/users/:login?tab=manage`, a tab of the profile next to `?tab=overview`, which is what the profile shows anyway. `/claim` is about whoever is signed in. The forms lead back there, and it sends owners on to their Manage tab. They can then get their own rank in the weekly email, or take themselves off the leaderboard. `src/claims.ts` has the details.

1. Make a GitHub OAuth app (Settings, Developer settings, OAuth Apps). Its callback URL is `https://topcontributor.dev/auth/github/callback`. Add `http://localhost:8787/auth/github/callback` as a second one for local work, or make another app for it.
2. `pnpm wrangler secret put GITHUB_CLIENT_ID` and `pnpm wrangler secret put GITHUB_CLIENT_SECRET`. For local work, put them in `.dev.vars`. Without them, the page says that signing in isn't available.
3. `pnpm migrate`, before the deploy: nobody can be added or refreshed without the new tables.

- `/login` starts the sign-in too. For local work without an OAuth app, put `DEV_LOGIN=` and a username that is in your local database in `.dev.vars`: `http://localhost:8787/login` and the sign-in buttons then sign you in as them and claim their profile. It only works on `localhost`. Take it out to try GitHub's own sign-in there.
- There are two ways to sign in. With "Accept", they accept the privacy policy, and GitHub is asked for `user:email`. Their main address then goes into `gift_mail`, for emails about gifts. Without it, GitHub is asked for no scope. The token is used once and not kept.
- The site can sign in with an OAuth App or a GitHub App, whose client ID starts with `Iv`. A GitHub App ignores the scope. It needs Permissions & events, Account permissions, "Email addresses: Read-only", and who signed in before has to approve that at GitHub. Without it, "Accept" can't get an address, and the log says `no email from GitHub`. GitHub then shows this permission to everyone who signs in, but the site only reads the address of who accepted.
- Who claimed their profile before sees an alert there until they accept or decline. After that, it is a setting on their Manage tab. An address is only there while they agree: turning it off deletes it and keeps the answer.
- The verified badge is only for who shares their address. Everyone else who signed in can manage their profile, but the site and the API (`claimed`) show it as not claimed. That also holds for who claimed before the address was asked for.
- With `DEV_LOGIN`, "Accept" still goes to GitHub, as only GitHub knows the address. The app there needs the callback URL of `localhost`.
- Who leaves is deleted. Only their account number stays, in `removed`, so that nobody can add them again. They can come back by signing in.
- To take someone off by hand, add their number to `removed` and delete them from `users`, `rank_history`, `country_places`, `claims`, `gift_mail` and `awards`.

## Banned countries

The secret `BANNED_COUNTRIES` lists countries that can view everything, but can't add accounts or have theirs added. This holds for the form and for signing in at `/claim`. Run `pnpm wrangler secret put BANNED_COUNTRIES` and enter two-letter codes with commas between them, like `AA,BB`. It is live at once, without a deploy. Without the secret, nobody is banned: `pnpm wrangler secret delete BANNED_COUNTRIES` lifts every ban.

- It is a secret so that the list isn't in this public repository. Cloudflare doesn't show it again, so to change it, enter the whole list anew.
- Nobody can add an account whose GitHub location is in a banned country, wherever the visitor is. `src/country.ts` works the country out, so an empty or unclear location gets through.
- A visitor in a banned country can't add anyone. That is the country Cloudflare gives for their IP address, so a VPN gets around this part. A visitor whose country isn't known can add accounts.
- Profiles that are already listed stay. Their owners can still sign in, claim them and leave, but not come back.
- Previews have a list of their own: `pnpm wrangler preview base-config secret put BANNED_COUNTRIES`. For local work, put it in `.dev.vars`.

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
| `GET /api/users/:login/claim` | The same, and whether this profile is claimed and theirs, for `/users/:login?claim` |
| `GET /api/users/:login` | Profile, count and rank in each period, daily counts for the past year, ranks on the last 90 saved days, who stands nearby |
| `POST /api/users` with `{"username": "octocat"}` | `201` if added, `200` if already listed, `403` if they left the leaderboard or if they or the visitor are in a banned country. 10 lookups a minute per IP address |

## Where things are

- `src/github.ts`: reads a user from GitHub.
- `src/board.ts`: everyone on the leaderboard, kept in memory.
- `src/users.ts`: lists, ranks, adding and refreshing.
- `src/history.ts`: saves everyone's rank once a day, and reads it back for a user's page.
- `src/index.ts`: the routes and the schedule.
- `src/api.ts`: the types of what the API answers.
- `src/pages.ts`: the pages without JavaScript, for search engines and link previews, and the sitemap.
- `src/feed.ts`: the RSS feed at `/rss.xml`, with one entry a week from the ranks saved on Mondays.
- `src/subscribers.ts`: subscribing, and sending the weekly email and the one about a gift. `src/mail.ts` is what the emails look like.
- `src/claims.ts`: signing in with GitHub, and what people can do with their own profile. `public/claim.js` is the page.
- `src/readme.ts`: the card for GitHub profile READMEs.
- `src/icon.ts`: the icon of someone's website, for the button on their profile. The Worker gets it from the website and the edge cache keeps it for a day.
- `src/languages/`: the languages card in the style of each profile card. `src/draw.ts` has what it shares with `src/readme.ts`.
- `src/badge.ts`: the smaller badge for READMEs.
- `src/card.ts`: the picture that a shared link to a profile shows.
- `src/story.ts`: the Web Story at `/stories/top-contributors`, the week's top 10 counted down, for Google. `scripts/story.html` draws its pictures and says how.
- `public/faq.js`: the FAQ at `/faq`. Its questions are in `public/shared.js`. `/llms.txt`, which tells AI assistants about the site, repeats them, so a change to how counting works needs a change there.
- `src/llms-full.ts`: `/llms-full.txt`, which tells AI assistants about every feature and the whole API. A new feature, or a new field in the API, needs a line there.
- `public/mail.js`: the pages at `/subscribe`, `/unsubscribe` and `/privacy`.
- `public/`: the pages. Plain JavaScript modules, no build step. Their types are in JSDoc comments, and `tsconfig.public.json` checks them.
- Visits are counted by Cloudflare Web Analytics, set up in the Cloudflare dashboard for `topcontributor.dev`. Cloudflare adds its script to each page, so it isn't in the code. The Content-Security-Policy in `public/_headers` allows `static.cloudflareinsights.com`, and it reports to the site's own `/cdn-cgi/rum`. A rule there leaves out `/stories/*`: an added script would make the Web Story invalid AMP. Previews aren't counted. The privacy policy (`PRIVACY` in `public/shared.js`) says what it records.
- `public/theme.js`: the light and dark themes, switched by the button in the footer and kept in the browser. Dark is the default. The colors are tokens at the top of `public/style.css`, and the light ones are under `[data-theme="light"]`.
- `public/shared.js`: what the Worker and the browser both need: titles, descriptions and other text, periods, addresses, dates and the streak.
- `public/countries.js`: the strip of countries that glides under the headline and filters the list.
- `public/ranks.js`: the rank history on a user's page.
- `public/fields.js`: the form fields that the browser has no good one for: people, a country, a day and a number in steps.
- `public/readme.js`: the editor and preview of the profile README, at `/users/:login/readme`. `public/editor.js` has what its buttons, Enter and colors do to the text.
- `public/newyear.js`: the popup that counts down to 2027, to midnight in the visitor's own time zone, with `public/newyear.css`. Its photo is a landmark of the country the visitor is in, from `countries/` in [pphatdev/assets](https://github.com/pphatdev/assets). A country without a photo has its flag there, and Angkor Wat is for Cambodia and for when the country isn't known. If GitHub can't be reached, it is the flag, or `public/angkor-wat.webp`. It names that country next to its flag, whether it has a photo or not, unless the device's time zone isn't one that the country has. Then it takes the country of the time zone, from `public/new-year/zones.json`. Cloudflare works out the country and `/api/country` passes it on. All of the photos are in the public domain or CC0. It only loads from 25 December 2026 to 1 January 2027, set by `NEW_YEAR` in `public/shared.js`, and can be deleted after that.
- `public/globe.js`: the globe behind the headline. Its dots are in `public/land.js`, made by `scripts/make-land.mjs`.

## Credits

Flags are from [Twemoji](https://github.com/jdecked/twemoji) (CC BY 4.0), as a font made by [country-flag-emoji-polyfill](https://github.com/talkjs/country-flag-emoji-polyfill). The other fonts are Inter, Instrument Serif and Kantumruy Pro (SIL Open Font License). The globe's land is from [Natural Earth](https://www.naturalearthdata.com) (public domain).
