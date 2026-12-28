import { api, avatar, bar, countryName, flag, h, icon, number, roleBadge } from "./dom.js";

export const PERIODS = { "24h": "24h", "7d": "7 days", "1m": "1 month", "1y": "1 year", total: "Total" };
const DEFAULT = "7d";
const MEDALS = ["gold", "silver", "bronze"];
const SPAN = { "24h": "over the past 24h", "7d": "over the past 7 days", "1m": "over the past month", "1y": "over the past year", total: "of all time" };

const address = ({ period, country, q, page }) => {
  const params = new URLSearchParams();
  if (period !== DEFAULT) params.set("period", period);
  if (country) params.set("country", country);
  if (q) params.set("q", q);
  if (page > 1) params.set("page", page);
  return params.size ? `/?${params}` : "/";
};

export async function leaderboard(params, { go, openAdd }) {
  const period = Object.hasOwn(PERIODS, params.get("period") ?? "") ? params.get("period") : DEFAULT;
  const q = (params.get("q") ?? "").trim();
  const page = Math.max(1, Math.floor(Number(params.get("page"))) || 1);
  const code = (params.get("country") ?? "").toUpperCase();
  const country = /^[A-Z]{2}$/.test(code) ? code : "";
  const list = await api(`/users?${new URLSearchParams({ period, country, q, page })}`);
  const place = country && ` in ${countryName(country)}`;
  const pages = Math.max(1, Math.ceil(list.matches / list.pageSize));

  let timer;
  const search = (event) => {
    clearTimeout(timer);
    const { value } = event.target;
    timer = setTimeout(() => {
      const now = new URLSearchParams(location.search);
      if (location.pathname === "/" && value.trim() !== (now.get("q") ?? "")) go(address({ period: now.get("period") ?? DEFAULT, country, q: value.trim(), page: 1 }), { replace: true, top: false });
    }, 250);
  };

  const row = (user) => {
    const medal = user.count > 0 && MEDALS[user.rank - 1];
    return h("tr", { class: medal && `medal ${medal}` },
      h("td", { class: "rank" }, h("span", {}, number(user.rank))),
      h("td", { class: "who" },
        h("a", { href: `/users/${user.login}` },
          medal ? h("i", { class: "ring" }, avatar(user.avatar_url, 38), user.rank === 1 && icon("crown")) : avatar(user.avatar_url, 38),
          h("span", {}, h("span", { class: "name" }, h("b", {}, user.name ?? user.login), roleBadge(user.role)), h("small", {}, `@${user.login}`, user.country && !country && flag(user.country, { role: "img", "aria-label": countryName(user.country), title: countryName(user.country) }))))),
      h("td", { class: "count" }, number(user.count), bar(user.count / (list.top || 1))),
      h("td", { class: "go", "aria-hidden": "true" }, icon("arrow")));
  };

  return {
    title: "Contributors leaderboard",
    ready() {
      // Keep the chosen country in view in its own list, without moving the page.
      const chosen = document.querySelector(".countries [aria-current]");
      const box = chosen.closest("ul");
      box.scrollTo(chosen.offsetLeft - box.offsetLeft - 60, chosen.offsetTop - box.offsetTop - 60);
    },
    nodes: [
      hero(list, openAdd),
      h("div", { class: "layout" },
      countries(list, (code) => address({ period, country: code, q, page: 1 })),
      h("section", { id: "board", class: "panel", "aria-label": "Leaderboard" },
        h("div", { class: "controls" },
          h("nav", { class: "pills", "aria-label": "Period" },
            Object.entries(PERIODS).map(([key, label]) =>
              h("a", { id: `period-${key}`, href: address({ period: key, country, q, page: 1 }), "data-stay": true, "aria-current": key === period && "true" }, label))),
          h("input", { id: "search", type: "search", value: q, maxlength: 100, placeholder: "Search users", "aria-label": "Search users by name or username", oninput: search })),
        list.users.length
          ? h("table", { class: "board" },
              h("thead", {}, h("tr", {}, h("th", { scope: "col", class: "rank" }, "Rank"), h("th", { scope: "col", class: "who" }, "User"), h("th", { scope: "col", class: "count" }, "Contributions"), h("td", { class: "go" }))),
              h("tbody", {}, list.users.map(row)))
          : h("div", { class: "empty" },
              h("p", {}, list.matches ? "There is nobody on this page." : q ? `Nobody${place || " on the leaderboard"} matches. They may not be added yet.` : `Nobody${place} is on the leaderboard yet.`),
              list.matches ? h("a", { class: "btn", href: address({ period, country, q, page: 1 }) }, "Go to page 1") : h("button", { type: "button", class: "btn", onclick: () => openAdd(q) }, "Add a user")),
        h("div", { class: "panel-foot" },
          h("p", { role: "status" }, h("b", {}, number(list.matches)), ` ${list.matches === 1 ? "user" : "users"}${place}${q ? ` matching “${q}”` : ""}`),
          pages > 1 && list.users.length > 0 &&
            h("nav", { class: "pages", "aria-label": "Pages" },
              page > 1 && h("a", { class: "btn", href: address({ period, country, q, page: page - 1 }), "data-to": "board", rel: "prev" }, "Previous"),
              h("span", {}, `Page ${number(page)} of ${number(pages)}`),
              page < pages && h("a", { class: "btn", href: address({ period, country, q, page: page + 1 }), "data-to": "board", rel: "next" }, "Next"))))),
    ],
  };
}

function hero({ tracked, leaders, period }, openAdd) {
  return h("section", { class: "hero" },
    h("p", { class: "badge" }, h("b", {}, "Open source"), " · Counts from GitHub"),
    h("h1", {}, "GitHub contributors, ", h("em", {}, "ranked by their work.")),
    h("p", { class: "subtitle" }, "See who contributes the most in a day, a week, a month, a year or all time. Anyone can be added."),
    h("div", { class: "hero-actions" },
      h("button", { type: "button", class: "slide", onclick: () => openAdd() }, h("span", {}, "Add a user"), h("i", { "aria-hidden": "true" }, icon("arrow"))),
      leaders.length > 0 && h("div", { class: "proof" },
        h("ul", {}, leaders.map((user) =>
          h("li", {}, h("a", { href: `/users/${user.login}`, "aria-label": user.name ?? user.login, title: user.name ?? user.login }, avatar(user.avatar_url, 40))))),
        h("p", {}, h("b", {}, `${number(tracked)} ${tracked === 1 ? "user" : "users"} ranked`), h("span", {}, `${leaders.length > 1 ? `Top ${leaders.length}` : "Leader"} ${SPAN[period]}`)))));
}

/** The card that filters by country. */
function countries({ countries: groups, country, period, tracked, unplaced }, href) {
  const top = Math.max(1, ...groups.map((group) => group.count));
  const row = (code, badge, name, users, count) =>
    h("li", {}, h("a", { id: `country-${code || "all"}`, href: href(code), "data-stay": true, "aria-current": code === (country ?? "") && "true" },
      badge,
      h("span", { class: "country" }, h("b", {}, name), h("small", {}, `${number(users)} ${users === 1 ? "user" : "users"}`)),
      count !== undefined && h("span", { class: "count", title: `Contributions ${SPAN[period]}` }, number(count), bar(count / top))));
  // A shared link can name a country nobody is from.
  const shown = country && !groups.some((group) => group.country === country) ? [...groups, { country, users: 0, count: 0 }] : groups;
  return h("nav", { class: "card countries", "aria-labelledby": "countries-title" },
    h("h2", { id: "countries-title" }, "Countries"),
    h("ul", {},
      row("", h("i", { class: "globe", "aria-hidden": "true" }, icon("globe")), "All countries", tracked),
      shown.map((group) => row(group.country, flag(group.country), countryName(group.country), group.users, group.count))),
    unplaced > 0 && h("p", { class: "note" }, `${number(unplaced)} ${unplaced === 1 ? "user has" : "users have"} no country in their GitHub location.`));
}
