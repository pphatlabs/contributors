import { countries } from "./countries.js";
import { api, avatar, bar, countryName, flag, h, icon, number, roleBadge } from "./dom.js";

export const PERIODS = { "24h": "24h", "7d": "7 days", "1m": "1 month", "1y": "1 year", total: "Total" };
const DEFAULT = "7d";
export const MEDALS = ["gold", "silver", "bronze"];

// The Worker marks the front page for the opening. It plays once, however often the list is redrawn.
let opening = document.querySelector(".hero.intro");
const still = matchMedia("(prefers-reduced-motion: reduce)");

const address = ({ period, country, q }) => {
  const params = new URLSearchParams();
  if (period !== DEFAULT) params.set("period", period);
  if (country) params.set("country", country);
  if (q) params.set("q", q);
  return params.size ? `/?${params}` : "/";
};

export async function leaderboard(params, { go, openAdd }) {
  const period = Object.hasOwn(PERIODS, params.get("period") ?? "") ? params.get("period") : DEFAULT;
  const q = (params.get("q") ?? "").trim();
  const code = (params.get("country") ?? "").toUpperCase();
  const country = /^[A-Z]{2}$/.test(code) ? code : "";
  const load = (page) => api(`/users?${new URLSearchParams({ period, country, q, page })}`);
  // Coming back to a list that was scrolled through brings back as much of it as there was.
  let page = history.state?.pages ?? 1;
  const [list, ...earlier] = await Promise.all(Array.from({ length: page }, (_, i) => load(i + 1)));
  const strip = countries(list, (code) => address({ period, country: code, q }));
  const place = country && ` in ${countryName(country)}`;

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
  const picture = (user, size) => {
    const image = avatar(user.avatar_url, size);
    return medalOf(user) ? h("i", { class: "ring" }, image, user.rank === 1 && icon("crown")) : image;
  };
  const handle = (user) => h("small", {}, `@${user.login}`, user.country && !country && flag(user.country, { role: "img", "aria-label": countryName(user.country), title: countryName(user.country) }));

  const row = (user) => {
    const medal = medalOf(user);
    return h("tr", { class: medal && `medal ${medal}` },
      h("td", { class: "rank" }, h("span", {}, number(user.rank))),
      h("td", { class: "who" },
        h("a", { href: `/users/${user.login}` },
          picture(user, 38),
          h("span", {}, h("span", { class: "name" }, h("b", {}, user.name ?? user.login), roleBadge(user.role)), handle(user)))),
      h("td", { class: "count" }, h("span", { class: "score" }, bar(user.count / (list.top || 1)), h("b", {}, number(user.count)))),
      h("td", { class: "go", "aria-hidden": "true" }, icon("arrow")));
  };

  // The first three stand above the list, unless it shows search results or has nobody else with a medal.
  const leaders = list.users.slice(0, 3);
  const podium = !q && leaders.length === 3 && leaders.every(medalOf) ? leaders : [];
  const step = (user) =>
    h("li", { class: `step ${medalOf(user)}` },
      h("a", { href: `/users/${user.login}` },
        picture(user, 96),
        h("span", { class: "spot" }, h("span", { class: "sr" }, "Rank "), number(user.rank)),
        h("b", { class: "title" }, user.name ?? user.login),
        handle(user),
        h("span", { class: "total" }, h("b", {}, number(user.count)), h("small", {}, user.count === 1 ? "contribution" : "contributions")),
        roleBadge(user.role)));

  const body = h("tbody");
  const shown = new Set(podium.map(({ login }) => login));
  const status = h("p", { role: "status" });
  const more = h("button", { type: "button", class: "btn", onclick: () => next() }, "Show more");
  const problem = h("p", { class: "error", role: "alert" });
  const append = ({ users, matches, pageSize }) => {
    // Ranks can shift between two loads, which would show someone twice.
    body.append(...users.filter(({ login }) => !shown.has(login) && shown.add(login)).map(row));
    const done = page * pageSize >= matches;
    status.replaceChildren(...[h("b", {}, number(done ? shown.size : Math.min(shown.size, matches))), done ? "" : ` of ${number(matches)}`, ` ${matches === 1 ? "user" : "users"}${place}${q ? ` matching “${q}”` : ""}`, !country && !q && list.unplaced > 0 && ` · ${number(list.unplaced)} without a country`].filter(Boolean));
    more.hidden = done;
  };
  for (const answer of [list, ...earlier]) append(answer);

  // The button is pressed by scrolling near it. It is there for the keyboard, and for trying again.
  // Fast scrolling delivers several entries at once, and only the last says where the button is now.
  const nearEnd = new IntersectionObserver((entries) => entries.at(-1).isIntersecting && next(), { rootMargin: "600px" });
  const watch = () => (nearEnd.unobserve(more), nearEnd.observe(more));
  const next = async () => {
    if (more.disabled || more.hidden) return;
    more.disabled = true;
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
      more.disabled = false;
      more.textContent = problem.textContent ? "Try again" : "Show more";
    }
  };

  const intro = opening;
  opening = null;
  const started = intro?.getAnimations({ subtree: true })[0]?.startTime ?? undefined;

  return {
    // The titles are the same as in src/pages.ts.
    title: country ? `${countryName(country)}: top GitHub contributors` : "GitHub contributors leaderboard",
    ready() {
      if (intro) open(document.querySelector(".hero"), started, list.tracked);
      watch();
      // Loaded after the list, which doesn't need it.
      const earth = document.querySelector(".earth");
      import("./globe.js").then(({ showGlobe }) => earth.isConnected && showGlobe(earth, list.countries, country, Boolean(intro)), () => {});
      strip.ready();
    },
    nodes: [
      hero(list, strip.node, openAdd, intro),
      // It stays at the top of the screen while the list scrolls under it.
      h("div", { class: "toolbar" },
        h("nav", { class: "pills", "aria-label": "Period" },
          Object.entries(PERIODS).map(([key, label]) =>
            h("a", { id: `period-${key}`, href: address({ period: key, country, q }), "data-stay": true, "aria-current": key === period && "true" }, label))),
        country && h("a", { class: "chosen", href: address({ period, q }), "data-stay": true, "aria-label": `Show all countries, not only ${countryName(country)}` }, flag(country), h("span", {}, countryName(country)), icon("close")),
        h("div", { class: "find" }, icon("search"), h("input", { id: "search", type: "search", value: q, maxlength: 100, placeholder: "Search users", "aria-label": "Search users by name or username", oninput: search }))),
      h("section", { id: "board", "aria-label": "Leaderboard" },
        podium.length > 0 && h("ol", { class: "podium", "aria-label": "Top three" }, podium.map(step)),
        h("div", { class: "panel" },
          list.users.length > podium.length
            ? h("table", { class: "board" },
                h("thead", {}, h("tr", {}, h("th", { scope: "col", class: "rank" }, "Rank"), h("th", { scope: "col", class: "who" }, "User"), h("th", { scope: "col", class: "count" }, "Contributions"), h("td", { class: "go" }))),
                body)
            : !podium.length && h("div", { class: "empty" },
                h("i", { class: "sign", "aria-hidden": "true" }, icon(q ? "search" : "people")),
                h("p", {}, q ? `Nobody${place || " on the leaderboard"} matches. They may not be added yet.` : `Nobody${place} is on the leaderboard yet.`),
                h("button", { type: "button", class: "btn", onclick: () => openAdd(q) }, "Add a user")),
          h("div", { class: "panel-foot" },
            status, problem, more))),
    ],
  };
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

function hero({ tracked, leaders }, strip, openAdd, intro) {
  return h("section", { class: intro ? "hero intro" : "hero" },
    h("div", { class: "earth", "aria-hidden": "true" }),
    h("a", { class: "badge", href: "https://github.com/pphatlabs/contributors", rel: "noopener", title: "See the project on GitHub" }, h("b", {}, "Open source"), " · Counts from GitHub", icon("arrow")),
    h("h1", {}, "GitHub contributors, ", h("em", {}, "ranked by their work.")),
    h("p", { class: "subtitle" }, "See who contributes the most in a day, a week, a month, a year or all time. Anyone can be added."),
    h("div", { class: "hero-actions" },
      h("button", { type: "button", class: "slide", onclick: () => openAdd() }, h("span", {}, "Add a user"), h("i", { "aria-hidden": "true" }, icon("arrow"))),
      leaders.length > 0 && h("div", { class: "proof" },
        h("ul", {}, leaders.map((user) =>
          h("li", {}, h("a", { href: `/users/${user.login}`, "aria-label": user.name ?? user.login, title: user.name ?? user.login }, avatar(user.avatar_url, 40))))),
        h("p", {}, h("b", {}, h("span", {}, number(tracked)), ` ${tracked === 1 ? "user" : "users"} ranked`), h("span", {}, `${leaders.length > 1 ? `Top ${leaders.length}` : "Leader"} over the past 7 days`)))),
    strip);
}
