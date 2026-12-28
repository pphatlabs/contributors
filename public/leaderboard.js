import { api, avatar, h, number, plural } from "./dom.js";

export const PERIODS = { "24h": "24h", "7d": "7 days", "1m": "1 month", "1y": "1 year", total: "Total" };
const DEFAULT = "7d";

const address = ({ period, q, page }) => {
  const params = new URLSearchParams();
  if (period !== DEFAULT) params.set("period", period);
  if (q) params.set("q", q);
  if (page > 1) params.set("page", page);
  return params.size ? `/?${params}` : "/";
};

export async function leaderboard(params, { go, openAdd }) {
  const period = Object.hasOwn(PERIODS, params.get("period") ?? "") ? params.get("period") : DEFAULT;
  const q = (params.get("q") ?? "").trim();
  const page = Math.max(1, Math.floor(Number(params.get("page"))) || 1);
  const list = await api(`/users?${new URLSearchParams({ period, q, page })}`);
  const pages = Math.max(1, Math.ceil(list.matches / list.pageSize));

  let timer;
  const search = (event) => {
    clearTimeout(timer);
    const { value } = event.target;
    timer = setTimeout(() => {
      const now = new URLSearchParams(location.search);
      if (location.pathname === "/" && value.trim() !== (now.get("q") ?? "")) go(address({ period: now.get("period") ?? DEFAULT, q: value.trim(), page: 1 }), { replace: true, top: false });
    }, 250);
  };

  const row = (user) =>
    h("tr", {},
      h("td", { class: "rank" }, number(user.rank)),
      h("td", { class: "who" },
        h("a", { href: `/users/${user.login}` },
          avatar(user.avatar_url, 40),
          h("span", {}, h("strong", {}, user.name ?? user.login), h("small", {}, `@${user.login}`)))),
      h("td", { class: "count" }, number(user.count), bar(user.count / (list.top || 1))));

  return {
    title: "Contributors leaderboard",
    nodes: [
      h("h1", {}, "GitHub users by contributions"),
      h("div", { class: "controls" },
        h("nav", { class: "periods", "aria-label": "Period" },
          Object.entries(PERIODS).map(([key, label]) =>
            h("a", { id: `period-${key}`, href: address({ period: key, q, page: 1 }), "data-stay": true, "aria-current": key === period && "true" }, label))),
        h("input", { id: "search", type: "search", value: q, maxlength: 100, placeholder: "Search users", "aria-label": "Search users by name or username", oninput: search })),
      h("p", { class: "summary", role: "status" }, q ? `${plural(list.matches, "user")} matching “${q}”` : plural(list.matches, "user")),
      list.users.length
        ? h("table", { class: "board" },
            h("thead", {}, h("tr", {}, h("th", { scope: "col", class: "rank" }, "Rank"), h("th", { scope: "col" }, "User"), h("th", { scope: "col", class: "count" }, "Contributions"))),
            h("tbody", {}, list.users.map(row)))
        : h("div", { class: "empty" },
            h("p", {}, list.matches ? "There is nobody on this page." : q ? "Nobody on the leaderboard matches. They may not be added yet." : "Nobody is on the leaderboard yet."),
            list.matches ? h("a", { class: "button", href: address({ period, q, page: 1 }) }, "Go to page 1") : h("button", { type: "button", onclick: () => openAdd(q) }, "Add a user")),
      pages > 1 && list.users.length > 0 &&
        h("nav", { class: "pages", "aria-label": "Pages" },
          page > 1 ? h("a", { class: "button", href: address({ period, q, page: page - 1 }), rel: "prev" }, "Previous") : h("span"),
          h("span", {}, `Page ${number(page)} of ${number(pages)}`),
          page < pages ? h("a", { class: "button", href: address({ period, q, page: page + 1 }), rel: "next" }, "Next") : h("span")),
    ].filter(Boolean),
  };
}

/** The count next to the highest of all. The number is right above it, so it's hidden from screen readers. */
function bar(share) {
  const fill = h("i");
  fill.style.width = `${share * 100}%`;
  return h("span", { class: "bar", "aria-hidden": "true" }, fill);
}
