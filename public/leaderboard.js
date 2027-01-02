import { countries } from "./countries.js";
import { api, avatar, bar, claimedMark, flag, h, icon, newbieBadge, roleBadge } from "./dom.js";
import { countryName, DEFAULT_PERIOD, isPeriod, listPath, listView, medalOf, number, PERIODS, SITE, userPath } from "./shared.js";

/**
 * @import { Period, RankedUser, UserList } from "../src/api"
 * @import { Go, OpenAdd, Page } from "./dom.js"
 */

// The Worker marks the front page for the opening. It plays once, however often the list is redrawn.
let opening = document.querySelector(".hero.intro");
const still = matchMedia("(prefers-reduced-motion: reduce)");

const notFoundPage = () => ({
  title: "Page not found",
  description: SITE,
  nodes: [h("div", { class: "empty page" }, h("h1", {}, "Page not found"), h("a", { class: "btn", href: "/" }, "Go to the leaderboard"))],
});

/** @param {URLSearchParams} params @param {{ go: Go, openAdd: OpenAdd }} actions @returns {Promise<Page>} */
export async function leaderboard(params, { go, openAdd }) {
  const asked = params.get("period") ?? "";
  const period = isPeriod(asked) ? asked : DEFAULT_PERIOD;
  const q = (params.get("q") ?? "").trim();
  const rawCountry = (params.get("country") ?? "").toUpperCase();
  if (rawCountry && !/^[A-Z]{2}$/.test(rawCountry)) return notFoundPage();
  const country = rawCountry;

  const rawPage = params.get("page");
  if (rawPage !== null && (!/^[1-9]\d*$/.test(rawPage) || Number(rawPage) > 1_000_000)) return notFoundPage();
  const start = rawPage ? Number(rawPage) : 1;

  /** @param {number} page @returns {Promise<UserList>} */
  const load = (page) => api(`/users?${new URLSearchParams({ period, country, q, page: String(page) })}`);
  // Coming back to a list that was scrolled through brings back as much of it as there was.
  let page = Math.max(start, history.state?.pages ?? start);
  /** @type {UserList[]} */
  let answers;
  try {
    answers = await Promise.all(Array.from({ length: page - start + 1 }, (_, i) => load(start + i)));
  } catch (err) {
    if (err.status === 400 && country) return notFoundPage();
    throw err;
  }
  const [list, ...earlier] = answers;
  if (start > 1 && !list.users.length) return notFoundPage();

  const strip = countries(list, (code) => listPath({ period, country: code, q }));
  const view = listView(list, q);
  const { place, podium } = view;

  /** @type {number | undefined} */
  let timer;
  /** @param {Event} event */
  const search = (event) => {
    clearTimeout(timer);
    const { value } = /** @type {HTMLInputElement} */ (event.target);
    timer = setTimeout(() => {
      const now = new URLSearchParams(location.search);
      // The period may have changed since the typing.
      const latest = now.get("period") ?? "";
      if (location.pathname === "/" && value.trim() !== (now.get("q") ?? "")) go(listPath({ period: isPeriod(latest) ? latest : DEFAULT_PERIOD, country, q: value.trim() }), { replace: true, top: false });
    }, 250);
  };

  /** @param {RankedUser} user @param {number} size */
  const picture = (user, size, eager = false) => {
    const image = avatar(user.avatar_url, size, { eager });
    return medalOf(user) ? h("i", { class: "ring" }, image, icon("crown")) : image;
  };
  /** @param {RankedUser} user */
  const handle = (user) => h("small", {}, `@${user.login}`, user.country && !country && flag(user.country, { role: "img", "aria-label": countryName(user.country), title: countryName(user.country) }));

  /** @param {RankedUser} user */
  const row = (user) => {
    const medal = medalOf(user);
    return h("tr", { class: medal && `medal ${medal}` },
      h("td", { class: "rank" }, h("span", {}, number(user.rank))),
      h("td", { class: "who" },
        h("a", { href: userPath(user.login) },
          picture(user, 38),
          h("span", {}, h("span", { class: "name" }, h("b", {}, user.name ?? user.login), claimedMark(user), roleBadge(user.role), newbieBadge(user)), handle(user)))),
      h("td", { class: "count" }, h("span", { class: "score" }, bar(user.count / (list.top || 1)), h("b", {}, number(user.count)))),
      h("td", { class: "go", "aria-hidden": "true" }, icon("arrow")));
  };

  /** @param {RankedUser} user */
  const step = (user) =>
    h("li", { class: `step ${medalOf(user)}` },
      h("a", { href: userPath(user.login) },
        picture(user, 96, true),
        h("span", { class: "spot" }, h("span", { class: "sr" }, "Rank "), number(user.rank)),
        h("span", { class: "title" }, h("b", {}, user.name ?? user.login), claimedMark(user)),
        handle(user),
        h("span", { class: "total" }, h("b", {}, number(user.count)), h("small", {}, user.count === 1 ? "contribution" : "contributions")),
        roleBadge(user.role),
        newbieBadge(user)));

  const body = h("tbody");
  const shown = new Set(podium.map(({ login }) => login));
  const status = h("p", { role: "status" });
  const prevLink = start > 1 && h("a", { class: "btn", href: listPath({ period, country, q, page: start - 1 }) }, "Previous");
  const more = h("a", {
    class: "btn",
    href: listPath({ period, country, q, page: page + 1 }),
    "data-more": true,
    /** @param {MouseEvent} event */
    onclick: (event) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button) return;
      event.preventDefault();
      next();
    },
  }, "Show more");
  const problem = h("p", { class: "error", role: "alert" });
  /** @param {UserList} answer */
  const append = ({ users, matches, pageSize }) => {
    // Ranks can shift between two loads, which would show someone twice.
    body.append(...users.filter(({ login }) => !shown.has(login) && shown.add(login)).map(row));
    const done = page * pageSize >= matches;
    const startRank = (start - 1) * pageSize + 1;
    const endRank = Math.min(startRank + shown.size - 1, matches);
    const label = start > 1 && matches > 0
      ? [h("b", {}, `${number(startRank)}–${number(endRank)}`), ` of ${number(matches)}`]
      : [h("b", {}, number(done ? shown.size : Math.min(shown.size, matches))), done ? "" : ` of ${number(matches)}`];
    status.replaceChildren(...label, ` ${matches === 1 ? "user" : "users"}${place && ` in ${place}`}${q ? ` matching “${q}”` : ""}`, !country && !q && list.unplaced > 0 ? ` · ${number(list.unplaced)} without a country` : "");
    more.hidden = done;
    if (!done) more.href = listPath({ period, country, q, page: page + 1 });
  };
  for (const answer of [list, ...earlier]) append(answer);

  // The link is triggered by scrolling near it. It stays an <a> for crawlers, keyboard users, and retrying.
  // Fast scrolling delivers several entries at once, and only the last says where the link is now.
  const nearEnd = new IntersectionObserver((entries) => entries.at(-1)?.isIntersecting && next(), { rootMargin: "600px" });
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

  return {
    title: view.title,
    description: view.description,
    path: view.path,
    prev: view.prev,
    next: view.next,
    ready() {
      const hero = document.querySelector(".hero");
      if (intro && hero) open(hero, started, list.tracked);
      watch();
      // Loaded after the list, which doesn't need it.
      const earth = document.querySelector(".earth");
      import("./globe.js").then(({ showGlobe }) => earth?.isConnected && showGlobe(earth, list.countries, country, Boolean(intro)), () => {});
      strip.ready();
    },
    nodes: [
      hero(view, strip.node, openAdd, intro),
      // It stays at the top of the screen while the list scrolls under it.
      h("div", { class: "toolbar" },
        h("nav", { class: "pills", "aria-label": "Period" },
          /** @type {[Period, string][]} */ (Object.entries(PERIODS)).map(([key, label]) =>
            h("a", { id: `period-${key}`, href: listPath({ period: key, country, q }), "data-stay": true, "aria-current": key === period && "true" }, label))),
        place && h("a", { class: "chosen", href: listPath({ period, q }), "data-stay": true, "aria-label": `Show all countries, not only ${place}` }, flag(country), h("span", {}, place), icon("close")),
        h("div", { class: "find" }, icon("search"), h("input", { id: "search", type: "search", value: q, maxlength: 100, placeholder: "Search users", "aria-label": "Search users by name or username", "aria-keyshortcuts": "/", oninput: search }), h("kbd", { class: "hint", "aria-hidden": "true" }, "/"))),
      h("section", { id: "board", "aria-label": view.label },
        podium.length > 0 && h("ol", { class: "podium", "aria-label": "Top three" }, podium.map(step)),
        h("div", { class: "panel" },
          list.users.length > podium.length
            ? h("table", { class: "board" },
                h("caption", { class: "sr" }, view.caption),
                h("thead", {}, h("tr", {}, h("th", { scope: "col", class: "rank" }, "Rank"), h("th", { scope: "col", class: "who" }, "User"), h("th", { scope: "col", class: "count" }, "Contributions"), h("td", { class: "go" }))),
                body)
            : !podium.length && h("div", { class: "empty" },
                h("i", { class: "sign", "aria-hidden": "true" }, icon(q ? "search" : "people")),
                h("p", {}, view.empty),
                h("button", { type: "button", class: "btn", onclick: () => openAdd(q) }, "Add a user")),
          h("div", { class: "panel-foot" },
            status, problem, prevLink ? h("div", { class: "actions" }, prevLink, more) : more))),
      view.about.length > 0 && aboutSection(view.about),
      h("a", { class: "back-to-top", href: "#", "aria-label": "Back to top", "data-top": true }, icon("up")),
    ].filter(Boolean),
  };
}

/** @param {{ heading: string, text: string }[]} parts */
const aboutSection = (parts) =>
  h("section", { class: "about", "aria-label": "About this leaderboard" },
    parts.map(({ heading, text }) => h("div", {}, h("h2", {}, heading), h("p", {}, text))));

/**
 * Goes on with the opening where the Worker's version of the hero, which this one replaced, had got to.
 * @param {Element} hero
 * @param {CSSNumberish | undefined} started
 * @param {number} tracked
 */
function open(hero, started, tracked) {
  for (const animation of hero.getAnimations({ subtree: true })) {
    const { target } = /** @type {KeyframeEffect} */ (animation.effect);
    if (started !== undefined && !target?.closest(".earth")) animation.startTime = started;
  }
  const count = hero.querySelector(".proof b span");
  if (!count || still.matches) return;
  const time = Number(document.timeline.currentTime);
  const from = Number(started ?? time) + 900;
  /** @param {number} now */
  const step = (now) => {
    const done = Math.min(1, Math.max(0, (now - from) / 1000));
    count.textContent = number(Math.round(tracked * (1 - (1 - done) ** 3)));
    if (done < 1 && count.isConnected) requestAnimationFrame(step);
  };
  step(time);
}

/** @param {ReturnType<typeof listView>} view @param {Element} strip @param {OpenAdd} openAdd @param {Element | null} intro */
function hero({ place, subtitle, proof }, strip, openAdd, intro) {
  return h("section", { class: intro ? "hero intro" : "hero" },
    h("div", { class: "earth", "aria-hidden": "true" }),
    h("a", { class: "badge", href: "https://github.com/pphatlabs/contributors", rel: "noopener", title: "See the project on GitHub" }, h("b", {}, "Open source"), " · Counts from GitHub", icon("arrow")),
    place
      ? h("h1", {}, "Top GitHub contributors ", h("em", {}, `in ${place}.`))
      : h("h1", {}, "Top GitHub contributors, ", h("em", {}, "ranked by their work.")),
    h("p", { class: "subtitle" }, subtitle),
    h("div", { class: "hero-actions" },
      h("button", { type: "button", class: "slide", onclick: () => openAdd() }, h("span", {}, "Add a user"), h("i", { "aria-hidden": "true" }, icon("arrow"))),
      proof.leaders.length > 0 && h("div", { class: "proof" },
        h("ul", {}, proof.leaders.map((user) =>
          h("li", {}, h("a", { href: userPath(user.login), "aria-label": user.name ?? user.login, title: user.name ?? user.login }, avatar(user.avatar_url, 40, { eager: true }))))),
        h("p", {}, h("b", {}, h("span", {}, number(proof.count)), ` ${proof.unit}`), h("span", {}, proof.note)))),
    strip);
}
