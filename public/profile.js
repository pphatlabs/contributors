import { calendar } from "./calendar.js";
import { api, avatar, bar, day, h, icon, number, plural, roleBadge } from "./dom.js";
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
      nodes: [h("div", { class: "empty" },
        h("h1", {}, `${name} isn’t on the leaderboard`),
        h("p", {}, "If this is a GitHub user, you can add them."),
        h("p", { class: "actions" }, h("button", { type: "button", class: "btn primary", onclick: () => openAdd(name) }, "Add this user"), h("a", { class: "btn", href: "/" }, "Back to the leaderboard"))),
      ],
    };
  }

  const { counts } = user.days;
  const year = calendar(user.days);
  const active = counts.filter(Boolean).length;
  const streak = currentStreak(counts);
  const years = Object.entries(user.years).filter(([, count]) => count > 0).reverse();
  const facts = [
    user.company,
    user.location,
    plural(user.followers, "follower"),
    plural(user.repos, "public repository", "public repositories"),
    `Joined ${day(user.joined_at, { month: "short", year: "numeric" })}`,
  ].filter(Boolean);
  const website = link(user.website);
  const github = `https://github.com/${user.login}`;

  return {
    title: `${user.name ?? user.login} · Contributors leaderboard`,
    ready: year.ready,
    nodes: [
      h("p", { class: "back" }, h("a", { href: "/", "data-back": true }, "← Leaderboard")),
      h("section", { class: "panel", "aria-label": "Contributions" },
        h("div", { class: "panel-top" },
          h("div", { class: "person" },
            avatar(user.avatar_url, 64),
            h("div", {},
              h("div", { class: "name" }, h("h1", {}, user.name ?? user.login), roleBadge(user.role)),
              h("p", {}, `@${user.login}`),
              h("p", { class: "active" }, active > 0 && h("i", { class: "live-dot", "aria-hidden": "true" }), `Active ${active} of the last ${counts.length} days (${Math.round((active / (counts.length || 1)) * 100)}%)`))),
          h("p", { class: "actions" },
            website && h("a", { class: "btn", href: website, rel: "noopener nofollow ugc" }, "Website", icon("arrow")),
            h("a", { class: "btn", href: github, rel: "noopener" }, "View on GitHub", icon("arrow")))),
        user.bio && h("p", { class: "bio" }, user.bio),
        h("ul", { class: "facts" }, facts.map((fact) => h("li", {}, fact))),
        h("dl", { class: "kpis" },
          user.periods.map(({ period, count, rank }) =>
            h("div", { class: "kpi" },
              h("dt", {}, PERIODS[period]),
              h("dd", {}, number(count)),
              h("dd", { class: "note" }, h("a", { href: `/?period=${period}` }, `Rank ${number(rank)} of ${number(user.tracked)}`)))),
          h("div", { class: "kpi accent" },
            h("dt", {}, "Current streak"),
            h("dd", {}, plural(streak, "day"), streak > 0 && icon("flame")),
            h("dd", { class: "note" }, "Days in a row with a contribution"))),
        user.missing_years > 0 && h("p", { class: "note" }, `The total will go up: ${plural(user.missing_years, "earlier year")} still to be counted.`),
        year.node),
      h("div", { class: "columns" },
        card("By year", years),
        card("By month", year.months)),
      h("p", { class: "updated" }, `Updated ${new Date(user.refreshed_at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}`),
    ],
  };
}

/** Counts back from today, which doesn't break the streak while it's still empty. */
function currentStreak(counts) {
  let end = counts.length;
  if (!counts[end - 1]) end--;
  let start = end;
  while (start > 0 && counts[start - 1]) start--;
  return end - start;
}

function card(title, rows) {
  const top = Math.max(1, ...rows.map(([, count]) => count));
  return h("section", { class: "card" },
    h("h2", {}, title),
    rows.length
      ? h("table", {},
          h("thead", { class: "sr" }, h("tr", {}, h("th", { scope: "col" }, title.replace("By ", "")), h("th", { scope: "col" }, "Contributions"))),
          h("tbody", {}, rows.map(([label, count]) => h("tr", {}, h("td", {}, label), h("td", { class: "count" }, number(count), bar(count / top))))))
      : h("p", { class: "note" }, "No contributions yet."));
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
