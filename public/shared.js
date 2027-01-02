/**
 * What the Worker (src/pages.ts) and the scripts here both need, so that a page says the same before and
 * after they draw it. It runs in both, so nothing in it may touch the document or the Worker's own things.
 *
 * @import { Account, Award, Days, Gift, MailProblem, Period, RankDay, Role, UserDetail, UserList, Winner, Winners } from "../src/api"
 */

export const SITE = "GitHub Top Contributors & Top Commits Leaderboard";

/** What search engines are told about pages they may list, and about the others. */
export const ROBOTS = { listed: "max-image-preview:large", unlisted: "noindex" };

/** @type {Record<Period, string>} */
export const PERIODS = { "24h": "24h", "7d": "7 days", "1m": "1 month", "1y": "1 year", total: "Total" };
/** For inside a sentence. @type {Record<Period, string>} */
const SPANS = { "24h": "in the past 24 hours", "7d": "in the past 7 days", "1m": "in the past month", "1y": "in the past year", total: "in total" };
/** @type {Period} */
export const DEFAULT_PERIOD = "7d";
/** @param {string} value @returns {value is Period} */
export const isPeriod = (value) => Object.hasOwn(PERIODS, value);

const MEDALS = ["gold", "silver", "bronze"];
/** For the first three, unless they have done nothing. @param {{ count: number, rank: number }} place */
export const medalOf = ({ count, rank }) => (count > 0 ? MEDALS[rank - 1] : undefined);

/** The people who build this project: the name of their badge, and what it means. @type {Record<Role, [string, string]>} */
export const ROLES = { creator: ["Creator", "Created this leaderboard"], contributor: ["Contributor", "Contributed to this leaderboard's code"] };

/** How long someone is new on the leaderboard, in days. */
export const NEWBIE_DAYS = 3;
/** The badge in the list of who is new: its name, and what it means. */
export const NEWBIE = ["Newbie", "New on this leaderboard"];
/** @param {number} addedAt When they were added. */
export const isNewbie = (addedAt, now = Date.now()) => now - addedAt < NEWBIE_DAYS * 86_400_000;

/** What the check beside a name says when pointed at, and to screen readers. @param {string} login */
export const claimedBy = (login) => `Claimed by the owner, @${login}`;

/** @param {number} n */
export const number = (n) => n.toLocaleString("en");
/** @param {number} n @param {string} one */
export const plural = (n, one, many = `${one}s`) => `${number(n)} ${n === 1 ? one : many}`;
/**
 * Days are UTC dates, so they are shown in UTC too.
 * @param {string | number} date
 * @param {Intl.DateTimeFormatOptions} [options]
 */
export const day = (date, options = { day: "numeric", month: "short", year: "numeric" }) =>
  new Date(date).toLocaleDateString("en-GB", { timeZone: "UTC", ...options });

const isoDay = (/** @type {number} */ time) => new Date(time).toISOString().slice(0, 10);
/** Some days or months after a date such as 2027-01-31. A month without that day gives its last one. @param {string} date @param {{ days?: number, months?: number }} by */
export function dayAfter(date, { days = 0, months = 0 }) {
  const [year, month, dayOfMonth] = date.split("-").map(Number);
  const last = new Date(Date.UTC(year, month + months, 0)).getUTCDate();
  return isoDay(Date.UTC(year, month - 1 + months, (months ? Math.min(dayOfMonth, last) : dayOfMonth) + days));
}
/** The days of the month that a date is in, and how many come before the first in its week, which starts on Monday. @param {string} date */
export function monthDays(date) {
  const [year, month] = date.split("-").map(Number);
  return {
    blanks: (new Date(Date.UTC(year, month - 1, 1)).getUTCDay() + 6) % 7,
    days: Array.from({ length: new Date(Date.UTC(year, month, 0)).getUTCDate() }, (_, i) => isoDay(Date.UTC(year, month - 1, i + 1))),
  };
}

const and = new Intl.ListFormat("en-GB");
/** "Ann, Bob and Cy" @param {{ name: string | null, login: string }[]} people */
const namesOf = (people) => and.format(people.map(({ name, login }) => name ?? login));

const regions = new Intl.DisplayNames(["en"], { type: "region" });
/** @param {string} code */
export const countryName = (code) => (regions.of(code) ?? code).replace(/ SAR China$/, "");
/** The flag as an emoji. @param {string} code */
export const flagOf = (code) => String.fromCodePoint(...[...code].map((letter) => letter.charCodeAt(0) + 0x1f1a5));

/** Twice the size it is shown at, for sharp screens. @param {string} url @param {number} size */
export function avatarUrl(url, size) {
  const src = new URL(url);
  src.searchParams.set("s", String(size * 2));
  return src.href;
}

/** @param {string} login */
export const userPath = (login) => `/users/${encodeURIComponent(login)}`;
/** Where someone claims this profile, and then manages it. Without a name, it's about whoever is signed in. @param {string} [login] @param {string} [problem] A key of CLAIM_PROBLEMS. */
export const claimPath = (login, problem) =>
  login ? `${userPath(login)}?claim${problem ? `&problem=${problem}` : ""}` : `/claim${problem ? `?problem=${problem}` : ""}`;
/** Where someone accepts the policy: they sign in, and GitHub also gives their email address. @param {string} [login] */
export const acceptPath = (login) => `/auth/github?accept${login ? `&login=${encodeURIComponent(login)}` : ""}`;
/**
 * A tab of someone's own profile. What became of a form goes along in `params`.
 * @param {string} login @param {"overview" | "manage" | "give"} tab @param {URLSearchParams} [params]
 */
export function tabPath(login, tab, params) {
  const rest = new URLSearchParams(params);
  rest.delete("claim");
  rest.delete("tab");
  return `${userPath(login)}?tab=${tab}${rest.size ? `&${rest}` : ""}`;
}
/** Whether a profile's address asks to claim or manage it. To those it isn't theirs, both are the page that claims it. @param {URLSearchParams} params */
export const asksToClaim = (params) => params.has("claim") || ["manage", "give"].includes(params.get("tab") ?? "");
/** Which of those tabs it is. Only the creator of the site has the one to give things away. @param {URLSearchParams} params @param {boolean} [creator] @returns {"manage" | "give"} */
export const ownTab = (params, creator) => (creator && params.get("tab") === "give" ? "give" : "manage");
/** The icon of their website, from src/icon.ts. @param {string} login */
export const siteIconPath = (login) => `${userPath(login)}/website-icon`;
/** @param {{ period?: Period, country?: string | null, q?: string, page?: number }} list */
export function listPath({ period = DEFAULT_PERIOD, country, q, page = 1 }) {
  const params = new URLSearchParams();
  if (period !== DEFAULT_PERIOD) params.set("period", period);
  if (country) params.set("country", country);
  if (q) params.set("q", q);
  if (page > 1) params.set("page", String(page));
  return params.size ? `/?${params}` : "/";
}

/** People type anything into this field, so only web addresses become links. @param {string | null} website */
export function safeLink(website) {
  if (!website) return null;
  try {
    const url = new URL(/^[a-z][a-z\d+.-]*:/i.test(website) ? website : `https://${website}`);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch {
    return null;
  }
}

/** Counts back from today, which doesn't break the streak while it's still empty. @param {number[]} counts */
export function currentStreak(counts) {
  let end = counts.length;
  if (!counts[end - 1]) end--;
  let start = end;
  while (start > 0 && counts[start - 1]) start--;
  return end - start;
}

/**
 * How bright a day is on the calendar, from 0 to 4. The steps are the quarters of this person's active days, so one
 * huge day doesn't wash out the rest.
 * @param {number[]} counts
 */
export function levelsOf(counts) {
  const active = counts.filter(Boolean).sort((a, b) => a - b);
  const cuts = [0.25, 0.5, 0.75].map((share) => active[Math.floor(share * active.length)]);
  return counts.map((count) => (count ? 1 + cuts.filter((cut) => count > cut).length : 0));
}

/** The most days in a row. @param {number[]} counts */
export function longestStreak(counts) {
  let [longest, now] = [0, 0];
  for (const count of counts) longest = Math.max(longest, (now = count ? now + 1 : 0));
  return longest;
}

/** Those that someone on the leaderboard can be in. Their names are in countryName. */
export const COUNTRY_CODES =
  "AD AE AF AG AI AL AM AO AR AT AU AW AZ BA BB BD BE BF BG BH BI BJ BM BN BO BR BS BT BW BY BZ CA CD CF CG CH CI CL CM CN CO CR CU CV CY CZ DE DJ DK DM DO DZ EC EE EG ER ES ET FI FJ FR GA GB GD GE GH GM GN GQ GR GT GW GY HK HN HR HT HU ID IE IL IN IQ IR IS IT JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MG MK ML MM MN MO MR MT MU MV MW MX MY MZ NA NE NG NI NL NO NP NZ OM PA PE PG PH PK PL PR PS PT PY QA RO RS RU RW SA SB SC SD SE SG SI SK SL SM SN SO SR SS ST SV SY SZ TD TG TH TJ TL TM TN TO TR TT TW TZ UA UG US UY UZ VA VC VE VN VU WS XK YE ZA ZM ZW".split(" ");

/** Each with its name, by name. */
export const countryChoices = () => COUNTRY_CODES.map((code) => ({ code, name: countryName(code) })).sort((a, b) => a.name.localeCompare(b.name, "en"));

/** Lower case, and without accents. @param {string} text */
const plainText = (text) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
/** What people type that is in neither the name nor the code. @type {Record<string, string>} */
const COUNTRY_ALIASES = { AE: "uae", CD: "drc", CZ: "czech republic", GB: "uk great britain england scotland wales", KR: "south korea", NL: "holland", TR: "turkey", US: "usa america" };
/** The countries whose name has a word that starts with what was typed, then those with it anywhere. Their code works too. @param {string} text */
export function findCountries(text) {
  const typed = plainText(text);
  const all = countryChoices();
  if (!typed) return all;
  /** @param {{ code: string, name: string }} country */
  const score = ({ code, name }) => {
    const plain = plainText(name);
    if (plain.startsWith(typed) || code.toLowerCase() === typed) return 0;
    return ` ${plain} ${COUNTRY_ALIASES[code] ?? ""}`.includes(` ${typed}`) ? 1 : plain.includes(typed) ? 2 : 3;
  };
  return all.map((country) => ({ country, score: score(country) })).filter((one) => one.score < 3).sort((a, b) => a.score - b.score).map((one) => one.country);
}

/** What the creator of the site can give, best first. @type {Record<Award, { icon: "heart" | "star", metal: string, name: string, note: string }>} */
export const AWARDS = {
  sponsor: { icon: "heart", metal: "rose", name: "Sponsor", note: "Supports this site" },
  early: { icon: "star", metal: "violet", name: "Early member", note: "Here from the start" },
};
/** @param {unknown} value @returns {value is Award} */
export const isAward = (value) => typeof value === "string" && Object.hasOwn(AWARDS, value);

/**
 * @typedef {object} Badge
 * @property {string} id For the address of its picture. READMEs have it, so it can't change.
 * @property {string} label What it is about, whatever the numbers are.
 * @property {"heart" | "star" | "crown" | "pin" | "award" | "trophy" | "flame" | "commit" | "joined"} icon
 * @property {string} metal
 * @property {string} name
 * @property {string} note
 * @property {{ share: number, text: string }} [next] How near the next metal is, from 0 to 1. Not for gold.
 * @property {boolean} [given] By the creator of the site.
 * @property {boolean} [placed] In the order that its owner chose.
 * @property {number} [times] How often it was earned, if more than once. Shown beside the medal, not in the name.
 */

/** The achievements for ending a period in the top 10. @type {[keyof UserDetail["finishes"], string][]} */
const FINISHES = [["24h", "Daily"], ["7d", "Weekly"], ["1m", "Monthly"], ["1y", "Yearly"]];

/** Turns consecutive numbers into "a–b", such as [2, 3, 4, 5, 7, 8, 9, 12] into "Feb–May, Jul–Sep, Dec". @param {number[]} values @param {(n: number) => string} show */
function spans(values, show) {
  /** @type {[number, number][]} */
  const runs = [];
  for (const n of [...new Set(values)].sort((a, b) => a - b)) {
    const last = runs.at(-1);
    if (last && n === last[1] + 1) last[1] = n;
    else runs.push([n, n]);
  }
  return runs.map(([from, to]) => (from === to ? show(from) : `${show(from)}–${show(to)}`)).join(", ");
}

const monthName = (/** @type {number} */ m) => new Date(Date.UTC(2000, m - 1)).toLocaleString("en", { month: "short", timeZone: "UTC" });
/** Such as "Feb–May, Jul–Sep, Dec 2026 · Feb 2027". @param {{ period: string }[]} list */
const monthSpans = (list) =>
  [...Map.groupBy(list, ({ period }) => period.slice(0, 4))].map(([year, months]) => `${spans(months.map(({ period }) => Number(period.slice(5))), monthName)} ${year}`).join(" · ");

/** Everything someone has, in the order they chose, and whether they show it. What they earned since comes last. @param {UserDetail} user */
export function arrangedBadges(user) {
  const { order, hidden } = user.badge_choice ?? { order: [], hidden: [] };
  const at = (/** @type {Badge} */ { id }) => (order.includes(id) ? order.indexOf(id) : order.length);
  return earnedBadges(user).sort((a, b) => at(a) - at(b)).map((badge) => ({ badge, shown: !hidden.includes(badge.id) }));
}

/** The cards on a profile, in the order they have until its owner chooses another. */
export const SECTIONS = /** @type {const} */ ([
  { id: "stats", name: "Contributions and ranks", note: "From 24h to total, and the streak", icon: "bars" },
  { id: "achievements", name: "Achievements", note: "The ones you show", icon: "award" },
  { id: "calendar", name: "Past year", note: "Every day on a calendar", icon: "joined" },
  { id: "history", name: "Rank history", note: "Your place, day by day", icon: "trophy" },
  { id: "charts", name: "By year and by month", note: "Two charts side by side", icon: "layout" },
  { id: "about", name: "About", note: "Your numbers in words", icon: "idcard" },
  { id: "nearby", name: "Ranked near you", note: "Who stands next to you", icon: "people" },
]);
/** In their order on this profile, and whether they show. One that is newer than the choice comes last. @param {UserDetail} user */
export function sectionsOf(user) {
  const order = user.sections ?? [];
  const at = (/** @type {string} */ id) => (order.includes(id) ? order.indexOf(id) : order.length);
  return [...SECTIONS].sort((a, b) => at(a.id) - at(b.id)).map((section) => ({ ...section, shown: !user.hidden_sections?.includes(section.id) }));
}

/** What everyone sees of it. @param {UserDetail} user @returns {Badge[]} */
export const badgesOf = (user) =>
  arrangedBadges(user).filter(({ shown }) => shown).map(({ badge }) => (user.badge_choice ? { ...badge, placed: true } : badge));

/**
 * What someone was given and has earned. Top 10 finishes, the longest streak, contributions and years active stay, as they are saved or only grow. The rank in the country is the one now, so it goes when they fall out of the top 3.
 * @param {UserDetail} user
 * @returns {Badge[]}
 */
export function earnedBadges(user) {
  const of = (/** @type {Period} */ period) => user.periods.find((one) => one.period === period) ?? { count: 0, rank: 0 };
  const [year, total] = [of("1y"), of("total")];
  const streak = user.best_streak;
  const active = Object.values(user.years).filter(Boolean).length;
  /** @type {Badge[]} */
  const badges = /** @type {Award[]} */ (Object.keys(AWARDS)).filter((award) => user.awards.includes(award)).map((award) => ({ ...AWARDS[award], id: award, label: AWARDS[award].name, given: true }));
  if (user.project_contributor) badges.push({ id: "project-contributor", label: "Contributor", icon: "commit", metal: "gold", name: "Contributor", note: "Code Contribute" });
  if (user.project_lover) badges.push({ id: "lover", label: "Lover", icon: "heart", metal: "ruby", name: "Lover", note: "Starred this project" });
  if (user.claimed) badges.push({ id: "claimed", label: "Claimed profile", icon: "star", metal: "violet", name: "Claimed profile", note: "Claimed with GitHub" });
  /**
   * @param {string} id
   * @param {string} label
   * @param {Badge["icon"]} icon
   * @param {number} value
   * @param {number[]} steps For gold, silver and bronze. For a rank, the lower the better.
   * @param {(step: number) => string} name
   * @param {string} note
   * @param {(step: number) => string} goal
   * @param {number} [times]
   */
  const add = (id, label, icon, value, steps, name, note, goal, times = 1) => {
    const lower = steps[0] < steps[2];
    const at = steps.findIndex((step) => (lower ? value > 0 && value <= step : value >= step));
    if (at < 0) return;
    const next = steps[at - 1];
    badges.push({
      id, label, icon, note,
      metal: MEDALS[at],
      name: name(steps[at]),
      ...(at > 0 && { next: { share: lower ? next / value : value / next, text: `${["Gold", "Silver"][at - 1]}: ${goal(next)}` } }),
      ...(times > 1 && { times }),
    });
  };
  // Everyone has a rank, but only contributions earn it. 0 stands for none.
  const ranked = (/** @type {number} */ rank) => (year.count > 0 ? rank : 0);
  for (const [period, name] of FINISHES) {
    const { count, best } = user.finishes[period];
    if (best) add(`top-${period}`, `${name} top 10`, "crown", best, [1, 3, 10], () => `${name} top 10`, `Leaderboard · #${best}`, (step) => (step === 1 ? "number 1" : `top ${step}`), count);
  }
  // Being first of two says little, and neither do people who don't contribute.
  if (user.country && user.country_rank && user.country_active >= 5)
    add("country", `Current rank in ${countryName(user.country)}`, "pin", ranked(user.country_rank), [1, 2, 3], (step) => `Current #${step}`, `${countryName(user.country)} · of ${number(user.country_tracked)}`, (step) => `#${step}`);
  // The months that ended with them first in their country, and the years in its top 3, with the best rank and when.
  for (const monthly of [true, false]) {
    const ended = user.country_places.filter(({ period, rank }) => (period.length === 7) === monthly && (!monthly || rank === 1));
    if (!ended.length) continue;
    const best = Math.min(...ended.map(({ rank }) => rank));
    const at = ended.filter(({ rank }) => rank === best);
    const place = countryName(/** @type {typeof at[number]} */ (at.at(-1)).country);
    const years = spans(at.map(({ period }) => Number(period.slice(0, 4))), String);
    const when = monthly && at.length === 1 ? monthSpans(at) : years;
    add(monthly ? "country-month" : "country-year", `${monthly ? "Monthly" : "Yearly"} rank in ${place}`, monthly ? "award" : "trophy", best, [1, 2, 3], (step) => `${monthly ? "Monthly" : "Yearly"} #${step}`, `${place} · ${when}`, (step) => `#${step}`, at.length);
  }
  add("streak", "Longest streak", "flame", streak, [365, 100, 30], (step) => `${step}-day streak`, `Longest: ${plural(streak, "day")}`, (step) => `${step} days`);
  add("contributions", "Contributions", "commit", total.count, [50_000, 10_000, 1_000], (step) => `${step / 1000}K contributions`, `${number(total.count)} in total`, (step) => `${step / 1000}K`);
  add("years", "Years active", "joined", active, [10, 5, 3], (step) => `${step} years active`, `${plural(active, "year")} so far`, (step) => `${step} years`);
  return badges;
}

/**
 * A number of someone's, as a card for their README.
 * @typedef {{ id: string, label: string, icon: "globe" | "pin" | "commit" | "joined" | "flame" | "code", name: string, note: string, wide?: boolean }} Stat
 */
/** The one with every period. */
export const ALL_PERIODS = "contribution-stats";
/** The one with the languages of their repositories. */
export const LANGUAGES = "languages";
export const LANGUAGE_RINGS = "language-rings";
export const LANGUAGE_NEON = "language-neon";
/** Their ids are in addresses too, next to those of the badges. @param {UserDetail} user @returns {Stat[]} */
export function statsOf(user) {
  const of = (/** @type {Period} */ period) => user.periods.find((one) => one.period === period) ?? { count: 0, rank: 0 };
  const [year, total] = [of("1y"), of("total")];
  const place = user.country && user.country_rank ? countryName(user.country) : "";
  return [
    { id: ALL_PERIODS, label: "Contribution stats", icon: "commit", name: "Contribution stats", note: "Contributions and rank, from 24h to total", wide: true },
    ...(user.languages.length ? [/** @type {Stat} */ ({ id: LANGUAGES, label: "Top languages", icon: "code", name: "Top languages", note: user.languages.slice(0, 3).map(({ name }) => name).join(", "), wide: true })] : []),
    { id: "rank", label: "Rank worldwide", icon: "globe", name: `#${number(year.rank)}`, note: `Of ${number(user.tracked)} worldwide` },
    ...(place ? [/** @type {Stat} */ ({ id: "place", label: `Rank in ${place}`, icon: "pin", name: `#${number(user.country_rank ?? 0)}`, note: `In ${place}` })] : []),
    { id: "year", label: "Contributions in the past year", icon: "joined", name: number(year.count), note: "Past year" },
    { id: "total", label: "Contributions in total", icon: "commit", name: number(total.count), note: "In total" },
    { id: "current-streak", label: "Current streak", icon: "flame", name: plural(currentStreak(user.days.counts), "day"), note: "Current streak" },
  ];
}

/** The name with how often it was earned, where there is no room beside the medal, such as "Weekly top 10 ×3". @param {Badge} badge */
export const badgeTitle = ({ name, times }) => (times ? `${name} ×${number(times)}` : name);

/** The line at the foot of a badge. @param {Badge} badge */
export const levelText = ({ next, given, id }) => (next ? next.text : given ? "Special" : id === "claimed" ? "Claimed" : id === "project-contributor" ? "Contributor" : id === "lover" ? "Lover" : "Highest level");

const ordinalRules = new Intl.PluralRules("en", { type: "ordinal" });
const ORDINAL = /** @type {Record<Intl.LDMLPluralRule, string>} */ ({ zero: "th", one: "st", two: "nd", few: "rd", many: "th", other: "th" });
/** @param {number} n */
const ordinal = (n) => `${number(n)}${ORDINAL[ordinalRules.select(n)]}`;
const TIERS = /** @type {Record<string, string>} */ ({ gold: "Gold", silver: "Silver", bronze: "Bronze" });

/**
 * What the popup on a profile shows when an achievement is clicked: who earned it and how, and its timeline.
 * @typedef {{ tier: string, summary: string, unlocked: { lead: string, note: string }, history: { label: string, note: string, done: boolean }[] }} BadgeDetail
 * @param {UserDetail} user
 * @param {Badge} badge
 * @returns {BadgeDetail}
 */
export function badgeDetail(user, badge) {
  const tier = badge.given ? "Special" : (TIERS[badge.metal] ?? "Earned");
  const lead = badge.given ? "Special badge" : badge.next ? `${tier} unlocked` : "100% unlocked";
  const terms = badge.given ? user.gifts?.find(({ gift }) => gift === badge.id) : undefined;
  if (badge.id === "claimed") {
    return {
      tier: "Claimed",
      summary: `@${user.login} claimed this profile with GitHub.`,
      unlocked: { lead: "Profile claimed", note: "Claimed with GitHub" },
      history: [{ label: "Profile claimed", note: "Confirmed by signing in with GitHub", done: true }],
    };
  }
  if (badge.id === "project-contributor") {
    return {
      tier: "Project",
      summary: `GitHub lists @${user.login} as a contributor to TopContributor.`,
      unlocked: { lead: "Project contribution", note: "GitHub contributors for pphatlabs/contributors" },
      history: [{ label: badge.name, note: badge.note, done: true }],
    };
  }
  if (badge.id === "lover") {
    return {
      tier: "Project",
      summary: `@${user.login} loves TopContributor and starred it on GitHub.`,
      unlocked: { lead: "Project star", note: "GitHub stars for pphatlabs/contributors" },
      history: [{ label: badge.name, note: badge.note, done: true }],
    };
  }
  if (badge.id.startsWith("top-")) {
    const period = /** @type {keyof UserDetail["finishes"]} */ (badge.id.slice(4));
    const unit = { "24h": "UTC day", "7d": "week", "1m": "month", "1y": "year" }[period] ?? "period";
    const { count, best } = user.finishes[period] ?? { count: 1, best: 10 };
    const rank = best ?? 10;
    return {
      tier,
      summary: `@${user.login} ended ${plural(count, unit)} in the top 10 on this leaderboard.`,
      unlocked: { lead, note: `Best finish: rank ${number(rank)} on this leaderboard` },
      history: [
        { label: "Bronze · Top 10", note: count > 1 ? `Reached ${plural(count, "time")}` : "Unlocked", done: true },
        { label: "Silver · Top 3", note: rank <= 3 ? `Unlocked · best rank ${number(rank)}` : `Finish a ${unit} in the top 3`, done: rank <= 3 },
        { label: "Gold · #1 on leaderboard", note: rank === 1 ? "Unlocked" : `Finish a ${unit} at #1`, done: rank === 1 },
      ],
    };
  }
  if (badge.id === "country") {
    const place = user.country ? countryName(user.country) : "their country";
    const rank = user.country_rank ?? 1;
    return {
      tier,
      summary: `@${user.login} currently stands #${number(rank)} of ${plural(user.country_tracked, "person", "people")} in ${place} over the past year.`,
      unlocked: { lead, note: `${number(user.country_active)} active in the past year` },
      history: [
        { label: `Bronze · #3 in ${place}`, note: "Unlocked", done: true },
        { label: `Silver · #2 in ${place}`, note: rank <= 2 ? "Unlocked" : "Reach #2 over the past year", done: rank <= 2 },
        { label: `Gold · #1 in ${place}`, note: rank === 1 ? "Unlocked" : "Reach #1 over the past year", done: rank === 1 },
      ],
    };
  }
  if (badge.id === "country-month") {
    const months = user.country_places.filter(({ period, rank }) => period.length === 7 && rank === 1);
    const [first, last] = [months[0], months.at(-1)];
    const place = last ? countryName(last.country) : (user.country ? countryName(user.country) : "their country");
    const fullMonth = (/** @type {string} */ p) => new Date(`${p}-01T00:00:00Z`).toLocaleString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
    return {
      tier,
      summary: months.length === 1 && first
        ? `@${user.login} finished #1 in ${place} in ${fullMonth(first.period)}.`
        : `@${user.login} finished #1 in ${place} in ${plural(months.length, "calendar month")} (${monthSpans(months)}).`,
      unlocked: { lead, note: first ? `First unlocked in ${fullMonth(first.period)}` : place },
      history: months.map(({ period, country }, i) => ({
        label: fullMonth(period),
        note: `#1 in ${countryName(country)}${months.length > 1 ? ` · ${ordinal(i + 1)} month` : ""}`,
        done: true,
      })),
    };
  }
  if (badge.id === "country-year") {
    const years = user.country_places.filter(({ period }) => period.length === 4);
    const [first, last] = [years[0], years.at(-1)];
    const place = last ? countryName(last.country) : (user.country ? countryName(user.country) : "their country");
    const best = years.length ? Math.min(...years.map(({ rank }) => rank)) : 1;
    return {
      tier,
      summary: `@${user.login} finished ${plural(years.length, "calendar year")} in the top 3 of ${place}.`,
      unlocked: { lead, note: first ? (years.length > 1 ? `First unlocked in ${first.period}` : `Unlocked in ${first.period}`) : place },
      history: [
        ...years.map(({ period, country, rank }) => ({ label: period, note: `#${number(rank)} in ${countryName(country)}`, done: true })),
        ...(best > 1 ? [{ label: `Gold · #1 in ${place}`, note: "Finish a calendar year at #1", done: false }] : []),
      ],
    };
  }
  if (badge.id === "streak") {
    const longest = user.best_streak;
    const now = currentStreak(user.days.counts);
    return {
      tier,
      summary: `@${user.login} contributed on ${plural(longest, "UTC day")} in a row.`,
      unlocked: { lead, note: `Longest: ${plural(longest, "day")}${now > 0 ? ` · current: ${plural(now, "day")}` : ""}` },
      history: [
        { label: "Bronze · 30-day streak", note: "Unlocked", done: true },
        { label: "Silver · 100-day streak", note: longest >= 100 ? "Unlocked" : `${plural(100 - longest, "more day")} to unlock`, done: longest >= 100 },
        { label: "Gold · 365-day streak", note: longest >= 365 ? "Unlocked" : `${plural(365 - longest, "more day")} to unlock`, done: longest >= 365 },
      ],
    };
  }
  if (badge.id === "contributions") {
    const total = user.periods.find(({ period }) => period === "total")?.count ?? 0;
    const known = !user.missing_years;
    const best = Object.entries(user.years).reduce((a, b) => (b[1] > a[1] ? b : a), ["", 0]);
    return {
      tier,
      summary: `@${user.login} has made ${known ? "" : "at least "}${plural(total, "contribution")} on GitHub.`,
      unlocked: { lead, note: `${number(total)} in total${known && best[1] > 0 ? ` · best year: ${best[0]} (${number(best[1])})` : ""}` },
      history: [
        { label: "Bronze · 1K contributions", note: "1,000 contributions", done: true },
        { label: "Silver · 10K contributions", note: total >= 10_000 ? "10,000 contributions" : `${number(10_000 - total)} to go`, done: total >= 10_000 },
        { label: "Gold · 50K contributions", note: total >= 50_000 ? "50,000 contributions" : `${number(50_000 - total)} to go`, done: total >= 50_000 },
      ],
    };
  }
  if (badge.id === "years") {
    const active = Object.entries(user.years).filter(([, count]) => count > 0).sort(([a], [b]) => Number(a) - Number(b));
    const goal = active.length < 5 ? 5 : 10;
    return {
      tier,
      summary: `@${user.login} has contributed on GitHub across ${plural(active.length, "year")}.`,
      unlocked: { lead, note: `Joined ${day(user.joined_at, { day: "numeric", month: "short", year: "numeric" })}` },
      history: [
        ...active.map(([year, count]) => ({ label: year, note: plural(count, "contribution"), done: true })),
        ...(active.length < 10 ? [{ label: `${goal === 5 ? "Silver" : "Gold"} · ${goal} years active`, note: `${plural(goal - active.length, "more year")} to unlock`, done: false }] : []),
      ],
    };
  }
  return {
    tier,
    summary: badge.id === "sponsor" ? `@${user.login} supports TopContributor as a sponsor.` : `@${user.login} has been on TopContributor from the start.`,
    unlocked: { lead, note: terms?.reason ?? "Awarded by TopContributor" },
    history: [{ label: badge.name, note: badge.note, done: true }, ...(terms?.until ? [{ label: untilText(terms.until), note: "It goes away after that day", done: false }] : [])],
  };
}

/** Such as "1 gold · 3 silver". @param {{ id: string, metal: string, given?: boolean }[]} badges */
export const medalCount = (badges) =>
  MEDALS.map((metal) => [badges.filter((badge) => !badge.given && badge.id !== "project-contributor" && badge.metal === metal).length, metal]).filter(([count]) => count).map(([count, metal]) => `${count} ${metal}`).join(" · ");

export const HOME = "https://topcontributor.dev";

export const README_TITLE = "README studio";
/** The button on a profile that leads to it. */
export const README_BUTTON = "Generate README";
export const README_TEXT = "Add cards, edit the text, then copy it into your profile README.";
/** After that, where there is room. */
export const README_NOTE = "Cards update by themselves and follow GitHub’s light or dark mode.";
/** @param {string} login */
export const readmePath = (login) => `${userPath(login)}/readme`;
/** What its page is called. It has no path of its own, as search engines should list the profile instead. @param {UserDetail} user */
export const readmePageView = ({ name, login }) => ({ title: `README for ${name ?? login} (@${login})`, description: `A GitHub profile README for @${login}, to edit, preview and copy.` });
/** What it looks like, and its code. In the browser one of them shows. Without scripts one is under the other, and the code can only be read. */
export const README_TABS = { edit: "Edit", preview: "Preview", code: "Markdown" };
/** What the preview, drawn by markdownView, leaves out. */
export const README_LIMITS = "Tables, HTML and images from other sites only show on GitHub.";
/** In place of a bio, for them to replace. */
export const README_ABOUT = "Write a few lines about yourself here.";

/** For the metals of the badges, as Markdown has no icons of ours. @type {Record<string, string>} */
const EMOJI = { gold: "🥇", silver: "🥈", bronze: "🥉", rose: "💖", violet: "⭐", ruby: "❤️" };

/** GitHub's names for the kinds of social account, as people know them. Others show their address. */
const SOCIALS = /** @type {Record<string, string>} */ ({
  TWITTER: "X", LINKEDIN: "LinkedIn", MASTODON: "Mastodon", BLUESKY: "Bluesky", FACEBOOK: "Facebook", INSTAGRAM: "Instagram",
  YOUTUBE: "YouTube", TWITCH: "Twitch", REDDIT: "Reddit", NPM: "npm", HOMETOWN: "Hometown",
});

/**
 * What a profile README says.
 * @param {UserDetail} user
 */
function readmeView(user) {
  /** @type {{ label: string, url: string }[]} */
  const links = [{ label: "GitHub", url: `https://github.com/${user.login}` }];
  // Such as "t.me/ann", for the same address over http and https, and with or without "www." or a last "/".
  const short = (/** @type {string} */ url) => url.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "");
  const add = (/** @type {string} */ label, /** @type {string | null} */ url) => {
    if (url && !links.some((link) => short(link.url).toLowerCase() === short(url).toLowerCase())) links.push({ label, url });
  };
  add("Website", safeLink(user.website));
  for (const { provider, url } of user.socials) {
    const link = safeLink(url);
    if (link) add(SOCIALS[provider] ?? short(link), link);
  }
  const { badges, years, place } = userView(user);
  const of = (/** @type {Period} */ period) => user.periods.find((one) => one.period === period) ?? { count: 0, rank: 0 };
  const [year, total] = [of("1y"), of("total")];
  const languages = [...new Set(user.top_repos.flatMap((repo) => repo.language ?? []))];
  const best = years.reduce((a, b) => (b.count > a.count ? b : a), { name: "", count: 0 });
  // Until every year is counted, neither the total nor the best year is known.
  const known = !user.missing_years;
  return {
    greeting: `Hi, I’m ${user.name?.trim() || user.login}`,
    about: { heading: "About me", text: user.bio?.trim() || README_ABOUT },
    facts: [
      user.company?.trim() && `Works at ${user.company.trim()}`,
      user.location?.trim() && `Based in ${user.location.trim()}`,
      `On GitHub since ${day(user.joined_at, { month: "long", year: "numeric" })}`,
      languages.length > 0 && `Languages: ${languages.join(", ")}`,
    ].flatMap((fact) => fact || []),
    // They don't update by themselves as the card does, so they come with their date.
    numbers: {
      heading: "GitHub in numbers",
      list: [
        total.count > 0 && `${known ? "" : "At least "}**${number(total.count)}** ${total.count === 1 ? "contribution" : "contributions"} in total, **${number(year.count)}** in the past year`,
        known && best.count > 0 && `Best year: **${best.name}**, with ${plural(best.count, "contribution")}`,
        year.count > 0 && `Longest streak in the past year: **${plural(longestStreak(user.days.counts), "day")}**`,
        year.count > 0 && `Rank **${number(year.rank)}** of ${number(user.tracked)} on TopContributor${place && user.country_rank ? `, and **${number(user.country_rank)}** of ${number(user.country_tracked)} in ${place}` : ""}`,
        `**${number(user.repos)}** ${user.repos === 1 ? "public repository" : "public repositories"} and **${number(user.followers)}** ${user.followers === 1 ? "follower" : "followers"}`,
      ].flatMap((line) => line || []),
      date: `As of ${day(user.refreshed_at, { day: "numeric", month: "long", year: "numeric" })}`,
    },
    achievements: { heading: "Achievements", list: badges.map((badge) => `${EMOJI[badge.metal]} **${badgeTitle(badge)}**: ${badge.note}`) },
    repos: {
      heading: "Top repositories",
      list: user.top_repos.flatMap((repo) => {
        const url = safeLink(repo.url);
        return url ? [{ name: repo.name, url, description: repo.description?.replace(/\s+/g, " ").trim() || "", about: [`★ ${number(repo.stars)}`, ...(repo.language ? [repo.language] : [])].join(" · ") }] : [];
      }),
    },
    contact: { heading: "Contact", links },
  };
}

/** A link in Markdown, where a bracket in the label or the address would end it. @param {string} label @param {string} url */
const mdLink = (label, url) => `[${label.replace(/[[\]]/g, "\\$&")}](${url.replace(/\(/g, "%28").replace(/\)/g, "%29")})`;

/** The big card in a README, drawn by src/readme.ts. @param {string} login @param {"dark" | "light"} theme */
export const cardSvgPath = (login, theme) => `${userPath(login)}/card.svg?theme=${theme}`;
/**
 * The big cards, each with everything about someone in a layout of its own. The sizes keep the page in place while they load.
 * The first has an address of its own. The ids of the others are in addresses, next to those of the badges, so they can't change.
 */
export const OVERVIEW = { id: "card", name: "Overview", note: "Calendar and achievements", alt: "ranks, contributions, streak and achievements", size: { width: 860, height: 368 } };
export const ACTIVITY = { id: "activity", name: "Activity", note: "Your past year as a graph", alt: "ranks, streak and a graph of the past year", size: { width: 860, height: 320 } };
export const PROJECTS = { id: "projects", name: "Projects", note: "Your top repositories", alt: "followers, rank, streak and top repositories", size: { width: 860, height: 340 } };
export const NEON = { id: "neon", name: "Neon", note: "Glowing, and always dark", alt: "ranks, contributions, streak and achievements in neon", size: { width: 860, height: 360 } };
export const CYBERPUNK = { id: "cyberpunk", name: "Cyberpunk", note: "Sharp, yellow and glitched", alt: "ranks, contributions, streak and achievements in a cyberpunk style", size: { width: 860, height: 360 } };
export const TACTILE = { id: "tactile", name: "Tactile", note: "Knobs, sliders and buttons", alt: "ranks, contributions, streak and achievements on a small device", size: { width: 860, height: 360 } };
export const DESK = { id: "desk", name: "Desk", note: "Wood, paper and brass", alt: "ranks, contributions, streak and achievements on a wooden desk", size: { width: 860, height: 360 } };
export const GLASS = { id: "glass", name: "Glass", note: "Frosted panes over color", alt: "ranks, contributions, streak and achievements on panes of glass", size: { width: 860, height: 360 } };
export const NEUBRUTALISM = { id: "neubrutalism", name: "Neubrutalism", note: "Loud blocks, hard shadows", alt: "ranks, contributions, streak and achievements in loud blocks with hard shadows", size: { width: 860, height: 360 } };
export const BLOCKS = { id: "blocks", name: "Blocks", note: "A bright, bold mosaic", alt: "ranks, contributions, streak and achievements in a mosaic of bright blocks", size: { width: 860, height: 360 } };
export const BENTO = { id: "bento", name: "Bento", note: "Tidy tiles, one fact each", alt: "ranks, contributions, streak and achievements in a bento grid", size: { width: 860, height: 360 } };
export const MAGAZINE = { id: "magazine", name: "Magazine", note: "A headline and a short story", alt: "ranks, contributions, streak and achievements on a page of a magazine", size: { width: 860, height: 360 } };
export const RETRO = { id: "retro", name: "Retro", note: "The space age of the 1970s", alt: "ranks, contributions, streak and achievements in a retro space age style", size: { width: 860, height: 360 } };
export const CHAOS = { id: "chaos", name: "Chaos", note: "Loud stickers, all over the place", alt: "ranks, contributions, streak and achievements on a pile of loud stickers", size: { width: 860, height: 360 } };
export const PRODUCT = { id: "product", name: "3D product", note: "A box and its spec sheet", alt: "ranks, contributions, streak and achievements as a 3D product", size: { width: 860, height: 360 } };
export const RADAR = { id: "radar", name: "Radar", note: "A display from a spaceship", alt: "ranks, contributions, streak and achievements around a radar", size: { width: 860, height: 430 } };
export const PIXEL = { id: "pixel", name: "Pixel art", note: "The screen of an old game", alt: "ranks, contributions, streak and achievements on the screen of a pixel art game", size: { width: 860, height: 360 } };
export const DIAGRAM = { id: "diagram", name: "Diagram", note: "Boxes at work, joined by arrows", alt: "ranks, contributions, streak and achievements as a diagram", size: { width: 860, height: 360 } };
export const FLOW = { id: "flow", name: "Flow", note: "The past year as a river", alt: "ranks, contributions, streak and achievements along a river of the past year", size: { width: 860, height: 360 } };
export const ISOMETRIC = { id: "isometric", name: "Isometric", note: "The past year as a city", alt: "ranks, contributions, streak and achievements beside an isometric city of the past year", size: { width: 860, height: 410 } };
export const PROFILE_CARDS = [OVERVIEW, ACTIVITY, PROJECTS, NEON, CYBERPUNK, TACTILE, DESK, GLASS, NEUBRUTALISM, BLOCKS, BENTO, MAGAZINE, RETRO, CHAOS, PRODUCT, RADAR, PIXEL, DIAGRAM, FLOW, ISOMETRIC];
/** The profile cards with a languages card to match, and what to say about that one. Each is drawn by its file in src/languages. @type {Record<string, string>} */
const LANGUAGE_STYLES = {
  // Cyberpunk
  cyberpunk: "Sharp, yellow and glitched",
  // Tactile
  tactile: "A screen and faders",
  // Desk
  desk: "Brass, paper and pencils",
  // Glass
  glass: "Frosted panes over color",
  // Neubrutalism
  neubrutalism: "Loud blocks, hard shadows",
  // Blocks
  blocks: "A bright, bold mosaic",
  // Bento
  bento: "Tidy tiles, one fact each",
  // Magazine
  magazine: "A headline and a table",
  // Retro
  retro: "The space age of the 1970s",
  // Chaos
  chaos: "Loud stickers, all over the place",
  // 3D product
  product: "A box and its spec sheet",
  // Radar
  radar: "A display from a spaceship",
  // Pixel art
  pixel: "The screen of an old game",
  // Diagram
  diagram: "Boxes at work, joined by arrows",
  // Flow
  flow: "One river, many arms",
  // Isometric
  isometric: "A tower for each language",
};
/**
 * The languages card in each style: four of its own, then those that match a profile card. `style` names what src/languages draws. Only the
 * first is among the stats, as the numbers are the same. Their ids are in people's READMEs.
 * @type {{ id: string, label: string, note?: string, style?: string }[]}
 */
export const LANGUAGE_CARDS = [
  { id: LANGUAGES, label: "Top languages" },
  { id: LANGUAGE_RINGS, label: "Language rings" },
  { id: LANGUAGE_NEON, label: "Neon languages", note: NEON.note },
  { id: "language-icons", label: "Language icons", note: "Soft tiles, with the share around each", style: "icons" },
  { id: "language-logos", label: "Language logos", note: "The logo of each, as large as its share", style: "logos" },
  ...PROFILE_CARDS.filter(({ id }) => id in LANGUAGE_STYLES).map(({ id, name }) => ({ id: `language-${id}`, label: `${name} languages`, note: LANGUAGE_STYLES[id], style: id })),
];
/** What the id of a single language with its logo begins with. */
export const LANGUAGE_LOGO = "language-logos/";
/** A language's name in an address, such as "cplusplus" and "jupyter-notebook". @param {string} name */
export const languageSlug = (name) => name.toLowerCase().replaceAll("+", "plus").replaceAll("#", "sharp").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
/** What the styles are called in their addresses: all but the first, which is among the other cards. */
export const LANGUAGE_STYLE_NAMES = LANGUAGE_CARDS.slice(1).map(({ id }) => id.replace("language-", ""));
/** @typedef {typeof OVERVIEW} ProfileCard */
/** @param {string} login @param {ProfileCard} card @param {"dark" | "light"} theme */
export const profileCardPath = (login, { id }, theme) => (id === OVERVIEW.id ? cardSvgPath(login, theme) : smallCardPath(login, id, theme));
/** A big card's code. @param {string} login @param {ProfileCard} [card] */
export const cardCode = (login, card = OVERVIEW) => [
  `<a href="${HOME}${userPath(login)}">`,
  "  <picture>",
  `    <source media="(prefers-color-scheme: dark)" srcset="${HOME}${profileCardPath(login, card, "dark")}">`,
  `    <img alt="@${login} on TopContributor: ${card.alt}" src="${HOME}${profileCardPath(login, card, "light")}">`,
  "  </picture>",
  "</a>",
].join("\n");
/** One badge or stat as a picture, drawn by src/readme.ts. The styles of the languages card have a folder of their own. @param {string} login @param {string} id @param {"dark" | "light"} theme */
export const smallCardPath = (login, id, theme) => `${userPath(login)}/${id.startsWith("language-") ? id.replace("-", "/") : `cards/${id}`}.svg?theme=${theme}`;
/**
 * All as wide, so that they line up: two in a row on a computer, and one that fills the line on a phone. The last 8 pixels
 * are empty, as a README has no other way to keep them apart.
 */
export const SMALL_CARD = { width: 390, height: 96 };
export const TALL_CARD = { width: 390, height: 212 };
/** @param {string} id */
const sizeOf = (id) => (id === ALL_PERIODS || LANGUAGE_CARDS.some((card) => card.id === id) ? TALL_CARD : SMALL_CARD);
/** The languages card in each style, for the studio, and after the one with the logos each language on its own. None if there are no languages. @param {UserDetail} user */
export function languageCards({ login, languages }) {
  if (!languages.length) return [];
  const names = languages.slice(0, 3).map(({ name }) => name).join(", ");
  const all = languages.reduce((sum, { repos }) => sum + repos, 0);
  /** @param {{ id: string, label: string }} card @param {string} name @param {string} note @param {{ width: number, height: number }} size */
  const offer = (card, name, note, size) => ({ id: card.id, name, note, size, code: smallCardCode(login, card), src: (/** @type {"dark" | "light"} */ theme) => smallCardPath(login, card.id, theme) });
  const single = languages.map(({ name, repos }) => offer({ id: LANGUAGE_LOGO + languageSlug(name), label: `${name} repositories` }, name, `${number(repos)} of ${plural(all, "repository", "repositories")}`, SMALL_CARD));
  return LANGUAGE_CARDS.flatMap((card) => [offer(card, card.label, card.note ?? names, TALL_CARD), ...(card.style === "logos" ? single : [])]);
}
/** Its code, on one line, so that lines in a row are cards in a row. Without its numbers, as the picture changes and this doesn't. @param {string} login @param {{ id: string, label: string }} card */
export const smallCardCode = (login, { id, label }) =>
  `<a href="${HOME}${userPath(login)}"><picture><source media="(prefers-color-scheme: dark)" srcset="${HOME}${smallCardPath(login, id, "dark")}"><img alt="${label} of @${login}" src="${HOME}${smallCardPath(login, id, "light")}" width="${sizeOf(id).width}"></picture></a>`;

/** @typedef {"full" | "simple" | "stats" | "showcase"} TemplateId */
/**
 * The READMEs to start from. The sketch says what each is made of, from top to bottom, for a small drawing of it.
 * @type {{ id: TemplateId, name: string, note: string, sketch: ("title" | "text" | "big" | "pair")[] }[]}
 */
export const README_TEMPLATES = [
  { id: "full", name: "Full", note: "Everything, with the big card", sketch: ["title", "text", "big", "text", "text"] },
  { id: "simple", name: "Simple", note: "About you and your links", sketch: ["title", "text", "text", "text"] },
  { id: "stats", name: "Stats", note: "Your numbers as cards", sketch: ["title", "pair", "pair", "pair"] },
  { id: "showcase", name: "Showcase", note: "Achievements and repositories", sketch: ["title", "big", "pair", "text"] },
];

/**
 * A template for each of the big cards with a style of its own, by the card's name. A README on GitHub has no colors or
 * fonts to pick, so the rest follows with emoji and the shape of its headings. The marks are for the greeting, about,
 * achievements, repositories and contact.
 * @typedef {{ card: ProfileCard, marks: [string, string, string, string, string], write?: (heading: string) => string, quote?: boolean, lines?: boolean }} ReadmeTheme
 */
const loud = (/** @type {string} */ text) => text.toUpperCase();
/** @type {ReadmeTheme[]} */
export const README_THEMES = [
  { card: NEON, marks: ["⚡", "💡", "🏆", "🔌", "💌"] },
  { card: CYBERPUNK, marks: ["🤖", "🧬", "🏆", "💾", "📡"], write: (text) => `\`${text.toLowerCase().replaceAll(" ", "_")}\`` },
  { card: TACTILE, marks: ["🎛️", "🎚️", "🏅", "🧰", "☎️"] },
  { card: DESK, marks: ["☕", "📝", "🏆", "📁", "📮"], quote: true },
  { card: GLASS, marks: ["🫧", "💧", "💎", "🧊", "🔗"] },
  { card: NEUBRUTALISM, marks: ["👋", "🟨", "🟥", "🟦", "🟩"], write: loud, lines: true },
  { card: BLOCKS, marks: ["🧱", "🟦", "🟨", "🟥", "🟩"] },
  { card: BENTO, marks: ["🍱", "🍙", "🍤", "🍣", "🍵"] },
  { card: MAGAZINE, marks: ["📰", "", "", "", ""], write: (text) => `_${text}_`, quote: true, lines: true },
  { card: RETRO, marks: ["🚀", "🪐", "🌟", "🛰️", "☎️"], quote: true },
  { card: CHAOS, marks: ["🤪", "💅", "🔥", "🧃", "📣"], write: (text) => `${loud(text)}!!!` },
  { card: PRODUCT, marks: ["📦", "📋", "🏅", "🔧", "🚚"], lines: true },
  { card: RADAR, marks: ["📡", "👩‍🚀", "🎖️", "🛸", "📻"], lines: true },
  { card: PIXEL, marks: ["🕹️", "👾", "🏆", "💾", "💬"], write: loud },
  { card: DIAGRAM, marks: ["🔷", "🔹", "🔹", "🔹", "🔹"], write: (text) => `${text} →` },
  { card: FLOW, marks: ["🌊", "💧", "🐚", "🚣", "⚓"] },
  { card: ISOMETRIC, marks: ["🏙️", "🏠", "🏆", "🏗️", "📫"] },
];

/**
 * What to paste into a GitHub profile README, in Markdown. GitHub picks the version of the cards for its own mode.
 * @param {UserDetail} user
 * @param {string} [template] One of README_TEMPLATES, or the card of one of README_THEMES.
 */
export function readmeCode(user, template = "full") {
  const { greeting, about, facts, numbers, achievements, repos, contact } = readmeView(user);
  const { login } = user;
  const bullets = (/** @type {string[]} */ lines) => lines.map((line) => `- ${line}`).join("\n");
  // On lines after each other, so that they stand in rows.
  const cards = (/** @type {{ id: string, label: string }[]} */ list) => list.map((card) => smallCardCode(login, card)).join("\n");
  const hello = `# ${greeting}`;
  const big = cardCode(login);
  const repoList = bullets(repos.list.map((repo) => `${mdLink(`**${repo.name}**`, repo.url)}${repo.description ? `: ${repo.description}` : ""} · ${repo.about}`));
  const repositories = repos.list.length ? [`## ${repos.heading}`, repoList] : [];
  const linkList = contact.links.map((link) => mdLink(link.label, link.url)).join(" · ");
  const links = [`## ${contact.heading}`, linkList];
  const badges = badgesOf(user);
  const parts = {
    full: () => [
      hello, `## ${about.heading}`, about.text, bullets(facts), big,
      `## ${numbers.heading}`, bullets(numbers.list), `_${numbers.date}_`,
      ...(achievements.list.length ? [`## ${achievements.heading}`, bullets(achievements.list)] : []),
      ...repositories, ...links,
    ],
    simple: () => [hello, about.text, bullets(facts), ...links],
    // Those with every period and the languages are higher than the others, so they go last.
    stats: () => [hello, about.text, `## ${numbers.heading}`, cards([...statsOf(user)].sort((a, b) => Number(a.wide ?? false) - Number(b.wide ?? false))), ...links],
    showcase: () => [hello, about.text, big, ...(badges.length ? [`## ${achievements.heading}`, cards(badges)] : []), ...repositories, ...links],
  };
  if (template in parts) return parts[/** @type {TemplateId} */ (template)]().join("\n\n");
  const { card, marks, write = String, quote, lines } = README_THEMES.find((theme) => theme.card.id === template) ?? README_THEMES[0];
  const sections = [
    [about.heading, `${quote ? about.text.replace(/^/gm, "> ") : about.text}\n\n${bullets(facts)}`],
    [achievements.heading, bullets(achievements.list)],
    [repos.heading, repoList],
    [contact.heading, linkList],
  ].map(([heading, text], i) => text && `## ${`${marks[i + 1]} ${write(heading)}`.trim()}\n\n${text}`).filter(Boolean);
  // The card has the numbers, and unlike text, it keeps them up to date.
  return [`# ${marks[0]} ${greeting}`, cardCode(login, card), sections.join(lines ? "\n\n---\n\n" : "\n\n")].join("\n\n");
}

/**
 * An element of the preview, for the Worker and the browser to each draw in their own way. The tags and attributes
 * only ever come from the functions below, never from what someone typed.
 * @typedef {string | { tag: string, props: Record<string, string | number>, children: MarkdownNode[] }} MarkdownNode
 */
/** @param {string} tag @param {Record<string, string | number>} props @param {MarkdownNode[]} children @returns {MarkdownNode} */
const node = (tag, props = {}, children = []) => ({ tag, props, children });

/** Deeper than this, it stays text: nobody means to, and it could go on until the browser gives up. */
const DEEPEST = 8;
const FENCE = /^ {0,3}(`{3,}|~{3,})/;
const HEADING = /^ {0,3}(#{1,6})(?:\s+(.*))?$/;
const RULE = /^ {0,3}([-*_])(?:[ \t]*\1){2,}[ \t]*$/;
const QUOTE = /^ {0,3}> ?/;
const ITEM = /^( *)([-*+]|\d{1,9}[.)])( +|$)/;
const HTML = /^ {0,3}<(?!https?:)[a-z/!]/i;
/** What ends a paragraph without an empty line. @param {string} line */
const startsBlock = (line) => [FENCE, HEADING, RULE, QUOTE, ITEM, HTML].some((start) => start.test(line));

/** Drawn like GitHub's headings. Not real ones, so that the page keeps its own outline. @param {number} level @param {string} text @param {number} depth */
const heading = (level, text, depth) => node("p", { class: `h${Math.min(level, 3)}` }, inline(text, depth));

/**
 * The Markdown that people write in a README, as elements. It covers the common part of what GitHub does.
 * @param {string} text
 * @param {number} [depth]
 * @param {number[]} [starts] Gets the line that each of the elements starts on.
 * @returns {MarkdownNode[]}
 */
export function markdownView(text, depth = 0, starts = []) {
  const lines = text.replace(/\r\n?/g, "\n").replace(/\t/g, "    ").split("\n");
  if (depth > DEEPEST) return [text];
  /** @type {MarkdownNode[]} */
  const nodes = [];
  let i = 0;
  /** The lines from here on, until one that doesn't fit. @param {(line: string) => boolean} fits */
  const take = (fits) => {
    const from = i;
    while (i < lines.length && fits(lines[i])) i++;
    return lines.slice(from, i);
  };
  let from = 0;
  while (i < lines.length) {
    if (nodes.length > starts.length) starts.push(from);
    from = i;
    const line = lines[i];
    if (!line.trim()) {
      i++;
      continue;
    }
    const fence = FENCE.exec(line)?.[1];
    if (fence) {
      i++;
      const code = take((one) => !(one.trim().startsWith(fence) && !one.trim().replaceAll(fence[0], "")));
      i++;
      nodes.push(node("pre", {}, [node("code", {}, [code.join("\n")])]));
      continue;
    }
    const title = HEADING.exec(line);
    if (title) {
      i++;
      nodes.push(heading(title[1].length, (title[2] ?? "").replace(/(^|\s)#+\s*$/, ""), depth));
    } else if (RULE.test(line)) {
      i++;
      nodes.push(node("hr"));
    } else if (QUOTE.test(line)) {
      nodes.push(node("blockquote", {}, markdownView(take((one) => QUOTE.test(one)).map((one) => one.replace(QUOTE, "")).join("\n"), depth + 1)));
    } else if (ITEM.test(line)) {
      nodes.push(list());
    } else if (HTML.test(line)) {
      const html = take((one) => !!one.trim()).join("\n");
      const [, login, id = OVERVIEW.id] = CARD.exec(html) ?? [];
      const children = login ? [] : inline(html, depth);
      if (login) nodes.push(cardView(login, PROFILE_CARDS.find((card) => card.id === id) ?? OVERVIEW));
      else if (children.some((child) => typeof child !== "string" || child.trim())) nodes.push(node("p", {}, children));
    } else {
      i++;
      const text = [line, ...take((one) => !!one.trim() && !startsBlock(one) && !UNDERLINE.test(one))].join("\n").trim();
      const under = UNDERLINE.exec(lines[i] ?? "")?.[1];
      if (under) i++;
      nodes.push(under ? heading(under[0] === "=" ? 1 : 2, text, depth) : node("p", text === README_ABOUT ? { class: "missing" } : {}, inline(text, depth)));
    }
  }
  if (nodes.length > starts.length) starts.push(from);
  return nodes;

  function list() {
    const first = /** @type {RegExpExecArray} */ (ITEM.exec(lines[i]));
    const [margin, ordered] = [first[1].length, /\d/.test(first[2])];
    /** @type {string[][]} */
    const items = [];
    let width = 0;
    for (; i < lines.length; i++) {
      const line = lines[i];
      const item = ITEM.exec(line);
      const indent = line.length - line.trimStart().length;
      if (item && !RULE.test(line) && indent < (items.length ? width : Infinity)) {
        if (indent < margin || /\d/.test(item[2]) !== ordered) break;
        width = item[0].length;
        items.push([line.slice(width)]);
      } else if (!line.trim()) {
        // An empty line only belongs to the list if more of it follows.
        const next = lines.slice(i + 1).find((one) => one.trim());
        if (next === undefined || !(ITEM.test(next) || next.startsWith(" ".repeat(width)))) break;
        items[items.length - 1].push("");
      } else if (indent >= width) items[items.length - 1].push(line.slice(width));
      else if (lines[i - 1].trim() && !startsBlock(line)) items[items.length - 1].push(line.trimStart());
      else break;
    }
    return node(ordered ? "ol" : "ul", ordered ? { start: parseInt(first[2], 10) } : {}, items.map((item) => {
      const text = item.join("\n").replace(/^\[([ x])\] /i, (_, done) => (done === " " ? "☐ " : "☑ "));
      const [start, ...rest] = markdownView(text, depth + 1);
      // The first paragraph goes right after the bullet.
      const words = typeof start === "object" && start.tag === "p" && !String(start.props.class ?? "").startsWith("h") ? start.children : start === undefined ? [] : [start];
      return node("li", {}, [...words, ...rest]);
    }));
  }
}

/** Under a line of text, it makes that a heading. */
const UNDERLINE = /^ {0,3}(=+|-+) *$/;
/** The address of a big card from this site. */
const CARD = /https:\/\/topcontributor\.dev\/users\/([\w-]+)\/(?:card|cards\/(activity|projects|neon|cyberpunk|tactile|desk|glass|neubrutalism|blocks|bento|magazine|retro|chaos|product|radar|pixel|diagram|flow|isometric))\.svg/;

/** Both versions, as GitHub has one for each mode. The page's theme shows one of them. @param {string} login @param {ProfileCard} card */
const cardView = (login, card) =>
  node("a", { class: "preview", href: userPath(login), "data-card": card.id, "aria-label": `Card of @${login}` }, /** @type {("dark" | "light")[]} */ (["dark", "light"]).map((theme) =>
    node("img", { class: theme, src: profileCardPath(login, card, theme), alt: `Card of @${login} in ${theme} mode`, ...card.size, loading: "lazy" })));

/** @param {string} login @param {string} id @returns {MarkdownNode} */
const smallCardView = (login, id) =>
  node("a", { class: "mini", href: userPath(login), "data-card": id }, /** @type {("dark" | "light")[]} */ (["dark", "light"]).map((theme) =>
    node("img", { class: theme, src: smallCardPath(login, id, theme), alt: `Card of @${login}: ${id}`, ...sizeOf(id), loading: "lazy" })));

/** Whether there is nothing but small cards in it, so that another one can join them. @param {MarkdownNode} view */
export const isCardRow = (view) =>
  typeof view === "object" && view.tag === "p" && view.children.length > 0 && view.children.every((child) => (typeof child === "string" ? !child.trim() : child.props.class === "mini"));

/** An image that isn't ours can't load here, as the page only allows its own. Its description stands in for it. @param {string} alt */
const imageView = (alt) => node("span", { class: "image" }, [alt.trim() || "Image"]);

/** Each kind of thing within a line, by name. */
const INLINE = new RegExp(
  [
    String.raw`<a [^<>]*>\s*<picture>\s*<source [^<>]*>\s*<img [^<>]*https://topcontributor\.dev/users/(?<login>[\w-]+)/(?:cards/(?<card>[\w-]+)|language/(?<style>[\w-]+(?:/[\w-]+)?))\.svg[^<>]*>\s*</picture>\s*</a>`,
    String.raw`\\(?<escaped>[!-/:-@[-\x60{-~])`,
    String.raw`(?<ticks>\x60+)(?<code>[^\x60]|[^\x60][\s\S]*?[^\x60])\k<ticks>(?!\x60)`,
    String.raw`!\[(?<alt>[^\]]*)\]\([^)]*\)`,
    String.raw`\[(?<label>(?:\\.|!\[[^\]]*\]\([^)]*\)|[^\\[\]])+)\]\(\s*<?(?<url>[^\s)>]+)[^)]*\)`,
    String.raw`<(?<auto>https?:[^\s<>]+)>`,
    String.raw`<img\b(?<img>[^<>]*)>`,
    String.raw`(?<br><br\s*/?>|(?: {2,}|\\)\n)`,
    String.raw`(?<html><!--[\s\S]*?-->|</?[a-z][^<>]*>)`,
    String.raw`\*\*(?=\S)(?<bold>[\s\S]*?\S)\*\*(?!\*)`,
    String.raw`(?<![\p{L}\d_])__(?=\S)(?<bold2>[\s\S]*?\S)__(?![\p{L}\d_])`,
    String.raw`~~(?=\S)(?<struck>[\s\S]*?\S)~~`,
    String.raw`\*(?=[^\s*])(?<em>(?:\*\*[^*]+\*\*|[^*])*?[^\s*])\*(?!\*)`,
    String.raw`(?<![\p{L}\d_])_(?=[^\s_])(?<em2>[^_]*[^\s_])_(?![\p{L}\d_])`,
    String.raw`(?<bare>https?://[^\s<]*[^\s<?!.,:;*_~)"'])`,
  ].join("|"),
  "giu",
);

/** @param {string} text @param {number} depth @param {boolean} [linked] Within a link, where there can't be another. @returns {MarkdownNode[]} */
function inline(text, depth, linked = false) {
  if (depth > DEEPEST) return [text];
  const within = (/** @type {string} */ text) => inline(text, depth + 1, linked);
  /** Only to web addresses, and to mail. @param {string} url @param {MarkdownNode[]} children @returns {MarkdownNode[]} */
  const link = (url, children) => {
    const href = /^mailto:/i.test(url) ? url : /^https?:/i.test(url) ? safeLink(url) : null;
    return href && !linked ? [node("a", { href, rel: "noopener nofollow ugc" }, children)] : children;
  };
  /** @type {MarkdownNode[]} */
  const nodes = [];
  let end = 0;
  const plain = (/** @type {string} */ part) => part && nodes.push(part.replace(/\n/g, " "));
  for (const match of text.matchAll(INLINE)) {
    const is = /** @type {Record<string, string | undefined>} */ (match.groups);
    plain(text.slice(end, match.index));
    end = match.index + match[0].length;
    const bold = is.bold ?? is.bold2;
    const em = is.em ?? is.em2;
    const card = is.style ? `language-${is.style}` : is.card;
    if (is.login && card) nodes.push(linked ? imageView(card) : smallCardView(is.login, card));
    else if (is.escaped) nodes.push(is.escaped);
    else if (is.code) nodes.push(node("code", {}, [is.code.replace(/\n/g, " ").replace(/^ (.*\S.*) $/, "$1")]));
    else if (is.alt !== undefined) nodes.push(imageView(is.alt));
    else if (is.label && is.url) nodes.push(...link(is.url, inline(is.label, depth + 1, true)));
    else if (is.auto ?? is.bare) nodes.push(...link(/** @type {string} */ (is.auto ?? is.bare), [/** @type {string} */ (is.auto ?? is.bare)]));
    else if (is.img !== undefined) nodes.push(imageView(/\balt\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(is.img)?.slice(1).find(Boolean) ?? ""));
    else if (is.br) nodes.push(node("br"));
    else if (bold) nodes.push(node("b", {}, within(bold)));
    else if (is.struck) nodes.push(node("s", {}, within(is.struck)));
    else if (em) nodes.push(node("em", {}, within(em)));
  }
  plain(text.slice(end));
  return nodes;
}

/** @param {Days} days */
export function monthsOf({ start, counts }) {
  const first = Date.parse(start);
  /** @type {Map<string, { label: string, name: string, count: number }>} */
  const months = new Map();
  counts.forEach((count, i) => {
    const date = first + i * 86_400_000;
    const name = day(date, { month: "long", year: "numeric" });
    const month = months.get(name) ?? { label: day(date, { month: "short" }), name, count: 0 };
    month.count += count;
    months.set(name, month);
  });
  return [...months.values()];
}

/** The best rank in the history, the latest one if there are several. @param {RankDay[]} history @param {Period} period */
export function bestRank(history, period) {
  let index = 0;
  history.forEach(({ ranks }, i) => {
    if (ranks[period] <= history[index].ranks[period]) index = i;
  });
  const { day: date, ranks } = history[index];
  return { index, rank: ranks[period], text: `Best rank, on ${day(date)}` };
}

/** Instead of a chart, which takes two days. @param {RankDay[]} history */
export const rankNote = ([only]) =>
  only ? `Rank ${number(only.ranks[DEFAULT_PERIOD])} on ${day(only.day)}. The chart starts with the next day.` : "Ranks are saved once a day. The first is still to come.";

/** @param {UserList} list @param {string} place */
function aboutCountry({ period, country, countries, matches, users }, place) {
  const at = countries.findIndex((one) => one.country === country);
  if (at < 0) return `Nobody from ${place} is on this leaderboard yet. Add the first GitHub user to start the ranking.`;
  const { count } = countries[at];
  const [first, ...others] = users.filter((user) => user.count > 0).slice(0, 3);
  return [
    `This leaderboard ranks ${plural(matches, "GitHub user")} from ${place} by daily, weekly, monthly, yearly and all-time activity.`,
    count > 0 && `They made ${plural(count, "contribution")} ${SPANS[period]}, which puts ${place} at number ${number(at + 1)} of ${plural(countries.length, "country", "countries")}.`,
    first && `${namesOf([first])} leads with ${number(first.count)}${others.length ? `, ahead of ${namesOf(others)}` : ""}.`,
  ].filter(Boolean).join(" ");
}

/** @param {UserList} list */
function aboutEveryone({ tracked, countries, leaders }) {
  const [first, ...others] = leaders.slice(0, 3);
  // By users, as the order of the list depends on the period.
  const most = [...countries].sort((a, b) => b.users - a.users || (a.country < b.country ? -1 : 1)).slice(0, 3);
  return [
    "TopContributor is an open leaderboard of GitHub top contributors worldwide, ranked across 24 hours, 7 days, 1 month, 1 year and all time.",
    most.length > 0 && `It tracks ${plural(tracked, "user")} from ${plural(countries.length, "country", "countries")}, most of all from ${and.format(most.map((one) => `${countryName(one.country)} (${number(one.users)})`))}.`,
    first && `${namesOf([first])} leads the past 7 days${others.length ? `, ahead of ${namesOf(others)}` : ""}.`,
  ].filter(Boolean).join(" ");
}

/**
 * What a list says, and where it is.
 * @param {UserList} list
 * @param {string} q What was searched for.
 */
export function listView(list, q) {
  const { period, page, country, matches, tracked, users } = list;
  const place = country ? countryName(country) : "";
  const inPlace = place && ` in ${place}`;
  const hasMore = page * list.pageSize < matches;

  // A period only sorts the same people anew, so page 1 counts as one page whatever the period. Later pages count
  // for the default period only. Search results and empty countries aren't pages at all.
  const indexable = !q && !(country && !matches) && (page === 1 || period === DEFAULT_PERIOD);
  /** @param {number} to */
  const at = (to) => (indexable ? listPath({ country, page: to }) : undefined);

  const name = place ? `Top GitHub Contributors in ${place}` : SITE;
  // Google asks for a description of its own for each page, with facts from the page.
  const active = users.filter(({ count }) => count > 0);
  const top = namesOf((place ? active : list.leaders).slice(0, 3));
  const from = (page - 1) * list.pageSize + 1;
  const description =
    page > 1
      ? `Page ${page} of ${number(Math.max(1, Math.ceil(matches / list.pageSize)))}: users ${number(from)} to ${number(Math.min(from + users.length - 1, matches))} of ${number(matches)} GitHub top contributors${inPlace} ${SPANS[period]}, from ${namesOf(users.slice(0, 1))} to ${namesOf(users.slice(-1))}.`
      : place
        ? `Top GitHub contributors and top commits in ${place}: ${plural(matches, "user")}${top && `, led by ${top}`}. Ranked over 24 hours, 7 days, 1 month, 1 year and all time.`
        : `Track GitHub top contributors and top commits: ${plural(tracked, "user")}${list.countries.length ? ` from ${plural(list.countries.length, "country", "countries")}` : ""}, ranked from daily to all time.${top && ` Leading the past 7 days: ${top}.`}`;

  // The first three stand above the list, unless it shows search results, a later page, or has nobody else with a medal.
  const three = users.slice(0, 3);
  const podium = page === 1 && !q && three.length === 3 && three.every(medalOf) ? three : [];

  const leaders = !place ? list.leaders : page === 1 && !q ? active.slice(0, 4) : [];
  const count = place ? matches : tracked;

  return {
    place,
    title: page > 1 ? `${name} · Page ${page}` : place ? `${name} · Commits Leaderboard` : name,
    description,
    /** Its one true address. Lists without one stay out of search engines. */
    path: at(page),
    prev: page > 1 ? at(page - 1) : undefined,
    next: hasMore ? at(page + 1) : undefined,
    hasMore,
    podium,
    subtitle: !place
      ? "Discover top GitHub commits and contributions over 24 hours, 7 days, 1 month, 1 year and all time. Anyone can be added."
      : matches
        ? `${plural(matches, "user")}${inPlace} ranked by GitHub commits and contributions over 24 hours, 7 days, 1 month, 1 year and all time. Anyone can be added.`
        : `Nobody from ${place} is on the leaderboard yet. Anyone can be added.`,
    /** The faces beside the button, and the two lines next to them. */
    proof: {
      leaders,
      count,
      unit: `${count === 1 ? "user" : "users"} ${place ? `in ${place}` : "ranked"}`,
      note: `${leaders.length > 1 ? `Top ${leaders.length}` : "Leader"} ${place ? `in ${place}` : "over the past 7 days"}`,
    },
    label: place ? `${place} top GitHub contributors leaderboard` : "Top GitHub contributors leaderboard",
    caption: `Top GitHub contributors and commits${inPlace} (${PERIODS[period]})`,
    empty: q ? `Nobody${inPlace || " on the leaderboard"} matches. They may not be added yet.` : `Nobody${inPlace} is on the leaderboard yet.`,
    /** Headings and paragraphs under the first page. */
    about: q || page > 1 ? [] : [
      {
        heading: `Top GitHub contributors${inPlace}`,
        text: place ? aboutCountry(list, place) : aboutEveryone(list),
      },
      {
        heading: "How GitHub top commits are counted",
        text: "Counts come from each profile’s GitHub contribution calendar—tracking top commits, pull requests, issues and reviews per UTC day—and refresh automatically.",
      },
      {
        heading: "Open to every contributor",
        text: "Anyone can add a GitHub username or profile link to compare top commit streaks, yearly totals and ranks globally or by country.",
      },
    ],
  };
}

/** The most people that the creator can give something to at once. */
export const GIVE_LIMIT = 50;
/** The longest reason, in characters. */
export const REASON_LIMIT = 120;
/** Such as "Until 31 Jan 2027". @param {string} until */
export const untilText = (until) => `Until ${day(until)}`;
/** Under the name of a gift that waits: why, and until when. @param {Gift} gift */
export const offerText = ({ reason, until }) => [reason, until && untilText(until)].filter(Boolean).join(" · ") || "From TopContributor";
/** What a gift is called. @param {string} gift */
export const giftName = (gift) => (isAward(gift) ? AWARDS[gift].name : `Border of ${gift.slice(GIVEN_BORDER.length)}`);

/**
 * Who a gift is for. Without any of these, it is for everyone.
 * @typedef {{ claimed: boolean, country: string | null, least: number }} Terms
 */
/**
 * Why someone doesn't get it, by the keys of SKIPPED. Null if they do. The server decides, and the form says so before.
 * @param {{ claimed: boolean, country: string | null, year: number }} person `year` has the contributions of the past year. @param {Terms} terms
 */
export const unfit = (person, { claimed, country, least }) =>
  claimed && !person.claimed ? "claimed" : country && person.country !== country ? "country" : person.year < least ? "year" : null;
/** Why someone was skipped. */
export const SKIPPED = {
  nobody: "not on the leaderboard",
  claimed: "profile not claimed",
  country: "not in that country",
  year: "too few contributions",
  none: "didn’t have it",
};

/** The years whose border the creator of the site can give, newest first: since GitHub began. */
export const borderYears = () => Array.from({ length: new Date().getUTCFullYear() - 2007 }, (_, i) => String(new Date().getUTCFullYear() - i));
/** @param {unknown} value @returns {value is string} */
export const isBorderYear = (value) => typeof value === "string" && borderYears().includes(value);

/** Before the year of a border that the creator gave, among what they can give. */
export const GIVEN_BORDER = "border-";
/** Whether the creator can give it: a badge, or the border of a year such as "border-2025". @param {unknown} value @returns {value is Award | `border-${string}`} */
export const isGift = (value) => isAward(value) || (typeof value === "string" && value.startsWith(GIVEN_BORDER) && isBorderYear(value.slice(GIVEN_BORDER.length)));

/** Whether they ended the year first in their country. Other ways to a border are the claim and the creator of the site. @param {UserDetail} user @param {string | null} year */
export const wonYear = (user, year) => user.country_places.some(({ period, country, rank }) => period === year && country === user.country && rank === 1);

/** What a user's page says, and where it is. @param {UserDetail} user */
export function userView(user) {
  const name = user.name ?? user.login;
  const place = user.country ? countryName(user.country) : "";
  const wins = user.country_places.map(({ period }) => period).filter((period) => /^\d{4}$/.test(period) && wonYear(user, period));
  const yearlyBorderYears = [...new Set([...wins, ...(user.claim_border ? [user.claim_border] : []), ...(user.given_borders ?? [])])].sort();
  const yearlyBorder = user.border_year === "default" ? null : user.border_year && yearlyBorderYears.includes(user.border_year) ? user.border_year : yearlyBorderYears.at(-1) ?? null;
  const yearlyStyle = yearlyBorder === null ? null : Number(yearlyBorder) % 12;
  const { counts } = user.days;
  const active = counts.filter(Boolean).length;
  /** @param {Period} period */
  const of = (period) => user.periods.find((one) => one.period === period) ?? { count: 0, rank: 0 };
  const [year, total] = [of("1y"), of("total")];
  // From the first year with a contribution. Later years without any stay, so that gaps show.
  const years = Object.entries(user.years);
  const first = years.findIndex(([, count]) => count > 0);
  const months = monthsOf(user.days);

  /** The page in words. */
  function aboutUser() {
    const joined = `${name} (@${user.login}) joined GitHub in ${day(user.joined_at, { month: "long", year: "numeric" })}`;
    if (!total.count) return [`${joined}. No contributions show on the profile yet.`];
    const [bestYear, most] = years.reduce((a, b) => (b[1] > a[1] ? b : a));
    // Until every year is counted, neither the total nor the best year is known.
    const known = !user.missing_years;
    const lines = [`${joined} and has made ${known ? "" : "at least "}${plural(total.count, "contribution")} since.${known && first >= 0 ? ` The best year was ${bestYear}, with ${number(most)}.` : ""}`];
    if (!year.count) return lines;
    const busiest = months.reduce((a, b) => (b.count > a.count ? b : a), months[0]);
    lines.push(
      `The past year brought ${plural(year.count, "contribution")}, which is rank ${number(year.rank)} of ${number(user.tracked)} on this leaderboard${place && user.country_rank ? ` and rank ${number(user.country_rank)} of ${number(user.country_tracked)} in ${place}` : ""}.` +
        (busiest ? ` The busiest month was ${busiest.name}, with ${number(busiest.count)}, and the longest streak lasted ${plural(longestStreak(counts), "day")}.` : ""),
    );
    return lines;
  }

  return {
    name,
    place,
    badges: badgesOf(user),
    /** For who is in the top 3 of any period: the metal of their crown, after the best of those ranks. */
    crown: MEDALS.find((metal) => user.periods.some((place) => medalOf(place) === metal)),
    yearlyBorder,
    yearlyStyle,
    yearlyTitle: `${wonYear(user, yearlyBorder) ? "Country Yearly #1 ·" : yearlyBorder === user.claim_border ? "Claimed in" : "Given by TopContributor ·"} ${yearlyBorder}`,
    yearlyBorderYears,
    title: `${user.name ? `${user.name} (@${user.login})` : `@${user.login}`} · GitHub Commits, Contributions & Rank`,
    description: `${name} made ${plural(year.count, "GitHub commit and contribution", "GitHub commits and contributions")} in the past year, rank ${number(year.rank)} of ${number(user.tracked)} top contributors${place && user.country_rank ? ` (#${number(user.country_rank)} in ${place})` : ""}, and ${number(total.count)} in total${first < 0 ? "" : ` since ${years[first][0]}`}.`,
    path: userPath(user.login),
    website: safeLink(user.website),
    streak: currentStreak(counts),
    active,
    years: first < 0 ? [] : years.slice(first).map(([label, count]) => ({ label, name: label, count })),
    months,
    about: { heading: `About ${name} on GitHub`, text: aboutUser() },
    nearby: `Ranked near ${name}${user.nearby.country ? ` in ${place}` : ""}`,
    /** Empty if we don't know the country. */
    countryRank: place && user.country_rank ? `Rank ${number(user.country_rank)} of ${number(user.country_tracked)} in ${place}` : "",
    /** The same, with the rank to stand out. */
    countryPlace: place && user.country_rank ? { rank: `#${number(user.country_rank)}`, of: `of ${number(user.country_tracked)} in ${place}` } : null,
    /** As they wrote it, unless it's only the country, which the rank already names. */
    location: user.country_rank && user.location?.trim() === place ? null : user.location,
    followers: plural(user.followers, "follower"),
    repos: plural(user.repos, "public repository", "public repositories"),
    joined: day(user.joined_at, { month: "short", year: "numeric" }),
    activeDays: `${number(active)} of the last ${number(counts.length)}`,
    activity: `Active ${number(active)} of the last ${number(counts.length)} days (${Math.round((active / (counts.length || 1)) * 100)}%)`,
  };
}

/** For someone who isn't on the leaderboard. @param {string} login */
export const missingUser = (login) => ({ title: "User not found", heading: `${login} isn’t on the leaderboard`, text: "If this is a GitHub user, you can add them." });

/**
 * Midnight where the visitor is: these are in the time zone of their device, so they only mean something in the browser.
 * The popup in newyear.js counts down to `at`, and is over at `until`.
 */
export const NEW_YEAR = {
  from: new Date(2026, 11, 25).getTime(),
  at: new Date(2027, 0, 1).getTime(),
  until: new Date(2027, 0, 2).getTime(),
};
/** As in "UTC+5:30". @param {number} offset In minutes, from getTimezoneOffset(): less than 0 to the east. */
export function utcOffset(offset) {
  const minutes = Math.abs(offset);
  return `UTC${offset ? (offset < 0 ? "+" : "−") + Math.floor(minutes / 60) : ""}${minutes % 60 ? `:${String(minutes % 60).padStart(2, "0")}` : ""}`;
}
/** @param {string | null} country */
export function midnightIn(country) {
  if (!country) return "Midnight where you are";
  const name = countryName(country);
  const the = /^(United|Philippines|Bahamas|Maldives|Gambia|Seychelles|Comoros|Isle of)|(Netherlands|Islands|Territory|Territories|Republic)$/.test(name);
  return `Midnight in ${the ? "the " : ""}${name}`;
}
/** For a clock. Null once there is none left. @param {number} ms */
export function timeLeft(ms) {
  if (ms <= 0) return null;
  // Up, so that it says 1 until the very end.
  const total = Math.ceil(ms / 1000);
  return { total, days: Math.floor(total / 86_400), hours: Math.floor(total / 3600) % 24, minutes: Math.floor(total / 60) % 60, seconds: total % 60 };
}

export const REPO_URL = "https://github.com/pphatlabs/contributors";

export const FAQ_PAGE = {
  path: "/faq",
  title: "FAQ · How GitHub Contributions Are Counted & Ranked",
  description: "How this GitHub contributors leaderboard counts and ranks people, how to add yourself, how often counts update, and why private contributions or a country may be missing.",
  subtitle: "How people are counted and ranked, and how to join them.",
};

/** For the FAQ page, its structured data and /llms.txt. @type {{ question: string, answer: string, link?: { text: string, href: string } }[]} */
export const FAQ = [
  {
    question: "What is TopContributor?",
    answer: "An open leaderboard of GitHub users, ranked by their contributions over 24 hours, 7 days, 1 month, 1 year and all time. It ranks the people who were added to it, not everyone on GitHub.",
  },
  {
    question: "How do I add myself or someone else?",
    answer: "Choose “Add a user” on the leaderboard and enter a GitHub username or profile link. You don’t need to sign in. Organizations can’t be added.",
    link: { text: "Go to the leaderboard", href: "/" },
  },
  {
    question: "Can I claim my profile, or leave the leaderboard?",
    answer: "Yes, both. Sign in with GitHub to show that a profile is yours. It then gets a mark, and you can have your own rank in the weekly email, or take yourself off the leaderboard so that nobody can add you again.",
    link: { text: "Claim your profile", href: "/claim" },
  },
  {
    question: "What counts as a contribution?",
    answer: "Whatever GitHub counts on a profile’s contribution calendar, such as commits, pull requests, issues and code reviews. The numbers come straight from GitHub.",
  },
  {
    question: "How do I earn the Contributor badge?",
    answer: "Add your profile to the leaderboard. The badge is earned automatically when GitHub lists your account as a contributor to this repository. That list refreshes about once an hour, so it can take that long to appear. No one needs to award it manually.",
  },
  {
    question: "How do I earn the Lover badge?",
    answer: "Star this project on GitHub, and have your profile on the leaderboard. The badge appears within about an hour. If you take the star back, the badge goes too.",
    link: { text: "Star it on GitHub", href: REPO_URL },
  },
  {
    question: "Why are my private contributions missing?",
    answer: "They only count if you show them on your GitHub profile. Turn on private contributions in your profile’s contribution settings, and they are included the next time your counts update.",
  },
  {
    question: "How often do the counts update?",
    answer: "Usually about once an hour. When many people are on the leaderboard, it can take longer.",
  },
  {
    question: "Why does “24h” show more than today’s contributions?",
    answer: "GitHub reports contributions per day, not per hour, and days are in UTC. Each period is today so far plus the days before it, so “24h” covers yesterday and today.",
  },
  {
    question: "How are ranks decided?",
    answer: "People are sorted by their number of contributions in the chosen period, and those with the same number share a rank. If you choose a country, ranks are within that country.",
  },
  {
    question: "How is my country decided?",
    answer: "From the location on your GitHub profile. If it doesn’t name a place we recognize, you have no country, but you are still ranked worldwide. Change your location on GitHub, and it follows at the next update.",
  },
  {
    question: "How is a streak counted?",
    answer: "A streak is the number of UTC days in a row with at least one contribution, within the past year. Today doesn’t break it while it is still empty.",
  },
  {
    question: "Can I get the top 10 by email?",
    answer: "Yes. Subscribe with your email address and confirm it, and the week’s top 10 arrives every Monday, or in the days after if many people subscribe. Each email has a link to unsubscribe.",
    link: { text: "Subscribe", href: "/subscribe" },
  },
  {
    question: "Is there an API?",
    answer: "Yes. The lists and profiles are available as JSON, without a key.",
    link: { text: "Read about the API", href: `${REPO_URL}#api` },
  },
];

/** @param {string} year */
export const winnersPath = (year) => `/winners/${year}`;

/**
 * Who was first in the most months, if anyone was more than once. Several people when they tied.
 * @param {Winners["countries"][number]["months"]} months
 */
function mostMonths(months) {
  /** @type {Map<string, { winner: Winner, months: string[] }>} */
  const tally = new Map();
  for (const { month, winners } of months) {
    for (const winner of winners) {
      const one = tally.get(winner.login) ?? { winner, months: [] };
      // Not "Sept", as en-GB has it.
      one.months.push(day(`${month}-01`, { month: "long" }).slice(0, 3));
      tally.set(winner.login, one);
    }
  }
  const most = Math.max(0, ...[...tally.values()].map((one) => one.months.length));
  return most > 1 ? [...tally.values()].filter((one) => one.months.length === most) : [];
}

/**
 * What the winners page says, for src/pages.ts and public/winners.js.
 * @param {Winners} winners
 */
export function winnersView({ year, years, countries }) {
  const over = countries.some(({ podium }) => podium.length > 0);
  return {
    title: `${year} Top GitHub Contributors by Country · Yearly & Monthly Winners`,
    description: `Who ended ${year} as the top GitHub contributors of ${and.format(countries.map(({ country }) => countryName(country)))}, and who was #1 at the end of each month.`,
    path: winnersPath(year),
    heading: `${year} winners`,
    em: "by country.",
    subtitle: over
      ? `The top 3 of each country when ${year} ended, and its #1 of each month. A country counts once at least 5 people there contributed in that month or year.`
      : `The #1 of each country at the end of each month of ${year} so far. The top 3 of the year follow when it ends.`,
    countries: countries.map(({ country, podium, months }) => ({
      country,
      name: countryName(country),
      podium: podium.map((winner) => ({ ...winner, metal: MEDALS[winner.rank - 1] })),
      months: months.map(({ month, winners }) => ({ month, name: day(`${month}-01`, { month: "long" }), winners })),
      most: mostMonths(months),
    })),
    /** Other years, newest first. */
    others: years.filter((other) => other !== year),
  };
}

export const SUBSCRIBE_PAGE = {
  path: "/subscribe",
  title: "Weekly Email · Top 10 GitHub Contributors",
  description: "Get the week’s top 10 GitHub contributors by email every Monday: who leads, how much they did and who moved up. Free, and one click to unsubscribe.",
};

/** @type {Record<MailProblem, string>} */
const MAIL_PROBLEMS = {
  email: "That isn’t an email address we can use. Check it, then try again.",
  busy: "That’s a lot of tries at once. Wait a minute, then try again.",
  full: "Many people subscribed today, and we can’t send more emails. Try again tomorrow.",
  failed: "We couldn’t send the email. Try again later.",
};

/** From the form to the first email. */
export const MAIL_STEPS = ["Enter your email", "Confirm it", "Read it on Monday"];

/**
 * What the pages about the weekly email say. `step` is where someone is in MAIL_STEPS, and one beyond them is done. The forms are sent by the browser itself, and src/index.ts answers
 * with the address of the next page.
 * @param {string} pathname
 * @param {URLSearchParams} params
 * @returns {{ title: string, description?: string, path?: string, heading: string, em: string, text: string, error?: string, step?: number, again?: boolean, form?: { action: string, button: string, email?: boolean } }}
 */
export function mailView(pathname, params) {
  const token = params.get("token");
  if (pathname.startsWith("/claim")) {
    if (params.has("done")) return { title: "Your rank by email", heading: "Your rank is", em: "on its way.", text: "It is in the next weekly email, on Monday or in the days after." };
    if (!token) return { title: "Link expired", heading: "This link has", em: "expired.", text: "Sign in and enter the address again, and we’ll send a new one." };
    return { title: "Confirm your rank by email", heading: "One last", em: "click.", text: "Confirm that you want this person’s rank in the weekly email to your address. If you aren’t subscribed yet, this also subscribes you.", form: { action: `/claim/email/confirm?token=${encodeURIComponent(token)}`, button: "Confirm" } };
  }
  if (pathname.startsWith("/unsubscribe")) {
    if (params.has("gifts") && params.has("done")) return { title: "Unsubscribed", heading: "No more", em: "emails.", text: "The address is deleted, your profile isn’t verified any more, and we won’t email you about gifts. You can turn it on again on your profile." };
    if (params.has("gifts") && token) return { title: "Unsubscribe", heading: "No more emails", em: "about gifts?", text: "This deletes the email address that GitHub gave us. Your profile then loses the verified badge. You keep what you were given.", form: { action: `/unsubscribe?gifts&token=${encodeURIComponent(token)}`, button: "Unsubscribe" } };
    if (params.has("done")) return { title: "Unsubscribed", heading: "You’re", em: "unsubscribed.", text: "Your email address is deleted. You won’t get the weekly top 10 anymore." };
    if (!token) return { title: "Unsubscribe", heading: "Which", em: "address?", text: "Open the unsubscribe link in one of our emails. It knows which address to delete." };
    return { title: "Unsubscribe", heading: "Leave the", em: "weekly top 10?", text: "This deletes your email address. You can subscribe again at any time.", form: { action: `/unsubscribe?token=${encodeURIComponent(token)}`, button: "Unsubscribe" } };
  }
  if (pathname.startsWith("/subscribe/confirm")) {
    if (!token) return { title: "Link expired", heading: "This link has", em: "expired.", text: "Enter your address again, and we’ll send you a new one.", step: 0, form: { action: "/subscribe", button: "Subscribe", email: true } };
    return { title: "Confirm your email", heading: "One last", em: "click.", text: "Confirm that you want the week’s top 10 GitHub contributors by email.", step: 1, form: { action: `/subscribe/confirm?token=${encodeURIComponent(token)}`, button: "Confirm" } };
  }
  if (params.has("sent")) return { title: "Check your inbox", heading: "Check your", em: "inbox.", text: "If this address isn’t subscribed yet, an email is on its way. Open it and confirm. If you can’t find it, look in the spam folder.", step: 1, again: true };
  if (params.has("confirmed")) return { title: "Subscribed", heading: "You’re", em: "subscribed.", text: "The next top 10 reaches you on Monday, or in the days after.", step: 2 };
  const problem = params.get("problem") ?? "";
  return {
    title: SUBSCRIBE_PAGE.title,
    description: SUBSCRIBE_PAGE.description,
    path: params.size ? undefined : SUBSCRIBE_PAGE.path,
    heading: "The top 10,",
    em: "every Monday.",
    text: "The week’s top GitHub contributors in one short email: who leads, how much they did and who moved up.",
    error: Object.hasOwn(MAIL_PROBLEMS, problem) ? MAIL_PROBLEMS[/** @type {MailProblem} */ (problem)] : undefined,
    step: 0,
    form: { action: "/subscribe", button: "Subscribe", email: true },
  };
}

export const PRIVACY_PAGE = {
  path: "/privacy",
  title: "Privacy Policy · TopContributor",
  description: "What TopContributor stores about people on the leaderboard and about subscribers to the weekly email, who else sees it, and how to have it deleted.",
  subtitle: "What we store, why, and how to have it deleted.",
  updated: "2027-01-03",
};

/** Keep it true: if what the Worker stores or sends changes, change this and the date above. @type {{ heading: string, text: string[] }[]} */
export const PRIVACY = [
  {
    heading: "If you subscribe to the weekly email",
    text: [
      "We store your email address, when you subscribed and confirmed it, and which email you got last and when. We use them only to send you the week’s top 10, and we never sell or share them for advertising.",
      "You only get it after you confirm your address. An address that isn’t confirmed is deleted within 8 days.",
      "Every weekly email has an unsubscribe link. Using it deletes your address from our database at once.",
    ],
  },
  {
    heading: "If you are on the leaderboard",
    text: [
      "Anyone can add a GitHub user. We then store what their GitHub profile shows to everyone: account number, username, name, photo address, bio, company, location, website, social accounts, followers, number of repositories, their 4 most-starred repositories, how many of their repositories are in each programming language, join date and contribution counts. We also store any badge or border we gave you, with the reason and until when, including the badge for starring this project on GitHub. We work out a country from the location, save ranks once a day, and draw a picture from these for links to the profile. To show the icon of their website, our server gets it from there and keeps it for a day. The website doesn’t learn who looks at the profile.",
      "It updates from GitHub, usually about once an hour. If the GitHub account is deleted, we delete its profile, picture, badges and rank history too.",
      "To be taken off the leaderboard while keeping your account, claim your profile and choose to leave. That deletes your profile, picture, badges, rank history and the email address from GitHub here. Apps where a link was shared may keep their own copy of the picture. We keep your GitHub account number, so that nobody can add you again, and your sign-in with your username until you sign out, or for 7 days after you signed in.",
      "Leaving doesn’t end the weekly email. If you subscribed, you still get the top 10, without your own rank, until you unsubscribe.",
    ],
  },
  {
    heading: "If you claim your profile",
    text: [
      "You sign in at GitHub, which tells us your account number and username. We get no access to your code or anything private, and don’t keep the key that GitHub gives us.",
      "If you accept this policy when you sign in, or later on your profile, GitHub also tells us the main email address of your account. We store it with your account number and when you accepted, and use it only to show that your profile is verified, without showing the address, to welcome you once by email, and to tell you about a badge or border we gave you. You can turn that off at any time, on your Manage tab or with the link in those emails. That deletes the address and takes the verified badge away, and we keep only your account number and that you said no, so that we don’t ask again. You can also sign in and manage your profile without it.",
      "We store that the profile is claimed, and when, and how you set up your profile: its border, its achievements and the order of its cards. To keep you signed in, we store your account number and username, and set one cookie. Both end after 7 days or when you sign out. Another cookie lasts up to 10 minutes while you sign in.",
      "If you ask for your rank in the weekly email, we store the email address with your GitHub account number, and write to the address to confirm it. A request that isn’t confirmed is deleted within 8 days. Once it is confirmed, you can undo the link at any time.",
    ],
  },
  {
    heading: "If you just visit",
    text: [
      "There are no ads, and we set no cookies unless you claim your profile.",
      "We count visits with Cloudflare Web Analytics, from our host. It sets no cookies and doesn’t follow you across sites. For each page it records the address, the page you came from, your browser and the country your IP address belongs to, and how fast the page loaded. We see only totals.",
      "If you switch to the light or dark theme, your browser remembers the choice. It stays there and never reaches us.",
      "Your IP address is used for a moment to limit how often one visitor can send a form. Our host also keeps technical logs of requests for a short time, to find errors.",
      "Adding accounts can be switched off for some countries. For that, we look at the country that your IP address belongs to when you add someone or sign in, which we don’t store, and at the location on the GitHub profile that is added.",
      "Around New Year, the country that your IP address belongs to picks the photo and the flag in our countdown. We don’t store it. If your browser’s time zone is from another country, that one is used, and the time zone stays in your browser.",
    ],
  },
  {
    heading: "Who else is involved",
    text: [
      "Cloudflare hosts the site and its database. Resend delivers the emails, so it receives the addresses we write to and keeps its own records of what it sent.",
      "Profile photos and the photos in our New Year countdown load from GitHub, and the Web Story loads its player from Google’s AMP servers. Your browser asks them directly, so they see your IP address.",
    ],
  },
];

/** Said to people in a banned country, or whose own account is from one. The countries are in the secret BANNED_COUNTRIES. */
export const BANNED = "Adding accounts isn’t available in your country. You can still view everything.";

/** @type {Record<string, string>} */
const CLAIM_PROBLEMS = {
  ...MAIL_PROBLEMS,
  busy: "You asked for this a few times already. Try again tomorrow.",
  noemail: "You’re signed in, but your main email address at GitHub isn’t verified. Verify it in GitHub’s settings, and try again.",
  emailoff: "You’re signed in, but GitHub didn’t let us read your email address. That is most likely a problem on our side. Try again later.",
  signin: "The sign-in didn’t work or was cancelled. Try again.",
  github: "GitHub didn’t answer. Try again in a moment.",
  border: "That border isn’t unlocked. End a year first in your country to unlock it.",
  sections: "The cards weren’t saved. Keep at least one on, or reload the page and try again.",
  badges: "The achievements weren’t saved. Reload the page and try again.",
  gift: "Nothing was given. Choose who gets it, and at least one badge or border.",
  name: "Nothing was given, as one of those isn’t a GitHub username.",
  one: "Nothing was given. Choose one person, or switch to several people.",
  many: `Nothing was given. That is more than ${GIVE_LIMIT} people at once.`,
  terms: "Nothing was given. The last day can’t be in the past, and the contributions have to be a whole number.",
  gone: "That gift isn’t there any more.",
  error: "Something went wrong. Check if it was saved, and try again in a moment.",
  country: BANNED,
  off: "Signing in isn’t available right now. Try again later.",
};

/** What people can do with their profile. */
export const CLAIM_TEXT = {
  crumb: "Claim",
  add: "Add me to the leaderboard",
  claim: "Claim this profile",
  manage: "Manage your profile",
  badges: "Choose what everyone sees on your profile and README cards, and in what order. New ones come last.",
  sections: "Choose which ones everyone sees, and in what order. At least one stays on. One with nothing to show is left out.",
  tabs: { overview: "Overview", manage: "Manage", give: "Give away" },
  border: "The ring around your photo. Pick the default, always your newest, or any year you have.",
  defaultBorder: "Default border",
  editBorder: "Edit border",
  reset: "Reset",
  resetTitle: "Back to the default order, with everything on",
  weekly: "Your own rank and count every Monday, next to the top 10. We ask the address to confirm first.",
  weeklyOn: "Your rank and count are in your email every Monday, next to the top 10.",
  weeklyState: { on: "On, every Monday", off: "Off" },
  creator: "Only you see this",
  give: "Give away",
  giveText: "A badge shows first on their profile. A border goes around their photo, and they can switch to another one they have.",
  to: { one: "One person", several: "Several people", all: "Everyone" },
  recipient: { one: "Anyone on the leaderboard.", several: `Up to ${GIVE_LIMIT}, separated by commas.`, all: "Everyone who is on the leaderboard now and fits the terms. Who joins later doesn’t get it." },
  person: {
    find: "Name or GitHub username",
    list: "People on the leaderboard",
    nobody: "Nobody with that name is on the leaderboard.",
    year: "contributions in the past year",
    has: "Has:",
    hasNone: "Has no badge or border from you yet",
    skipped: "Won’t get it:",
    change: "Change",
    another: "Add another person",
    clear: "Clear",
    most: "the most at once",
    full: `That is the most at once: ${GIVE_LIMIT} people.`,
    /** @param {number} n */
    drop: (n) => `Remove ${number(n)} who won’t get it`,
  },
  sure: { give: "Give this to everyone on the leaderboard who fits the terms?", take: "Take this away from everyone who has it?" },
  terms: {
    claimed: "Only who claimed their profile",
    country: "Only who is in this country",
    anyCountry: "Any country",
    findCountry: "Search countries",
    noCountry: "No country with that name",
    least: "At least this many contributions in the past year",
    until: "Last day (UTC)",
    untilNote: "Leave it empty to give it forever.",
    untilPicked: "The gift goes away by itself after it.",
    forever: "Forever",
    lasts: [{ text: "1 week", days: 7 }, { text: "1 month", months: 1 }, { text: "3 months", months: 3 }, { text: "1 year", months: 12 }],
    reason: "Reason",
    reasonNote: "Everyone can read it, in the badge’s pop-up.",
    accept: "They have to accept it",
    acceptNote: "It waits on their Manage tab, and shows nowhere until they do.",
    mail: "Tell them by email",
    mailNote: "Only reaches who accepted emails about gifts. We know nobody else’s address.",
  },
  offer: "A gift for you",
  /** Whether we may email them about gifts. `ask` is until they answer. */
  giftMail: {
    ask: { note: "We updated our privacy policy", title: "Share your email to be verified", text: ["If you accept our ", ", GitHub gives us your email address. Your profile then has the verified badge, and we write to welcome you and when you get a gift. You can turn it off at any time, which takes the badge away."], yes: "Accept", no: "No, thanks" },
    title: "Verified by email",
    on: "Your profile has the verified badge, and we email you there when you get a gift. Turning it off deletes the address and takes the badge away.",
    turnOn: "Turn on",
    turnOff: "Turn off",
  },
  policy: "privacy policy",
  accept: "Accept and sign in",
  signIn: ["“Accept” means that you accept our ", ", and that GitHub gives us your email address. Your profile then gets the verified badge, and we write to welcome you and when you get a gift. You can turn that off at any time. Without your email, you can manage your profile, but it isn’t verified. Either way, we get no access to your code."],
  leave: "This deletes your profile and its rank history here. Nobody can add you again, except yourself.",
};

/**
 * What the pages at /claim and at claimPath say to those who have yet to claim the profile. Its owner gets manageView instead. `who` is in the picture, and `signIn` is there for those who have to.
 * @param {Account} account @param {URLSearchParams} params
 */
export function claimView({ available, user, profile }, params) {
  const problem = params.get("problem") ?? "";
  const signsIn = !user || (profile && !profile.mine);
  const error = Object.hasOwn(CLAIM_PROBLEMS, problem) ? CLAIM_PROBLEMS[problem] : signsIn && !available ? CLAIM_PROBLEMS.off : undefined;
  const base = { error, notice: /** @type {string | undefined} */ (undefined), who: profile ?? (user && { ...user, claimed: user.listed }), signIn: /** @type {{ accept: string, href: string, text: string } | undefined} */ (undefined) };
  if (profile && !profile.mine) {
    const { login, claimed } = profile;
    const title = claimed ? `Manage @${login}` : `Claim @${login}`;
    return {
      ...base,
      title,
      heading: title,
      text: user
        ? `You’re signed in as @${user.login}. If @${login} is also yours, sign in with that account.`
        : claimed
          ? `This profile is claimed. If it’s yours, sign in to GitHub as @${login} to manage it.`
          : `Is this you? Sign in to GitHub as @${login} to show that this profile is yours. With another account, you claim that one’s profile instead, and are added if you aren’t listed yet.`,
      signIn: available ? { accept: acceptPath(login), href: `/auth/github?login=${encodeURIComponent(login)}`, text: user ? "Use another account without email" : "Sign in without email" } : undefined,
    };
  }
  if (!user) {
    const title = "Claim your profile";
    return { ...base, title, heading: title, text: "Sign in with GitHub to claim your profile. If you aren’t on the leaderboard yet, signing in adds you.", signIn: available ? { accept: acceptPath(), href: "/auth/github", text: "Sign in without email" } : undefined };
  }
  // Somebody else added them after they signed in.
  if (!user.listed && profile) return { ...base, title: `Claim @${profile.login}`, heading: `Claim @${profile.login}`, text: "You’re signed in with this account, so you can claim the profile right away." };
  return { ...base, title: "Profile not listed", heading: "Profile not listed", text: params.has("removed") ? "Your profile and rank history were deleted. It can take up to an hour for every page to update. Only you can add your profile again." : `@${user.login} isn’t on the leaderboard. Only you can add yourself back if you left.` };
}

/** Beside the title of a list with switches. @param {number} shown @param {number} all */
export const shownText = (shown, all) => `${number(shown)} of ${number(all)} shown`;

const mention = (/** @type {string} */ login) => `@${login}`;
/** What became of giving something to people, from the address that src/index.ts goes on to. Empty if that isn't it. @param {URLSearchParams} params */
function givenText(params) {
  const list = (/** @type {string} */ key) => (params.get(key) ?? "").split(",").filter((entry) => /^[a-z\d][a-z\d_-]{0,38}(:[a-z]+)?$/i.test(entry));
  const [given, taken] = [list("given"), list("taken")];
  // To everyone, it is only how many.
  const many = (/** @type {string} */ key) => (/^\d{1,9}$/.test(params.get(key) ?? "") ? Number(params.get(key)) : undefined);
  const [all, unfitting, lost] = [many("all"), many("unfit"), many("lost")];
  const waits = params.has("waits") ? " It shows once they accept it on their Manage tab, unless they had it already." : "";
  const [mailed, unmailed] = [many("mailed"), many("unmailed")];
  const mail = [
    params.get("mailed") === "failed" && " The email about it couldn’t be sent.",
    mailed !== undefined && (mailed ? ` ${plural(mailed, "email")} sent.` : unmailed ? "" : " No email sent: no known address, or nothing new for them."),
    unmailed && ` ${plural(unmailed, "email")} not sent, as today’s are used up.`,
  ].filter(Boolean).join("");
  if (all !== undefined) return `${all ? `Given to ${plural(all, "person", "people")}.${waits}` : "Nobody got it."}${mail}${unfitting ? ` ${plural(unfitting, "person doesn’t", "people don’t")} fit the terms.` : ""}`;
  if (lost !== undefined) return lost ? `Taken away from ${plural(lost, "person", "people")}.` : "Nothing changed. Nobody had it.";
  const skipped = list("skipped").map((entry) => entry.split(":")).filter(([, why]) => Object.hasOwn(SKIPPED, why ?? ""));
  return [
    given.length > 0 && `Given to ${and.format(given.map(mention))}.${waits}${mail}`,
    taken.length > 0 && `Taken away from ${and.format(taken.map(mention))}.`,
    skipped.length > 0 && `${given.length || taken.length ? "" : "Nothing changed. "}Skipped: ${skipped.map(([login, why]) => `${mention(login)} (${SKIPPED[/** @type {keyof typeof SKIPPED} */ (why)]})`).join(", ")}.`,
  ].filter(Boolean).join(" ");
}

/** What became of the last form on the Manage tab of someone's own profile. @param {URLSearchParams} params @param {boolean} [creator] */
export function manageView(params, creator = false) {
  const problem = params.get("problem") ?? "";
  const done = ["sent", "border", "badges", "sections", "accepted", "declined", "reset"].find((key) => params.has(key)) ?? (["on", "off"].includes(params.get("mail") ?? "") ? `mail-${params.get("mail")}` : undefined);
  return {
    error: Object.hasOwn(CLAIM_PROBLEMS, problem) ? CLAIM_PROBLEMS[problem] : undefined,
    notice: (creator && givenText(params)) || (done && {
      sent: "Check your inbox and confirm. If there is no email, look in the spam folder. We send at most one email a day.",
      border: "Profile border saved.",
      badges: "Achievements saved.",
      sections: "Cards saved.",
      accepted: "It’s yours. It shows on your profile now.",
      declined: "Gift declined.",
      reset: "Back to the default.",
      "mail-on": "Thank you. Your profile is verified, and we’ll email you when you get a gift.",
      "mail-off": "Your address isn’t stored, and your profile isn’t verified. You can change that below at any time.",
    }[done]) || undefined,
  };
}

/** The lines of each icon, in a box of 24 by 24. */
export const ICONS = {
  arrow: "M7 7h10v10M7 17 17 7",
  up: "M5 12l7-7 7 7M12 19V5",
  crown: "M11.562 3.266a.5.5 0 0 1 .876 0L15.39 8.87a1 1 0 0 0 1.516.294L21.183 5.5a.5.5 0 0 1 .798.519l-2.834 10.246a1 1 0 0 1-.956.734H5.81a1 1 0 0 1-.957-.734L2.02 6.02a.5.5 0 0 1 .798-.519l4.276 3.664a1 1 0 0 0 1.516-.294z",
  globe: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20M2 12h20M12 2a15 15 0 0 1 0 20 15 15 0 0 1 0-20",
  sun: "M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41",
  moon: "M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9",
  search: "M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16M21 21l-4.3-4.3",
  close: "M18 6 6 18M6 6l12 12",
  plus: "M12 5v14M5 12h14",
  check: "m5 12.5 4.5 4.5L19 7.5",
  minimize: "M5 12h14",
  restore: "M4 9h11v11H4zM9 9V4h11v11h-5",
  down: "M12 5v14M19 12l-7 7-7-7",
  envelope: "M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2M2.5 7.5 12 13.5l9.5-6",
  grip: "M9 5h.01M9 12h.01M9 19h.01M15 5h.01M15 12h.01M15 19h.01",
  left: "M19 12H5M12 19l-7-7 7-7",
  chevron: "m6 9 6 6 6-6",
  chevronLeft: "m15 6-6 6 6 6",
  chevronRight: "m9 6 6 6-6 6",
  company: "M3 21h18M5 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16M15 9h2a2 2 0 0 1 2 2v10M9 7h2M9 11h2M9 15h2",
  pin: "M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11M12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5",
  people: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8",
  repos: "M4 19V5a2.5 2.5 0 0 1 2.5-2.5H20v19H6.5a2.5 2.5 0 0 1 0-5H20",
  joined: "M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2",
  commit: "M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8M2 12h6M16 12h6",
  copy: "M10 8h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2V10a2 2 0 0 1 2-2M4 16a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2",
  github: "M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.4 5.4 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65S8.93 17.38 9 18v4M9 18c-4.51 2-5-2-7-2",
  heading: "M6 12h12M6 20V4M18 20V4",
  bold: "M6 12h9a4 4 0 0 1 0 8H7a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h7a4 4 0 0 1 0 8",
  italic: "M19 4h-9M14 20H5M15 4 9 20",
  quote: "M17 6H3M21 12H8M21 18H8M3 12v6",
  brackets: "m16 18 6-6-6-6M8 6l-6 6 6 6",
  link: "M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71",
  bullets: "M3 12h.01M3 18h.01M3 6h.01M8 12h13M8 18h13M8 6h13",
  numbers: "M10 12h11M10 18h11M10 6h11M4 10h2M4 6h1v4M6 18H4c0-1 2-2 2-3s-1-1.5-2-1",
  tasks: "M13 5h8M13 12h8M13 19h8M3 17l2 2 4-4M3 7l2 2 4-4",
  award: "M12 14a6 6 0 1 0 0-12 6 6 0 0 0 0 12M15.5 12.9 17 22l-5-3-5 3 1.5-9.1",
  trophy: "M6 9H4.5a2.5 2.5 0 0 1 0-5H6M18 9h1.5a2.5 2.5 0 0 0 0-5H18M6 4h12v5a6 6 0 0 1-12 0zM12 15v5M8 20h8",
  code: "m8 9-3 3 3 3M16 9l3 3-3 3M13.5 7l-3 10",
  idcard: "M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2M8.5 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4M5.5 16a3 3 0 0 1 6 0M15 10h3.5M15 14h3.5",
  layout: "M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2M3 9h18M9 21V9",
  bars: "M6 20v-6M12 20V4M18 20V10",
  heart: "M12 20.5S3 15 3 8.7A4.7 4.7 0 0 1 12 6.8 4.7 4.7 0 0 1 21 8.7C21 15 12 20.5 12 20.5",
  star: "m12 3 2.7 5.7 6.3.8-4.6 4.3 1.2 6.2-5.6-3.1L6.4 20l1.2-6.2L3 9.5l6.3-.8z",
  flame: "M12 3q1 4 4 6.5t3 5.5a1 1 0 0 1-14 0 5 5 0 0 1 1-3 1 1 0 0 0 5 0c0-2-1.5-3-1.5-5q0-2 2.5-4",
  share: "M21 5a3 3 0 1 1-6 0 3 3 0 0 1 6 0M9 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0M21 19a3 3 0 1 1-6 0 3 3 0 0 1 6 0M8.6 13.5l6.8 4M15.4 6.5l-6.8 4",
};
