import { countries } from "./countries.js";
import { api, avatar, bar, countryName, flag, h, icon, number, plural, roleBadge } from "./dom.js";

export const PERIODS = { "24h": "24h", "7d": "7 days", "1m": "1 month", "1y": "1 year", total: "Total" };
const DEFAULT = "7d";
export const MEDALS = ["gold", "silver", "bronze"];

// The Worker marks the front page for the opening. It plays once, however often the list is redrawn.
let opening = document.querySelector(".hero.intro");
const still = matchMedia("(prefers-reduced-motion: reduce)");

const address = ({ period, country, q, page = 1 }) => {
  const params = new URLSearchParams();
  if (period !== DEFAULT) params.set("period", period);
  if (country) params.set("country", country);
  if (q) params.set("q", q);
  if (page > 1) params.set("page", String(page));
  return params.size ? `/?${params}` : "/";
};

const notFoundPage = () => ({
  title: "Page not found",
  description: "GitHub Top Contributors & Top Commits Leaderboard",
  noindex: true,
  nodes: [h("div", { class: "empty page" }, h("h1", {}, "Page not found"), h("a", { class: "btn", href: "/" }, "Go to the leaderboard"))],
});

export async function leaderboard(params, { go, openAdd }) {
  const period = Object.hasOwn(PERIODS, params.get("period") ?? "") ? params.get("period") : DEFAULT;
  const q = (params.get("q") ?? "").trim();
  const rawCountry = (params.get("country") ?? "").toUpperCase();
  if (rawCountry && !/^[A-Z]{2}$/.test(rawCountry)) return notFoundPage();
  const country = rawCountry;

  const rawPage = params.get("page");
  if (rawPage !== null && (!/^[1-9]\d*$/.test(rawPage) || Number(rawPage) > 1_000_000)) return notFoundPage();
  const start = rawPage ? Number(rawPage) : 1;

  const load = (page) => api(`/users?${new URLSearchParams({ period, country, q, page })}`);
  // Coming back to a list that was scrolled through brings back as much of it as there was.
  let page = Math.max(start, history.state?.pages ?? start);
  let answers;
  try {
    answers = await Promise.all(Array.from({ length: page - start + 1 }, (_, i) => load(start + i)));
  } catch (err) {
    if (err.status === 400 && country) return notFoundPage();
    throw err;
  }
  const [list, ...earlier] = answers;
  if (start > 1 && !list.users.length) return notFoundPage();

  const strip = countries(list, (code) => address({ period, country: code, q }));
  const placeName = country && countryName(country);
  const place = placeName && ` in ${placeName}`;

  let timer;
  const search = (event) => {
    clearTimeout(timer);
    const { value } = event.target;
    timer = setTimeout(() => {
      const now = new URLSearchParams(location.search);
      if (location.pathname === "/" && value.trim() !== (now.get("q") ?? "")) go(address({ period: now.get("period") ?? DEFAULT, country, q: value.trim() }), { replace: true, top: false });
    }, 250);
  };

  const medalOf = (user) => user.count > 0 && MEDALS[user.rank - 1];
  const picture = (user, size, eager = false) => {
    const image = avatar(user.avatar_url, size, { eager });
    return medalOf(user) ? h("i", { class: "ring" }, image, user.rank === 1 && icon("crown")) : image;
  };
  const handle = (user) => h("small", {}, `@${user.login}`, user.country && !country && flag(user.country, { role: "img", "aria-label": countryName(user.country), title: countryName(user.country) }));

  const row = (user) => {
    const medal = medalOf(user);
    return h("tr", { class: medal && `medal ${medal}` },
      h("td", { class: "rank" }, h("span", {}, number(user.rank))),
      h("td", { class: "who" },
        h("a", { href: `/users/${encodeURIComponent(user.login)}` },
          picture(user, 38),
          h("span", {}, h("span", { class: "name" }, h("b", {}, user.name ?? user.login), roleBadge(user.role)), handle(user)))),
      h("td", { class: "count" }, h("span", { class: "score" }, bar(user.count / (list.top || 1)), h("b", {}, number(user.count)))),
      h("td", { class: "go", "aria-hidden": "true" }, icon("arrow")));
  };

  // The first three stand above the list, unless it shows search results, a later page, or has nobody else with a medal.
  const leaders = list.users.slice(0, 3);
  const podium = start === 1 && !q && leaders.length === 3 && leaders.every(medalOf) ? leaders : [];
  const step = (user) =>
    h("li", { class: `step ${medalOf(user)}` },
      h("a", { href: `/users/${encodeURIComponent(user.login)}` },
        picture(user, 96, true),
        h("span", { class: "spot" }, h("span", { class: "sr" }, "Rank "), number(user.rank)),
        h("b", { class: "title" }, user.name ?? user.login),
        handle(user),
        h("span", { class: "total" }, h("b", {}, number(user.count)), h("small", {}, user.count === 1 ? "contribution" : "contributions")),
        roleBadge(user.role)));

  const body = h("tbody");
  const shown = new Set(podium.map(({ login }) => login));
  const status = h("p", { role: "status" });
  const prevLink = start > 1 && h("a", { class: "btn", href: address({ period, country, q, page: start - 1 }) }, "Previous");
  const more = h("a", {
    class: "btn",
    href: address({ period, country, q, page: page + 1 }),
    "data-more": true,
    onclick: (event) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button) return;
      event.preventDefault();
      next();
    },
  }, "Show more");
  const problem = h("p", { class: "error", role: "alert" });
  const append = ({ users, matches, pageSize }) => {
    // Ranks can shift between two loads, which would show someone twice.
    body.append(...users.filter(({ login }) => !shown.has(login) && shown.add(login)).map(row));
    const done = page * pageSize >= matches;
    const startRank = (start - 1) * pageSize + 1;
    const endRank = Math.min(startRank + shown.size - 1, matches);
    const label = start > 1 && matches > 0
      ? [h("b", {}, `${number(startRank)}–${number(endRank)}`), ` of ${number(matches)}`]
      : [h("b", {}, number(done ? shown.size : Math.min(shown.size, matches))), done ? "" : ` of ${number(matches)}`];
    status.replaceChildren(...[...label, ` ${matches === 1 ? "user" : "users"}${place}${q ? ` matching “${q}”` : ""}`, !country && !q && list.unplaced > 0 && ` · ${number(list.unplaced)} without a country`].filter(Boolean));
    more.hidden = done;
    if (!done) more.href = address({ period, country, q, page: page + 1 });
  };
  for (const answer of [list, ...earlier]) append(answer);

  // The link is triggered by scrolling near it. It stays an <a> for crawlers, keyboard users, and retrying.
  // Fast scrolling delivers several entries at once, and only the last says where the link is now.
  const nearEnd = new IntersectionObserver((entries) => entries.at(-1).isIntersecting && next(), { rootMargin: "600px" });
  const watch = () => (nearEnd.unobserve(more), nearEnd.observe(more));
  const next = async () => {
    if (more.getAttribute("aria-disabled") === "true" || more.hidden) return;
    more.setAttribute("aria-disabled", "true");
    more.textContent = "Loading…";
    problem.textContent = "";
    try {
      const answer = await load(page + 1);
      // The visitor has moved on to another list or page.
      if (!body.isConnected) return nearEnd.disconnect();
      page++;
      append(answer);
      history.replaceState({ ...history.state, pages: page }, "");
      // Watching again reports at once if the end is still near.
      watch();
    } catch (err) {
      problem.textContent = err.message;
      nearEnd.disconnect();
    } finally {
      more.removeAttribute("aria-disabled");
      more.textContent = problem.textContent ? "Try again" : "Show more";
    }
  };

  const intro = opening;
  opening = null;
  const started = intro?.getAnimations({ subtree: true })[0]?.startTime ?? undefined;

  // Match src/pages.ts metadata so SPA navigation keeps <head> consistent.
  const indexable = !q && !(country && !list.matches) && (start === 1 || period === DEFAULT);
  const canonical = indexable ? address({ period: DEFAULT, country, q: "", page: start }) : "";
  const hasMore = start * list.pageSize < list.matches;
  const totalPages = Math.max(1, Math.ceil(list.matches / list.pageSize));
  const siteTitle = "GitHub Top Contributors & Top Commits Leaderboard";
  const baseTitle = placeName ? `Top GitHub Contributors in ${placeName} · Commits Leaderboard` : siteTitle;
  const title = start > 1 ? `${placeName ? `Top GitHub Contributors in ${placeName}` : siteTitle} · Page ${start}` : baseTitle;
  const baseDescription = placeName
    ? `Top GitHub contributors and top commits in ${placeName}: ${plural(list.matches, "user")} ranked over 24 hours, 7 days, 1 month, 1 year and all time. Anyone can be added.`
    : list.countries.length > 0
      ? `Track GitHub top contributors and top commits: ${plural(list.tracked, "user")} from ${plural(list.countries.length, "country", "countries")} ranked by 24h, 7d, 1m, 1y and all-time contributions.`
      : `Track GitHub top contributors and top commits: ${plural(list.tracked, "user")} ranked by 24h, 7d, 1m, 1y and all-time contributions.`;
  const description = start > 1 ? `Page ${start} of ${number(totalPages)} — ${baseDescription}` : baseDescription;

  return {
    title,
    description,
    canonical,
    prev: indexable && start > 1 ? address({ period: DEFAULT, country, q: "", page: start - 1 }) : "",
    next: indexable && hasMore ? address({ period: DEFAULT, country, q: "", page: start + 1 }) : "",
    noindex: !indexable,
    ready() {
      if (intro) open(document.querySelector(".hero"), started, list.tracked);
      watch();
      // Loaded after the list, which doesn't need it.
      const earth = document.querySelector(".earth");
      import("./globe.js").then(({ showGlobe }) => earth.isConnected && showGlobe(earth, list.countries, country, Boolean(intro)), () => {});
      strip.ready();
    },
    nodes: [
      hero(list, placeName, start, q, strip.node, openAdd, intro),
      // It stays at the top of the screen while the list scrolls under it.
      h("div", { class: "toolbar" },
        h("nav", { class: "pills", "aria-label": "Period" },
          Object.entries(PERIODS).map(([key, label]) =>
            h("a", { id: `period-${key}`, href: address({ period: key, country, q }), "data-stay": true, "aria-current": key === period && "true" }, label))),
        placeName && h("a", { class: "chosen", href: address({ period, q }), "data-stay": true, "aria-label": `Show all countries, not only ${placeName}` }, flag(country), h("span", {}, placeName), icon("close")),
        h("div", { class: "find" }, icon("search"), h("input", { id: "search", type: "search", value: q, maxlength: 100, placeholder: "Search users", "aria-label": "Search users by name or username", oninput: search }))),
      h("section", { id: "board", "aria-label": placeName ? `${placeName} top GitHub contributors leaderboard` : "Top GitHub contributors leaderboard" },
        podium.length > 0 && h("ol", { class: "podium", "aria-label": "Top three" }, podium.map(step)),
        h("div", { class: "panel" },
          list.users.length > podium.length
            ? h("table", { class: "board" },
                h("caption", { class: "sr" }, placeName ? `Top GitHub contributors and commits in ${placeName} (${PERIODS[period]})` : `Top GitHub contributors and commits (${PERIODS[period]})`),
                h("thead", {}, h("tr", {}, h("th", { scope: "col", class: "rank" }, "Rank"), h("th", { scope: "col", class: "who" }, "User"), h("th", { scope: "col", class: "count" }, "Contributions"), h("td", { class: "go" }))),
                body)
            : !podium.length && h("div", { class: "empty" },
                h("i", { class: "sign", "aria-hidden": "true" }, icon(q ? "search" : "people")),
                h("p", {}, q ? `Nobody${place || " on the leaderboard"} matches. They may not be added yet.` : `Nobody${place} is on the leaderboard yet.`),
                h("button", { type: "button", class: "btn", onclick: () => openAdd(q) }, "Add a user")),
          h("div", { class: "panel-foot" },
            status, problem, prevLink ? h("div", { class: "actions" }, prevLink, more) : more))),
      !q && start === 1 && aboutSection(placeName),
    ].filter(Boolean),
  };
}

function aboutSection(placeName) {
  return h("section", { class: "about", "aria-label": "About this leaderboard" },
    h("div", {},
      h("h2", {}, placeName ? `Top GitHub contributors in ${placeName}` : "Top GitHub contributors"),
      h("p", {}, placeName
        ? `This leaderboard tracks top contributors in ${placeName} on GitHub, ranked by daily, weekly, monthly, yearly and all-time activity.`
        : "TopContributor is an open leaderboard of GitHub top contributors worldwide, ranked across 24 hours, 7 days, 1 month, 1 year and all time.")),
    h("div", {},
      h("h2", {}, "How GitHub top commits are counted"),
      h("p", {}, "Counts come from each profile’s GitHub contribution calendar—tracking top commits, pull requests, issues and reviews per UTC day—and refresh automatically.")),
    h("div", {},
      h("h2", {}, "Open to every contributor"),
      h("p", {}, "Anyone can add a GitHub username or profile link to compare top commit streaks, yearly totals and ranks globally or by country.")));
}

/** Goes on with the opening where the Worker's version of the hero, which this one replaced, had got to. */
function open(hero, started, tracked) {
  if (started !== undefined) for (const animation of hero.getAnimations({ subtree: true })) if (animation.effect.target.closest(".earth") === null) animation.startTime = started;
  const count = hero.querySelector(".proof b span");
  if (!count || still.matches) return;
  const from = (started ?? document.timeline.currentTime) + 900;
  const step = (now) => {
    const done = Math.min(1, Math.max(0, (now - from) / 1000));
    count.textContent = number(Math.round(tracked * (1 - (1 - done) ** 3)));
    if (done < 1 && count.isConnected) requestAnimationFrame(step);
  };
  step(document.timeline.currentTime);
}

function hero({ tracked, leaders, matches, users }, placeName, start, q, strip, openAdd, intro) {
  const proofLeaders = placeName ? (start === 1 && !q ? users.filter((user) => user.count > 0).slice(0, 4) : []) : leaders;
  const proofCount = placeName ? matches : tracked;
  return h("section", { class: intro ? "hero intro" : "hero" },
    h("div", { class: "earth", "aria-hidden": "true" }),
    h("a", { class: "badge", href: "https://github.com/pphatlabs/contributors", rel: "noopener", title: "See the project on GitHub" }, h("b", {}, "Open source"), " · Counts from GitHub", icon("arrow")),
    placeName
      ? h("h1", {}, "Top GitHub contributors ", h("em", {}, `in ${placeName}.`))
      : h("h1", {}, "Top GitHub contributors, ", h("em", {}, "ranked by their work.")),
    h("p", { class: "subtitle" }, placeName
      ? (matches ? `${plural(matches, "user")} in ${placeName} ranked by GitHub commits and contributions over 24 hours, 7 days, 1 month, 1 year and all time. Anyone can be added.` : `Nobody from ${placeName} is on the leaderboard yet. Anyone can be added.`)
      : "Discover top GitHub commits and contributions over 24 hours, 7 days, 1 month, 1 year and all time. Anyone can be added."),
    h("div", { class: "hero-actions" },
      h("button", { type: "button", class: "slide", onclick: () => openAdd() }, h("span", {}, "Add a user"), h("i", { "aria-hidden": "true" }, icon("arrow"))),
      proofLeaders.length > 0 && h("div", { class: "proof" },
        h("ul", {}, proofLeaders.map((user) =>
          h("li", {}, h("a", { href: `/users/${encodeURIComponent(user.login)}`, "aria-label": user.name ?? user.login, title: user.name ?? user.login }, avatar(user.avatar_url, 40, { eager: true }))))),
        h("p", {}, h("b", {}, h("span", {}, number(proofCount)), ` ${proofCount === 1 ? "user" : "users"} ${placeName ? `in ${placeName}` : "ranked"}`), h("span", {}, `${proofLeaders.length > 1 ? `Top ${proofLeaders.length}` : "Leader"} ${placeName ? `in ${placeName}` : "over the past 7 days"}`)))),
    strip);
}
