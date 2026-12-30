# AGENTS.md

`README.md` says what this project is, its commands and how the code is laid out.

## Before a push

- A push to `main` deploys the live site at once, without waiting for CI. Work on a branch and open a pull request: every other branch gets a preview.
- `.githooks/pre-push` runs the typecheck, the tests and a dry-run deploy. If `git config core.hooksPath` doesn't print `.githooks`, run `pnpm install` first.
- If the branch adds a file to `migrations/`, its preview needs `pnpm migrate:preview` and the live site needs `pnpm migrate`. Both change remote databases, so ask the user before running either.
- Every page is drawn twice: `src/pages.ts` is what search engines read, and the scripts in `public/` redraw it. Put text and helpers that both need in `public/shared.js`, which must run in the Worker and in the browser. If the markup changed, change it on both sides.
- If `src/story.ts` changed, run the AMP check in `README.md`. The tests don't cover all of AMP's rules.
- `.dev.vars` holds a token. Never commit it.
