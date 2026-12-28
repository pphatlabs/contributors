import { calendar } from "./calendar.js";
import { api, avatar, day, h, number, plural } from "./dom.js";
import { PERIODS } from "./leaderboard.js";

export async function profile(login, openAdd) {
  let user;
  try {
    user = await api(`/users/${login}`);
  } catch (err) {
    if (err.status !== 404) throw err;
    const name = decodeURIComponent(login);
    return {
      title: "User not found",
      nodes: [
        h("h1", {}, `${name} isn’t on the leaderboard`),
        h("p", {}, "If this is a GitHub user, you can add them."),
        h("p", { class: "actions start" }, h("button", { type: "button", class: "primary", onclick: () => openAdd(name) }, "Add this user"), h("a", { class: "button", href: "/" }, "Back to the leaderboard")),
      ],
    };
  }

  const year = calendar(user.days);
  const years = Object.entries(user.years).filter(([, count]) => count > 0).reverse();
  const facts = [
    user.company,
    user.location,
    plural(user.followers, "follower"),
    plural(user.repos, "public repository", "public repositories"),
    `Joined ${day(user.joined_at, { month: "short", year: "numeric" })}`,
  ].filter(Boolean);
  const website = link(user.website);

  return {
    title: `${user.name ?? user.login} · Contributors leaderboard`,
    ready: year.ready,
    nodes: [
      h("p", { class: "back" }, h("a", { href: "/" }, "← Leaderboard")),
      h("section", { class: "person" },
        avatar(user.avatar_url, 96),
        h("div", {},
          h("h1", {}, user.name ?? user.login),
          h("p", { class: "muted" }, `@${user.login}`),
          user.bio && h("p", { class: "bio" }, user.bio),
          h("ul", { class: "facts" }, facts.map((fact) => h("li", {}, fact))),
          h("p", { class: "actions start" },
            h("a", { class: "button", href: `https://github.com/${user.login}`, rel: "noopener" }, "View on GitHub"),
            website && h("a", { class: "button", href: website, rel: "noopener nofollow ugc" }, "Website")))),
      h("section", {},
        h("h2", {}, "Contributions"),
        h("dl", { class: "stats" }, user.periods.map(({ period, count, rank }) =>
          h("div", {},
            h("dt", {}, PERIODS[period]),
            h("dd", {}, h("strong", {}, number(count)), h("a", { href: `/?period=${period}` }, `Rank ${number(rank)} of ${number(user.tracked)}`))))),
        user.missing_years > 0 && h("p", { class: "muted" }, `The total will go up: ${plural(user.missing_years, "earlier year")} still to be counted.`)),
      h("section", {}, h("h2", {}, "Past year"), year.node),
      years.length > 0 && h("section", {},
        h("h2", {}, "By year"),
        h("table", { class: "years" },
          h("thead", {}, h("tr", {}, h("th", { scope: "col" }, "Year"), h("th", { scope: "col", class: "count" }, "Contributions"))),
          h("tbody", {}, years.map(([y, count]) => h("tr", {}, h("td", {}, y), h("td", { class: "count" }, number(count))))))),
      h("p", { class: "muted" }, `Updated ${new Date(user.refreshed_at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}`),
    ].filter(Boolean),
  };
}

/** People type anything into this field, so only web addresses become links. */
function link(website) {
  if (!website) return null;
  try {
    const url = new URL(/^[a-z][a-z\d+.-]*:/i.test(website) ? website : `https://${website}`);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch {
    return null;
  }
}
