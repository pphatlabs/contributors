// What the API answers. Only types, so that the scripts in public/ can use them too: they know the browser, not the Worker.

export type Period = "24h" | "7d" | "1m" | "1y" | "total";
/** Its name is in AWARDS in public/shared.js. */
export type Award = "sponsor" | "early";
export type Role = "creator" | "contributor";

export interface Person {
	login: string;
	name: string | null;
	avatar_url: string;
	country: string | null;
}

export interface RankedUser extends Person {
	count: number;
	rank: number;
	role: Role | null;
	/** They signed in with GitHub to show that it's theirs. */
	claimed: boolean;
	/** Added to the leaderboard within the last NEWBIE_DAYS, see public/shared.js. */
	newbie: boolean;
}

/** `GET /api/users` */
export interface UserList {
	period: Period;
	page: number;
	country: string | null;
	pageSize: number;
	matches: number;
	/** The highest count in the country, whatever the search or page. */
	top: number;
	users: RankedUser[];
	/** Everyone, whatever the country, search or page. So are the rest. */
	tracked: number;
	/** Of the past 7 days, whatever the period, so that the headline stays the same. */
	leaders: Person[];
	countries: { country: string; users: number; count: number }[];
	/** Users whose location is empty or doesn't say which country. */
	unplaced: number;
}

/** One count per day, oldest first. */
export interface Days {
	start: string;
	counts: number[];
}

/** Where a user stood in each period when that UTC day was saved. */
export interface RankDay {
	day: string;
	ranks: Record<Period, number>;
}

/** A UTC month (2026-03) or year (2026) that someone ended in the top 3 of their country. */
export interface CountryPlace {
	period: string;
	country: string;
	rank: number;
}

/** A winner on the winners page. */
export interface Winner extends Person {
	rank: number;
	claimed: boolean;
}

/** `GET /api/winners/:year`: who ended the year, and each month of it, on top of their country. */
export interface Winners {
	year: string;
	/** Every year with winners, newest first. */
	years: string[];
	countries: {
		country: string;
		/** The top 3 of the year, with what they did in it. Empty while it isn't over. */
		podium: (Winner & { count: number })[];
		/** Oldest first. Several people when they tied. */
		months: { month: string; winners: Winner[] }[];
	}[];
}

/** How often someone was in the top 10 when a day, week, month or year ended, and their best rank then. */
export type Finishes = Record<Exclude<Period, "total">, { count: number; best: number | null }>;

/** One of someone's own public repositories, for their profile README. */
export interface Repo {
	name: string;
	url: string;
	description: string | null;
	stars: number;
	language: string | null;
}

/** How many of someone's own public repositories are mainly in a language. */
export interface Language {
	name: string;
	repos: number;
}

/** A social account on someone's GitHub profile. `provider` is GitHub's, such as "TWITTER", "LINKEDIN" or "GENERIC". */
export interface Social {
	provider: string;
	name: string;
	url: string;
}

/** Something that the creator of the site gave someone. */
export interface Gift {
	/** A badge, or a border such as "border-2025". */
	gift: string;
	/** Why they got it. */
	reason: string | null;
	/** The last day that it lasts, in UTC. Null: forever. */
	until: string | null;
}

/** In the column `badges` of the table `claims`, as JSON. */
export interface BadgeChoice {
	order: string[];
	hidden: string[];
}

/** `GET /api/users/:login` */
export interface UserDetail extends Person {
	role: Role | null;
	/** GitHub lists this account as a contributor to this repository. */
	project_contributor: boolean;
	/** They starred this repository on GitHub. */
	project_lover: boolean;
	claimed: boolean;
	bio: string | null;
	company: string | null;
	location: string | null;
	website: string | null;
	followers: number;
	repos: number;
	/** The most stars first, at most 4. Empty until the profile refreshes after they were first stored. */
	top_repos: Repo[];
	/** Of their 100 repositories pushed to last, without forks, the most repositories first. Empty until the profile refreshes after they were first stored. */
	languages: Language[];
	socials: Social[];
	/** Only set on the personal server-rendered profile bootstrap. */
	profile_owner?: boolean;
	/** Only for its owner: whether they have yet to say if we may email them about gifts. */
	ask_email?: boolean;
	joined_at: string;
	refreshed_at: number;
	tracked: number;
	country_tracked: number;
	/** Of them, who contributed in the past year. */
	country_active: number;
	country_rank: number | null;
	periods: { period: Period; count: number; rank: number }[];
	years: Record<string, number>;
	missing_years: number;
	/** Badges that the creator of the site gave them. */
	awards: Award[];
	/** "default", an earned year, or null to follow the newest one automatically. */
	border_year: string | null;
	/** The year of the border that came with the claim, if it was early enough. */
	claim_border: string | null;
	/** The years of the borders that the creator of the site gave them. */
	given_borders: string[];
	/** The terms of those badges and borders. */
	gifts: Gift[];
	/** Which badges the owner hides, and the order they chose, by id. Null if they never chose. */
	badge_choice: BadgeChoice | null;
	/** The order of the cards on the profile, by the ids in SECTIONS. Null if the owner never chose. */
	sections: string[] | null;
	/** The cards that the owner hides, by the same ids. The API still has what is on them. */
	hidden_sections: string[];
	days: Days;
	/** The most days in a row ever seen, also before the past year. */
	best_streak: number;
	/** The last days that were saved, oldest first. */
	history: RankDay[];
	finishes: Finishes;
	/** In the country they are in now, oldest first. */
	country_places: CountryPlace[];
	/** Who stands just above and below over the past year: in the user's country, or among everyone if `country` is null. */
	nearby: { country: string | null; users: (Person & { count: number; rank: number })[] };
}

/** Why a subscription failed, as it stands in the address of the page that says so. */
export type MailProblem = "email" | "busy" | "full" | "failed";

/** `GET /api/claim` and `GET /api/users/:login/claim`: who is signed in, for the pages that claim a profile. */
export interface Account {
	/** Whether signing in is set up. */
	available: boolean;
	user: {
		login: string;
		name: string | null;
		avatar_url: string;
		/** On the leaderboard, and claimed. */
		listed: boolean;
		/** Made this site, so they can give badges. */
		creator: boolean;
		/** Whether their own rank is in a weekly email. */
		weekly: boolean;
		/** Where we email them about gifts. Null if we mustn't. */
		gift_mail: string | null;
		/** Whether they have yet to say if we may. */
		ask_email: boolean;
		/** What they were given and have yet to accept. Only they see it. */
		offers: Gift[];
		/** How many people are on the leaderboard, and where this one stands. Empty if they aren't listed. */
		tracked: number;
		periods: UserDetail["periods"];
	} | null;
	/** Whose profile the page is about, if it was opened from one. */
	profile?: {
		login: string;
		avatar_url: string;
		claimed: boolean;
		/** Whether it belongs to who is signed in. */
		mine: boolean;
	};
}
