import { Hono, type Context } from "hono";
import { bodyLimit } from "hono/body-limit";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { csrf } from "hono/csrf";
import { HTTPException } from "hono/http-exception";
import { asksToClaim, BANNED, claimPath, DEFAULT_PERIOD, GIVE_LIMIT, HOME, LANGUAGE_LOGO, isGift, isPeriod, ownTab, PROFILE_CARDS, REASON_LIMIT, tabPath, winnersPath } from "../public/shared.js";
import type { Account, MailProblem, UserDetail } from "./api";
import { badge } from "./badge";
import { cardOf, forgetCard, redrawCard } from "./card";
import { accountOf, answerGift, answerGiftMail, asksForEmail, claimOf, comeBack, devSignIn, finishSignIn, forgetEnded, giveAway, leave, linkEmail, ownsClaimedProfile, resetChoice, SESSION_DAYS, sessionOf, setBadges, setProfileBorder, setSections, signOut, startSignIn, takeAway, takeFromAll, unlinkEmail } from "./claims";
import { isBanned, isCountry, offsetsOf } from "./country";
import { FEED, feed } from "./feed";
import { NotFound, RateLimited } from "./github";
import { llmsFull } from "./llms-full";
import { saveRanks, winnerYears, winnersOf } from "./history";
import { siteIcon } from "./icon";
import type { Receiver } from "./mail";
import { claimPage, faqPage, listPage, llms, mailPage, notFound, originOf, privacyPage, readmePage, send, sitemap, userPage, winnersPage } from "./pages";
import { isTheme, readmeCard, smallCard } from "./readme";
import { STORY, story } from "./story";
import { confirm, confirmLink, parseEmail, sendWeekly, subscribe, tellOfGifts, unsubscribe, welcome } from "./subscribers";
import { addUser, Banned, CREATOR, dayOf, findUser, getUser, listUsers, parseLogin, refreshUsers, Removed } from "./users";

const app = new Hono<{ Bindings: Env }>();

/** Where the site was. It is at HOME now. Search engines would count them as two sites. */
const OLD_HOST = "contributors.sophat.workers.dev";

// Not the API: a page still open at the old address may only ask its own.
app.use(async (c, next) => {
	const { hostname, pathname, search } = new URL(c.req.url);
	if (hostname !== OLD_HOST || pathname.startsWith("/api/")) return next();
	return c.redirect(HOME + pathname + search, 301);
});

// Not robots.txt, which would keep search engines from drawing the pages that ask for it.
app.use(async (c, next) => {
	await next();
	if (c.env.PREVIEW || c.req.path.startsWith("/api/")) c.header("X-Robots-Tag", "noindex");
});

/** Whether the visitor is in a country that can't add accounts. Cloudflare knows the country from the IP address, and it isn't kept. */
const banned = (c: Context<{ Bindings: Env }>) => isBanned(c.env.BANNED_COUNTRIES, c.req.raw.cf?.country);

app.get("/api/users", async (c) => {
	const period = c.req.query("period") ?? DEFAULT_PERIOD;
	if (!isPeriod(period)) return c.json({ error: "The period must be 24h, 7d, 1m, 1y or total." }, 400);
	const page = Number(c.req.query("page") ?? 1);
	if (!Number.isInteger(page) || page < 1 || page > 1_000_000) return c.json({ error: "The page must be a whole number from 1." }, 400);
	const search = (c.req.query("q") ?? "").trim().slice(0, 100);
	const country = (c.req.query("country") ?? "").toUpperCase();
	if (country && !isCountry(country)) return c.json({ error: "The country must be a two-letter code, like KH." }, 400);
	return c.json(await listUsers(c.env.DB, { period, search, page, country }));
});

app.get("/api/users/:login", async (c) => {
	const login = c.req.param("login");
	const [user, session] = await Promise.all([getUser(c.env.DB, login), signedIn(c)]);
	if (!user) return c.json({ error: "This user isn't on the leaderboard." }, 404);
	if (ownsClaimedProfile(session, login)) return c.json({ ...user, profile_owner: true, ask_email: asksForEmail(c.env, session!) }, 200, { "Cache-Control": "private, no-store" });
	return c.json(user);
});

app.post("/api/users", bodyLimit({ maxSize: 1024 }), async (c) => {
	const body = await c.req.json<{ username?: unknown } | null>().catch(() => null);
	const login = parseLogin(body?.username);
	if (!login) return c.json({ error: "Enter a GitHub username, like octocat." }, 400);

	const existing = await findUser(c.env.DB, login);
	if (existing) return c.json({ login: existing.login, added: false });
	if (banned(c)) return c.json({ error: BANNED }, 403);

	const { success } = await c.env.SUBMIT_LIMIT.limit({ key: c.req.header("CF-Connecting-IP") ?? "unknown" });
	if (!success) return c.json({ error: "That's a lot of users at once. Wait a minute, then try again." }, 429);

	try {
		return c.json({ login: await addUser(c.env, login), added: true }, 201);
	} catch (error) {
		if (error instanceof Banned) return c.json({ error: "This account can’t be added." }, 403);
		if (error instanceof Removed) return c.json({ error: `${login} asked not to be on the leaderboard.` }, 403);
		if (error instanceof NotFound) return c.json({ error: `GitHub has no user called ${login}. Organizations can't be added.` }, 404);
		console.error(JSON.stringify({ message: "submit failed", login, error: String(error) }));
		if (error instanceof RateLimited) return c.json({ error: "GitHub is limiting our requests. Try again in a few minutes." }, 503);
		return c.json({ error: "GitHub didn't answer. Try again in a moment." }, 502);
	}
});

/** Sent only to this site, only over HTTPS (or to localhost), and out of reach of scripts. */
const COOKIE = { prefix: "host", path: "/", secure: true, httpOnly: true, sameSite: "Lax" } as const;
const signedIn = (c: Context<{ Bindings: Env }>) => sessionOf(c.env.DB, getCookie(c, "session", "host"));

app.get("/api/claim", async (c) => c.json(await accountOf(c.env, await signedIn(c)), 200, { "Cache-Control": "private, no-store" }));

app.get("/api/users/:login/claim", async (c) => {
	const account = await claimOf(c.env, await signedIn(c), c.req.param("login"));
	return account ? c.json(account, 200, { "Cache-Control": "private, no-store" }) : c.json({ error: "This user isn't on the leaderboard." }, 404);
});

// Where the visitor is, for public/newyear.js. Any country or territory, also those that nobody on the leaderboard can have. Cloudflare knows it from the IP address, and it isn't kept. This can go together with the popup.
app.get("/api/country", (c) => {
	const { country, timezone } = c.req.raw.cf ?? {};
	const known = typeof country === "string" && /^[A-Z]{2}$/.test(country) && country !== "XX" ? country : null;
	return c.json({ country: known, offsets: known ? offsetsOf(known, typeof timezone === "string" ? timezone : undefined, new Date("2027-01-01T00:00:00Z")) : [] }, 200, { "Cache-Control": "private, no-store" });
});

app.get("/api/winners/:year", async (c) => {
	const winners = await winnersOf(c.env.DB, c.req.param("year"));
	return winners ? c.json(winners) : c.json({ error: "Nobody won a country in that year." }, 404);
});

app.all("/api/*", (c) => c.json({ error: "Not found." }, 404));

app.get("/", async (c) => send(c.env.ASSETS, c.req.url, await listPage(c.env.DB, new URL(c.req.url).searchParams)));
app.on("GET", ["/users/:login", "/users/:login/"], async (c) => {
	const login = c.req.param("login")!;
	const url = new URL(c.req.url);
	const segment = url.pathname.split("/")[2]!;
	const page = async (user: UserDetail | null, owner: boolean, account: Account | null = null) => send(c.env.ASSETS, c.req.url, await userPage(user, login, segment, owner, account, url.searchParams));
	if (!asksToClaim(url.searchParams)) {
		const [user, session] = await Promise.all([getUser(c.env.DB, login), signedIn(c)]);
		const owner = ownsClaimedProfile(session, login);
		return page(user && owner ? { ...user, ask_email: asksForEmail(c.env, session!) } : user, owner);
	}
	const session = await signedIn(c);
	if (ownsClaimedProfile(session, login)) {
		if (url.searchParams.has("claim")) return c.redirect(tabPath(session!.listed!, "manage", url.searchParams), 303);
		const [user, account] = await Promise.all([getUser(c.env.DB, login), claimOf(c.env, session, login)]);
		return page(user, true, account);
	}
	const account = await claimOf(c.env, session, login);
	// If nobody has that name, the profile's page says so.
	return account ? send(c.env.ASSETS, c.req.url, claimPage(account, url.searchParams, `/users/${segment}/claim`)) : page(null, false);
});
app.on("GET", ["/users/:login/readme", "/users/:login/readme/"], async (c) => send(c.env.ASSETS, c.req.url, await readmePage(c.env.DB, c.req.param("login")!, new URL(c.req.url).pathname.split("/")[2]!)));
// Without a picture of their own, the site's.
app.get("/users/:login/preview.jpg", async (c) => {
	const picture = await cardOf(c.env, c.req.param("login"), originOf(c.req.url));
	return picture ? c.body(picture, 200, { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=3600" }) : c.redirect("/preview.png", 302);
});
app.get("/users/:login/badge.svg", async (c) =>
	c.body(await badge(c.env.DB, c.req.param("login"), c.req.query("show") ?? ""), 200, {
		"Content-Type": "image/svg+xml; charset=utf-8",
		"Cache-Control": "public, max-age=3600",
		"Content-Security-Policy": "default-src 'none'",
		"X-Content-Type-Options": "nosniff",
	}),
);
// The card for a GitHub profile README. Its photo is inside it and its style is its own, and it may load nothing else.
app.get("/users/:login/card.svg", async (c) => {
	const theme = c.req.query("theme") ?? "dark";
	return c.body(await readmeCard(c.env.DB, c.req.param("login"), isTheme(theme) ? theme : "dark"), 200, {
		"Content-Type": "image/svg+xml; charset=utf-8",
		"Cache-Control": "public, max-age=3600",
		"Content-Security-Policy": "default-src 'none'; img-src data:; style-src 'unsafe-inline'",
		"X-Content-Type-Options": "nosniff",
	});
});
/** A card by its id, which is in badgesOf, statsOf, PROFILE_CARDS or LANGUAGE_CARDS. */
const sendCard = async (c: Context<{ Bindings: Env }>, login: string, id: string) => {
	const theme = c.req.query("theme") ?? "dark";
	return c.body(await smallCard(c.env.DB, login, id, isTheme(theme) ? theme : "dark"), 200, {
		"Content-Type": "image/svg+xml; charset=utf-8",
		"Cache-Control": "public, max-age=3600",
		"Content-Security-Policy": `default-src 'none'; ${PROFILE_CARDS.some((card) => card.id === id) ? "img-src data:; " : ""}style-src 'unsafe-inline'`,
		"X-Content-Type-Options": "nosniff",
	});
};
// One of someone's achievements or numbers, for the same place, or the big card in another layout.
// The rings and neon languages cards were here at first, as language-rings and language-neon, and READMEs may still ask for them.
app.get("/users/:login/cards/:file{[a-z0-9-]+\\.svg}", (c) => sendCard(c, c.req.param("login"), c.req.param("file").replace(".svg", "")));
// One language with its logo, by its name there, see languageSlug in public/shared.js.
app.get("/users/:login/language/logos/:file{[a-z0-9-]+\\.svg}", (c) => sendCard(c, c.req.param("login"), `${LANGUAGE_LOGO}${c.req.param("file").replace(".svg", "")}`));
// The languages card in another style.
app.get("/users/:login/language/:file{[a-z0-9-]+\\.svg}", (c) => sendCard(c, c.req.param("login"), `language-${c.req.param("file").replace(".svg", "")}`));
app.get("/users/:login/website-icon", (c) => siteIcon(c.env, c.req.param("login"), (work) => c.executionCtx.waitUntil(work)));
app.get(STORY, async (c) => (await story(c.env.DB, originOf(c.req.url))) ?? send(c.env.ASSETS, c.req.url, notFound("Page not found")));
app.on("GET", [`${STORY}/`, "/stories", "/stories/"], (c) => c.redirect(STORY, 301));
app.on("GET", ["/winners/:year{\\d{4}}", "/winners/:year{\\d{4}}/"], async (c) => send(c.env.ASSETS, c.req.url, await winnersPage(c.env.DB, c.req.param("year")!)));
// The newest year, which changes on 1 January.
app.on("GET", ["/winners", "/winners/"], async (c) => {
	const [year] = await winnerYears(c.env.DB);
	return year ? c.redirect(winnersPath(year), 302) : send(c.env.ASSETS, c.req.url, notFound("Page not found"));
});
app.on("GET", ["/faq", "/faq/"], (c) => send(c.env.ASSETS, c.req.url, faqPage()));
app.on("GET", ["/privacy", "/privacy/"], (c) => send(c.env.ASSETS, c.req.url, privacyPage()));

// Plain forms, which work without JavaScript. Each answer is a page of its own, so that reloading doesn't send again.
// Links in emails open a page with a button, as mail scanners follow links by themselves.
app.on("GET", ["/subscribe", "/subscribe/confirm", "/unsubscribe", "/claim/email"], (c) => send(c.env.ASSETS, c.req.url, mailPage(new URL(c.req.url))));
app.post("/subscribe", bodyLimit({ maxSize: 2048 }), async (c) => {
	const problem = (code: MailProblem) => c.redirect(`/subscribe?problem=${code}`, 303);
	const email = parseEmail((await c.req.parseBody().catch(() => ({}) as Record<string, unknown>)).email);
	if (!email) return problem("email");
	const { success } = await c.env.SUBMIT_LIMIT.limit({ key: `mail ${c.req.header("CF-Connecting-IP") ?? "unknown"}` });
	if (!success) return problem("busy");
	const failed = await subscribe(c.env, email, originOf(c.req.url));
	return failed ? problem(failed) : c.redirect("/subscribe?sent", 303);
});
app.post("/subscribe/confirm", async (c) => c.redirect((await confirm(c.env.DB, c.req.query("token") ?? "")) ? "/subscribe?confirmed" : "/subscribe/confirm", 303));
app.post("/unsubscribe", bodyLimit({ maxSize: 2048 }), async (c) => {
	await unsubscribe(c.env.DB, c.req.query("token") ?? "");
	// Mail programs send this, and mustn't be redirected (RFC 8058).
	const body = await c.req.parseBody().catch(() => ({}) as Record<string, unknown>);
	return body["List-Unsubscribe"] ? c.text("Unsubscribed.") : c.redirect(`/unsubscribe?done${c.req.query("gifts") === undefined ? "" : "&gifts"}`, 303);
});

// Where the forms below lead back to. Who has claimed their profile manages it there, and what became of the form goes along.
app.get("/claim", async (c) => {
	const session = await signedIn(c);
	const { searchParams } = new URL(c.req.url);
	if (session?.listed) return c.redirect(tabPath(session.listed, ownTab(searchParams, session.github_id === CREATOR), searchParams), 303);
	return send(c.env.ASSETS, c.req.url, claimPage(await accountOf(c.env, session), searchParams));
});
// On localhost, DEV_LOGIN stands in for GitHub. See devSignIn.
app.on("GET", ["/login", "/login/", "/auth/github"], async (c, next) => {
	// Only GitHub knows the email address.
	if (c.req.query("accept") !== undefined) return next();
	const dev = await devSignIn(c.env, new URL(c.req.url).hostname);
	if (!dev) return next();
	setCookie(c, "session", dev.token, { ...COOKIE, maxAge: SESSION_DAYS * 86_400 });
	return c.redirect(claimPath(dev.login), 303);
});
app.on("GET", ["/login", "/login/"], (c) => c.redirect("/auth/github", 302));
app.get("/auth/github", async (c) => {
	// Whose profile they came from, and go back to.
	const login = parseLogin(c.req.query("login"));
	const session = await signedIn(c);
	// They accept it with a button of ours. A link on another site mustn't do that for them.
	const accept = c.req.query("accept") !== undefined && ["same-origin", undefined].includes(c.req.header("Sec-Fetch-Site"));
	const start = await startSignIn(c.env, originOf(c.req.url), login, session !== null && session.login.toLowerCase() !== login?.toLowerCase(), accept);
	if (!start) return c.redirect(claimPath(login ?? undefined, "off"), 303);
	setCookie(c, "signin", start.cookie, { ...COOKIE, maxAge: 600 });
	return c.redirect(start.url, 302);
});
app.get("/auth/github/callback", async (c) => {
	const [state, verifier, from, accepted] = (getCookie(c, "signin", "host") ?? "").split(".");
	const login = from || undefined;
	deleteCookie(c, "signin", COOKIE);
	const code = c.req.query("code");
	// Without the cookie, someone else may have started this, to sign the visitor in as them.
	if (!code || !state || !verifier || c.req.query("state") !== state) return c.redirect(claimPath(login, "signin"), 303);
	try {
		const signIn = await finishSignIn(c.env, originOf(c.req.url), code, verifier, !banned(c), Boolean(accepted));
		setCookie(c, "session", signIn.token, { ...COOKIE, maxAge: SESSION_DAYS * 86_400 });
		if (signIn.banned) return c.redirect(claimPath(login, "country"), 303);
		// After the answer, so that nobody waits for it.
		if (signIn.welcome !== null) c.executionCtx.waitUntil(welcome(c.env, signIn.welcome, originOf(c.req.url)));
		if (accepted) return c.redirect(signIn.problem ? claimPath(login, signIn.problem) : `${claimPath(login)}${login ? "&" : "?"}mail=on`, 303);
	} catch (error) {
		console.error(JSON.stringify({ message: "sign-in failed", error: String(error) }));
		return c.redirect(claimPath(login, "signin"), 303);
	}
	return c.redirect(claimPath(login), 303);
});

// Forms that change something for who is signed in, so other sites mustn't be able to send them.
// Room for the names of 50 people, with everything there is to give.
app.use("/claim/*", csrf(), bodyLimit({ maxSize: 8192 }));
app.post("/claim/email/confirm", async (c) => c.redirect((await confirmLink(c.env.DB, c.req.query("token") ?? "")) ? "/claim/email?done" : "/claim/email", 303));
/** Where the forms on someone's own profile go. They only take what is sent, so who opens or reloads that address goes to the tab with the form. */
const CLAIM_FORM = /^\/claim\/(remove|add|weekly|stop-weekly|stop-gift-mail|give|gift|border|badges|sections|sign-out)$/;
const formTab = (path: string) => (path === "/claim/give" ? "/claim?tab=give" : "/claim?tab=manage");

/** What the creator filled in to give something, or the key in CLAIM_PROBLEMS of what is wrong with it. */
function readGift(body: Record<string, unknown>) {
	const all = (value: unknown) => [value].flat().filter((one) => typeof one === "string");
	const text = (value: unknown) => (typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "");
	// Whatever is left in the field for names doesn't count then.
	const everyone = body.to === "all";
	const names = everyone ? [] : all(body.username).flatMap((value) => value.split(/[\s,;]+/)).filter(Boolean);
	const gifts = [...new Set(all(body.gift))];
	if ((!names.length && !everyone) || !gifts.length || !gifts.every(isGift)) return "gift";
	const parsed = names.map(parseLogin);
	if (!parsed.every((login) => login !== null)) return "name";
	const logins = [...new Map(parsed.map((login) => [login.toLowerCase(), login])).values()];
	if (body.to === "one" && logins.length > 1) return "one";
	if (logins.length > GIVE_LIMIT) return "many";
	const [country, least, until] = [text(body.country), text(body.least), text(body.until)];
	const take = body.take !== undefined;
	// Nothing to check when it is taken away.
	if (!take && ((country && !isCountry(country)) || !/^\d{0,7}$/.test(least) || (until && !isDayToCome(until)))) return "terms";
	const terms = { claimed: body.claimed !== undefined, country: country || null, least: Number(least), until: until || null, reason: [...text(body.reason)].slice(0, REASON_LIMIT).join("") || null, accept: body.accept !== undefined };
	return { logins: everyone ? null : logins, gifts, take, terms, mail: body.mail !== undefined };
}
/** Such as 2027-01-31, and not before today. */
const isDayToCome = (text: string) => /^\d{4}-\d\d-\d\d$/.test(text) && !Number.isNaN(Date.parse(text)) && dayOf(Date.parse(text)) === text && text >= dayOf(Date.now());

app.post("/claim/:action", async (c) => {
	const session = await signedIn(c);
	if (!session) return c.redirect("/claim", 303);
	const { DB } = c.env;
	switch (c.req.param("action")) {
		case "remove":
			await leave(DB, session);
			await forgetCard(c.env, session.github_id);
			return c.redirect("/claim?removed", 303);
		case "add":
			if (banned(c)) return c.redirect("/claim?problem=country", 303);
			try {
				await comeBack(c.env, session);
			} catch (error) {
				if (error instanceof Banned) return c.redirect("/claim?problem=country", 303);
				console.error(JSON.stringify({ message: "claim failed", login: session.login, error: String(error) }));
				return c.redirect("/claim?problem=github", 303);
			}
			return c.redirect("/claim", 303);
		case "weekly": {
			const email = parseEmail((await c.req.parseBody().catch(() => ({}) as Record<string, unknown>)).email);
			const problem = email ? await linkEmail(c.env, session, email, originOf(c.req.url)) : "email";
			return c.redirect(problem ? `/claim?problem=${problem}` : "/claim?sent", 303);
		}
		case "give": {
			if (session.github_id !== CREATOR) return c.redirect("/claim", 303);
			const form = readGift(await c.req.parseBody({ all: true }).catch(() => ({}) as Record<string, unknown>));
			if (typeof form === "string") return c.redirect(`/claim?tab=give&problem=${form}`, 303);
			/** Emails them about it, if asked to, and says how that went. */
			const told = async (receivers: Receiver[]) => {
				if (!form.mail) return {};
				const mailed = await tellOfGifts(c.env, receivers, form.terms, originOf(c.req.url));
				return { mailed: String(mailed ?? "failed"), ...(mailed !== null && mailed < receivers.length && { unmailed: String(receivers.length - mailed) }) };
			};
			if (!form.logins) {
				if (form.take) return c.redirect(`/claim?tab=give&lost=${await takeFromAll(DB, session, form.gifts)}`, 303);
				const { done, skipped, receivers } = await giveAway(DB, session, null, form.gifts, form.terms);
				return c.redirect(`/claim?${new URLSearchParams({ tab: "give", all: String(done.length), unfit: String(skipped.length), ...(done.length && form.terms.accept && { waits: "" }), ...(done.length && (await told(receivers))) })}`, 303);
			}
			const { done, skipped, receivers } = form.take ? { ...(await takeAway(DB, session, form.logins, form.gifts)), receivers: null } : await giveAway(DB, session, form.logins, form.gifts, form.terms);
			const params = new URLSearchParams({
				tab: "give",
				...(done.length && { [form.take ? "taken" : "given"]: done.join() }),
				...(done.length && !form.take && form.terms.accept && { waits: "" }),
				...(skipped.length && { skipped: skipped.map((one) => one.join(":")).join() }),
				...(done.length && receivers && (await told(receivers))),
			});
			return c.redirect(`/claim?${params}`, 303);
		}
		case "gift": {
			const { gift, decline } = await c.req.parseBody().catch(() => ({}) as Record<string, unknown>);
			const accept = decline === undefined;
			if (!isGift(gift) || !(await answerGift(DB, session, gift, accept))) return c.redirect("/claim?problem=gone", 303);
			return c.redirect(accept ? "/claim?accepted" : "/claim?declined", 303);
		}
		case "border": {
			const { border_year } = await c.req.parseBody().catch(() => ({}) as Record<string, unknown>);
			const year = border_year === "" ? null : typeof border_year === "string" ? border_year : undefined;
			if (year === undefined || !(await setProfileBorder(DB, session, year))) return c.redirect("/claim?problem=border", 303);
			return c.redirect("/claim?border", 303);
		}
		case "badges":
		case "sections": {
			const body = await c.req.parseBody({ all: true }).catch(() => ({}) as Record<string, unknown>);
			const ids = (value: unknown) => [value].flat().filter((id) => typeof id === "string");
			const what = c.req.param("action") as "badges" | "sections";
			if (body.reset !== undefined) {
				await resetChoice(DB, session, what);
				return c.redirect("/claim?reset", 303);
			}
			const saved = what === "badges" ? await setBadges(DB, session, ids(body.badge), ids(body.show)) : await setSections(DB, session, ids(body.section), ids(body.show));
			return c.redirect(saved ? `/claim?${what}` : `/claim?problem=${what}`, 303);
		}
		case "stop-weekly":
			await unlinkEmail(DB, session);
			return c.redirect("/claim", 303);
		case "stop-gift-mail":
			await answerGiftMail(DB, session.github_id, null);
			return c.redirect("/claim?mail=off", 303);
		case "sign-out":
			await signOut(DB, session);
			deleteCookie(c, "session", COOKIE);
			return c.redirect("/claim", 303);
	}
	return c.redirect("/claim", 303);
});

app.get(FEED, async (c) => c.body(await feed(c.env.DB, originOf(c.req.url)), 200, { "Content-Type": "application/rss+xml; charset=utf-8", "Cache-Control": "public, max-age=3600" }));
// Where people and feed readers also look.
app.on("GET", ["/feed.xml", "/feed", "/rss"], (c) => c.redirect(FEED, 301));
app.get("/llms.txt", async (c) => {
	const { text, modified } = await llms(c.env.DB, originOf(c.req.url));
	return c.text(text, 200, {
		"Cache-Control": "public, max-age=3600",
		...(modified && { "Last-Modified": new Date(modified).toUTCString() }),
	});
});
app.get("/llms-full.txt", (c) => c.text(llmsFull(originOf(c.req.url)), 200, { "Cache-Control": "public, max-age=3600" }));
app.get("/robots.txt", (c) =>
	c.text(
		c.env.PREVIEW ? "User-agent: *\nAllow: /\n" : `User-agent: *\nAllow: /\n\nSitemap: ${originOf(c.req.url)}/sitemap.xml\n`,
		200,
		{ "Cache-Control": "public, max-age=3600" },
	),
);
app.get("/sitemap.xml", async (c) => {
	const { xml, modified } = await sitemap(c.env.DB, originOf(c.req.url));
	return c.body(xml, 200, {
		"Content-Type": "application/xml; charset=utf-8",
		"Cache-Control": "public, max-age=3600",
		...(modified && { "Last-Modified": new Date(modified).toUTCString() }),
	});
});
app.get("/claim/:action", (c, next) => (CLAIM_FORM.test(c.req.path) ? Promise.resolve(c.redirect(formTab(c.req.path), 303)) : next()));
app.get("*", (c) => send(c.env.ASSETS, c.req.url, notFound("Page not found")));

app.onError(async (error, c) => {
	// Refused on purpose, such as a form that another site sent.
	if (error instanceof HTTPException) return error.getResponse();
	console.error(JSON.stringify({ message: "request failed", path: c.req.path, error: error.message }));
	if (c.req.path.startsWith("/api/")) return c.json({ error: "Something went wrong. Try again." }, 500);
	// There is no page at that address to show it on.
	if (c.req.method === "POST" && CLAIM_FORM.test(c.req.path)) return c.redirect(`${formTab(c.req.path)}&problem=error`, 303);
	// The empty page: its scripts ask again, and say so if that fails too.
	const frame = await c.env.ASSETS.fetch(new Request(new URL("/", c.req.url)));
	return new Response(frame.body, { status: 500, headers: { ...Object.fromEntries(frame.headers), "Cache-Control": "no-store" } });
});

export default {
	fetch: app.fetch,
	async scheduled(event, env) {
		const now = new Date(event.scheduledTime);
		const hourly = now.getUTCMinutes() < 5;
		// The contributors and stars rarely change, and matching them reads every row, so only the first run of each hour does.
		await refreshUsers(env, hourly);
		// After the refresh, so that the run which reads the last people since midnight can save the day.
		if (hourly) await saveRanks(env.DB, now);
		// From the ranks saved above. One more request, which still fits in the 50 of a run.
		if (hourly) await sendWeekly(env, now, HOME);
		if (hourly) await forgetEnded(env.DB, now);
		// Every other run: 144 pictures a day, which fits in the browser's 10 free minutes.
		if (now.getUTCMinutes() % 10 < 5) await redrawCard(env, HOME);
	},
} satisfies ExportedHandler<Env>;
