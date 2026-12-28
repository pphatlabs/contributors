import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { isCountry } from "./country";
import { NotFound, RateLimited } from "./github";
import { addUser, findLogin, getUser, isPeriod, listUsers, parseLogin, refreshUsers } from "./users";

const app = new Hono<{ Bindings: Env }>();

app.get("/api/users", async (c) => {
	const period = c.req.query("period") ?? "7d";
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

// Pages asked for by something other than a browser's navigation, which the assets don't answer by themselves.
app.get("*", (c) => c.env.ASSETS.fetch(c.req.raw));

app.onError((error, c) => {
	console.error(JSON.stringify({ message: "request failed", path: c.req.path, error: error.message }));
	return c.json({ error: "Something went wrong. Try again." }, 500);
});

export default {
	fetch: app.fetch,
	async scheduled(_event, env) {
		await refreshUsers(env);
	},
} satisfies ExportedHandler<Env>;
