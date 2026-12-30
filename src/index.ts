import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { DEFAULT_PERIOD, isPeriod } from "../public/shared.js";
import { isCountry } from "./country";
import { FEED, feed } from "./feed";
import { NotFound, RateLimited } from "./github";
import { saveRanks } from "./history";
import { faqPage, listPage, llms, notFound, originOf, send, sitemap, userPage } from "./pages";
import { STORY, story } from "./story";
import { addUser, findLogin, getUser, listUsers, parseLogin, refreshUsers } from "./users";

const app = new Hono<{ Bindings: Env }>();

/** Where the site was, and where it is now. Search engines would count them as two sites. */
const OLD_HOST = "contributors.sophat.workers.dev";
const HOME = "https://topcontributor.dev";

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
	const user = await getUser(c.env.DB, c.req.param("login"));
	return user ? c.json(user) : c.json({ error: "This user isn't on the leaderboard." }, 404);
});

app.post("/api/users", bodyLimit({ maxSize: 1024 }), async (c) => {
	const body = await c.req.json<{ username?: unknown } | null>().catch(() => null);
	const login = parseLogin(body?.username);
	if (!login) return c.json({ error: "Enter a GitHub username, like octocat." }, 400);

	const existing = await findLogin(c.env.DB, login);
	if (existing) return c.json({ login: existing, added: false });

	const { success } = await c.env.SUBMIT_LIMIT.limit({ key: c.req.header("CF-Connecting-IP") ?? "unknown" });
	if (!success) return c.json({ error: "That's a lot of users at once. Wait a minute, then try again." }, 429);

	try {
		return c.json({ login: await addUser(c.env, login), added: true }, 201);
	} catch (error) {
		if (error instanceof NotFound) return c.json({ error: `GitHub has no user called ${login}. Organizations can't be added.` }, 404);
		console.error(JSON.stringify({ message: "submit failed", login, error: String(error) }));
		if (error instanceof RateLimited) return c.json({ error: "GitHub is limiting our requests. Try again in a few minutes." }, 503);
		return c.json({ error: "GitHub didn't answer. Try again in a moment." }, 502);
	}
});

app.all("/api/*", (c) => c.json({ error: "Not found." }, 404));

app.get("/", async (c) => send(c.env.ASSETS, c.req.url, await listPage(c.env.DB, new URL(c.req.url).searchParams)));
app.on("GET", ["/users/:login", "/users/:login/"], async (c) => send(c.env.ASSETS, c.req.url, await userPage(c.env.DB, c.req.param("login")!, new URL(c.req.url).pathname.split("/")[2]!)));
app.get(STORY, async (c) => (await story(c.env.DB, originOf(c.req.url))) ?? send(c.env.ASSETS, c.req.url, notFound("Page not found")));
app.on("GET", ["/faq", "/faq/"], (c) => send(c.env.ASSETS, c.req.url, faqPage()));
app.get(FEED, async (c) => c.body(await feed(c.env.DB, originOf(c.req.url)), 200, { "Content-Type": "application/rss+xml; charset=utf-8", "Cache-Control": "public, max-age=3600" }));
// Where people and feed readers also look.
app.on("GET", ["/feed.xml", "/feed", "/rss"], (c) => c.redirect(FEED, 301));
app.get("/llms.txt", async (c) => c.text(await llms(c.env.DB, originOf(c.req.url)), 200, { "Cache-Control": "public, max-age=3600" }));
app.get("/favicon.ico", (c) => c.redirect("/icons/favicon.svg", 301));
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
app.get("*", (c) => send(c.env.ASSETS, c.req.url, notFound("Page not found")));

app.onError(async (error, c) => {
	console.error(JSON.stringify({ message: "request failed", path: c.req.path, error: error.message }));
	if (c.req.path.startsWith("/api/")) return c.json({ error: "Something went wrong. Try again." }, 500);
	// The empty page: its scripts ask again, and say so if that fails too.
	const frame = await c.env.ASSETS.fetch(new Request(new URL("/", c.req.url)));
	return new Response(frame.body, { status: 500, headers: { ...Object.fromEntries(frame.headers), "Cache-Control": "no-store" } });
});

export default {
	fetch: app.fetch,
	async scheduled(event, env) {
		const now = new Date(event.scheduledTime);
		const hourly = now.getUTCMinutes() < 5;
		// Before the refresh, which moves people on to the new day one by one.
		if (hourly) await saveRanks(env.DB, now);
		// The contributors rarely change, and matching them reads every row, so only the first run of each hour does.
		await refreshUsers(env, hourly);
	},
} satisfies ExportedHandler<Env>;
