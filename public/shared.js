/**
 * What the Worker (src/pages.ts) and the scripts here both need, so that a page says the same before and
 * after they draw it. It runs in both, so nothing in it may touch the document or the Worker's own things.
 *
 * @import { Days, Period, RankDay, Role, UserDetail, UserList } from "../src/api"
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

/** The most days in a row. @param {number[]} counts */
export function longestStreak(counts) {
  let [longest, now] = [0, 0];
  for (const count of counts) longest = Math.max(longest, (now = count ? now + 1 : 0));
  return longest;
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

/** What a user's page says, and where it is. @param {UserDetail} user */
export function userView(user) {
  const name = user.name ?? user.login;
  const place = user.country ? countryName(user.country) : "";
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
    followers: plural(user.followers, "follower"),
    repos: plural(user.repos, "public repository", "public repositories"),
    joined: day(user.joined_at, { month: "short", year: "numeric" }),
    activity: `Active ${number(active)} of the last ${number(counts.length)} days (${Math.round((active / (counts.length || 1)) * 100)}%)`,
  };
}

/** For someone who isn't on the leaderboard. @param {string} login */
export const missingUser = (login) => ({ title: "User not found", heading: `${login} isn’t on the leaderboard`, text: "If this is a GitHub user, you can add them." });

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
    question: "What counts as a contribution?",
    answer: "Whatever GitHub counts on a profile’s contribution calendar, such as commits, pull requests, issues and code reviews. The numbers come straight from GitHub.",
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
    question: "Is there an API?",
    answer: "Yes. The lists and profiles are available as JSON, without a key.",
    link: { text: "Read about the API", href: `${REPO_URL}#api` },
  },
];
