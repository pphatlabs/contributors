import type { Language, Repo, Social } from "./api";

export interface Snapshot {
	github_id: number;
	node_id: string;
	login: string;
	name: string | null;
	avatar_url: string;
	bio: string | null;
	company: string | null;
	location: string | null;
	website: string | null;
	followers: number;
	repos: number;
	top_repos: Repo[];
	languages: Language[];
	socials: Social[];
	joined_at: string;
	c_24h: number;
	c_7d: number;
	c_1m: number;
	c_1y: number;
	c_total: number;
	years: Record<string, number>;
	missing_years: number;
	days: { start: string; counts: number[] };
}

/** GitHub has no such user. Organizations count as "no such user" too. */
export class NotFound extends Error {}
/** GitHub wants us to stop asking for a while. */
export class RateLimited extends Error {}

interface Calendar {
	contributionCalendar: { totalContributions: number };
}
interface GitHubUser {
	id: string;
	databaseId: number;
	login: string;
	name: string | null;
	avatarUrl: string;
	bio: string | null;
	company: string | null;
	location: string | null;
	websiteUrl: string | null;
	createdAt: string;
	followers: { totalCount: number };
	repositories: { totalCount: number };
	top?: { nodes: { name: string; url: string; description: string | null; stargazerCount: number; primaryLanguage: { name: string } | null }[] };
	languages?: { nodes: { primaryLanguage: { name: string } | null }[] };
	socialAccounts?: { nodes: { provider: string; displayName: string; url: string }[] };
	contributionsCollection: {
		contributionYears: number[];
		contributionCalendar: {
			totalContributions: number;
			weeks: { contributionDays: { date: string; contributionCount: number }[] }[];
		};
	};
}

// For very active accounts GitHub refuses a query that spans many years (RESOURCE_LIMITS_EXCEEDED).
const YEARS_PER_QUERY = 3;

const yearFields = (years: number[]) =>
	years
		.map((y) => `y${y}: contributionsCollection(from: "${y}-01-01T00:00:00Z", to: "${y}-12-31T23:59:59Z") { contributionCalendar { totalContributions } }`)
		.join("\n");

const readYears = (years: number[], user: unknown) =>
	Object.fromEntries(years.map((y) => [y, (user as Record<string, Calendar>)[`y${y}`]!.contributionCalendar.totalContributions]));

async function query<T>(token: string, text: string, variables: Record<string, string>): Promise<T> {
	const res = await fetch("https://api.github.com/graphql", {
		method: "POST",
		headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "User-Agent": "contributors-leaderboard" },
		body: JSON.stringify({ query: text, variables }),
		signal: AbortSignal.timeout(20_000),
	});
	if (res.status === 403 || res.status === 429) throw new RateLimited(`GitHub answered ${res.status}`);
	if (!res.ok) throw new Error(`GitHub answered ${res.status}`);
	const { data, errors } = await res.json<{ data?: T; errors?: { type?: string; message: string }[] }>();
	const error = errors?.[0];
	if (error?.type === "NOT_FOUND") throw new NotFound(error.message);
	if (error?.type === "RATE_LIMITED" || error?.type === "RATE_LIMIT") throw new RateLimited(error.message);
	if (error || !data) throw new Error(`GitHub: ${error?.message ?? "empty answer"}`);
	return data;
}

/** How many repositories each language is the main one of, the most first. Some have none, such as those with only text. */
function languagesOf(repos: { primaryLanguage: { name: string } | null }[]): Language[] {
	const counts = new Map<string, number>();
	for (const { primaryLanguage } of repos) if (primaryLanguage) counts.set(primaryLanguage.name, (counts.get(primaryLanguage.name) ?? 0) + 1);
	return [...counts].map(([name, repos]) => ({ name, repos })).sort((a, b) => b.repos - a.repos || (a.name < b.name ? -1 : 1));
}

/** The account ids of everyone with commits in a public repository, up to the first hundred. */
export async function fetchContributors(token: string, repo: string): Promise<number[]> {
	const res = await fetch(`https://api.github.com/repos/${repo}/contributors?per_page=100`, {
		headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "User-Agent": "contributors-leaderboard" },
		signal: AbortSignal.timeout(20_000),
	});
	if (!res.ok) throw new Error(`GitHub answered ${res.status}`);
	return (await res.json<{ id: number }[]>()).map(({ id }) => id);
}

/** Each page is one request, see BATCH in src/users.ts. */
const STAR_PAGES = 3;

/** The account ids of who starred a repository, newest first. `complete` is false if there are more than it reads. */
export async function fetchStargazers(token: string, repo: string): Promise<{ ids: number[]; complete: boolean }> {
	const [owner, name] = repo.split("/") as [string, string];
	const ids: number[] = [];
	let after: string | undefined;
	for (let page = 0; page < STAR_PAGES; page++) {
		const { repository } = await query<{ repository: { stargazers: { nodes: { databaseId: number }[]; pageInfo: { hasNextPage: boolean; endCursor: string } } } }>(
			token,
			`query($owner: String!, $name: String!, $after: String) { repository(owner: $owner, name: $name) {
				stargazers(first: 100, after: $after, orderBy: { field: STARRED_AT, direction: DESC }) { nodes { databaseId } pageInfo { hasNextPage endCursor } }
			} }`,
			{ owner, name, ...(after && { after }) },
		);
		const { nodes, pageInfo } = repository.stargazers;
		ids.push(...nodes.map(({ databaseId }) => databaseId));
		if (!pageInfo.hasNextPage) return { ids, complete: true };
		after = pageInfo.endCursor;
	}
	return { ids, complete: false };
}

/**
 * Reads a user's profile and contributions.
 *
 * The two latest years are always read again. Earlier ones are taken from `known`; at most `maxQueries` extra
 * queries fetch the ones that aren't there yet, and `missing_years` says how many are left for next time.
 */
export async function fetchUser(
	token: string,
	by: { login: string } | { nodeId: string },
	known: Record<string, number> = {},
	maxQueries = 6,
): Promise<Snapshot> {
	const thisYear = new Date().getUTCFullYear();
	const recent = [thisYear - 1, thisYear];
	const fields = `
		id databaseId login name avatarUrl bio company location websiteUrl createdAt
		followers { totalCount }
		repositories(ownerAffiliations: OWNER, privacy: PUBLIC) { totalCount }
		top: repositories(first: 5, ownerAffiliations: OWNER, privacy: PUBLIC, isFork: false, orderBy: { field: STARGAZERS, direction: DESC }) {
			nodes { name url description stargazerCount primaryLanguage { name } }
		}
		languages: repositories(first: 100, ownerAffiliations: OWNER, privacy: PUBLIC, isFork: false, orderBy: { field: PUSHED_AT, direction: DESC }) {
			nodes { primaryLanguage { name } }
		}
		socialAccounts(first: 10) { nodes { provider displayName url } }
		contributionsCollection {
			contributionYears
			contributionCalendar { totalContributions weeks { contributionDays { date contributionCount } } }
		}
		${yearFields(recent)}`;
	const { user } =
		"login" in by
			? await query<{ user: GitHubUser | null }>(token, `query($key: String!) { user(login: $key) { ${fields} } }`, { key: by.login })
			: await query<{ user: GitHubUser | null }>(token, `query($key: ID!) { user: node(id: $key) { ... on User { ${fields} } } }`, { key: by.nodeId });
	if (!user) throw new NotFound("No such user");

	const { contributionYears, contributionCalendar } = user.contributionsCollection;
	const years: Record<string, number> = { ...known, ...readYears(recent, user) };
	const missing = contributionYears.filter((y) => !(y in years));
	const chunks: number[][] = [];
	for (let i = 0; i < missing.length; i += YEARS_PER_QUERY) chunks.push(missing.slice(i, i + YEARS_PER_QUERY));
	const answers = await Promise.allSettled(
		chunks.slice(0, maxQueries).map(async (chunk) => {
			const data = await query<{ node: unknown }>(token, `query($key: ID!) { node(id: $key) { ... on User { ${yearFields(chunk)} } } }`, { key: user.id });
			return readYears(chunk, data.node);
		}),
	);
	for (const answer of answers) {
		if (answer.status === "fulfilled") Object.assign(years, answer.value);
		else console.warn(JSON.stringify({ message: "years not read", login: user.login, error: String(answer.reason) }));
	}

	const days = contributionCalendar.weeks.flatMap((week) => week.contributionDays);
	const counts = days.map((day) => day.contributionCount);
	const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);
	// GitHub counts by UTC day, not by hour. "The last N days" is today so far plus the N days before it.
	const last = (n: number) => sum(counts.slice(-(n + 1)));

	return {
		github_id: user.databaseId,
		node_id: user.id,
		login: user.login,
		name: user.name || null,
		avatar_url: user.avatarUrl,
		bio: user.bio || null,
		company: user.company || null,
		location: user.location || null,
		website: user.websiteUrl || null,
		followers: user.followers.totalCount,
		repos: user.repositories.totalCount,
		// The one named after them is the profile README itself.
		top_repos: (user.top?.nodes ?? [])
			.filter((repo) => repo.name.toLowerCase() !== user.login.toLowerCase())
			.slice(0, 4)
			.map((repo) => ({ name: repo.name, url: repo.url, description: repo.description || null, stars: repo.stargazerCount, language: repo.primaryLanguage?.name ?? null })),
		languages: languagesOf(user.languages?.nodes ?? []),
		socials: (user.socialAccounts?.nodes ?? []).map((account) => ({ provider: account.provider, name: account.displayName, url: account.url })),
		joined_at: user.createdAt,
		c_24h: last(1),
		c_7d: last(7),
		c_1m: last(30),
		c_1y: contributionCalendar.totalContributions,
		c_total: sum(Object.values(years)),
		years,
		missing_years: contributionYears.filter((y) => !(y in years)).length,
		days: { start: days[0]?.date ?? "", counts },
	};
}
