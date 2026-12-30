import { calendar } from "./calendar.js";
import { api, avatar, countryName, day, flag, h, icon, number, plural, roleBadge } from "./dom.js";
import { MEDALS, PERIODS } from "./leaderboard.js";

export async function profile(login, openAdd) {
  let user;
  try {
    user = await api(`/users/${login}`);
  } catch (err) {
    if (err.status !== 404) throw err;
    const name = decodeURIComponent(login);
    return {
      title: "User not found",
      description: "GitHub Top Contributors & Top Commits Leaderboard",
      noindex: true,
      nodes: [h("div", { class: "empty page" },
        h("i", { class: "sign", "aria-hidden": "true" }, icon("people")),
        h("h1", {}, `${name} isn’t on the leaderboard`),
        h("p", {}, "If this is a GitHub user, you can add them."),
        h("p", { class: "actions" }, h("button", { type: "button", class: "btn primary", onclick: () => openAdd(name) }, "Add this user"), h("a", { class: "btn", href: "/" }, "Back to the leaderboard"))),
      ],
    };
  }

  const name = user.name ?? user.login;
  const place = user.country ? countryName(user.country) : "";
  const { counts } = user.days;
  const year = calendar(user.days);
  const active = counts.filter(Boolean).length;
  const streak = currentStreak(counts);
  // From the first year with a contribution. Later years without any stay, so that gaps show.
  const all = Object.entries(user.years);
  const firstActive = all.findIndex(([, count]) => count > 0);
  const years = (firstActive >= 0 ? all.slice(firstActive) : []).map(([label, count]) => ({ label, name: label, count }));
  const facts = [
    user.company && ["company", user.company],
    user.location && ["pin", user.location],
    place && user.country_rank && ["globe", h("a", { href: `/?country=${user.country}` }, `Rank ${number(user.country_rank)} of ${number(user.country_tracked)} in ${place}`)],
    ["people", plural(user.followers, "follower")],
    ["repos", plural(user.repos, "public repository", "public repositories")],
    ["joined", h("span", {}, "Joined ", h("time", { datetime: user.joined_at }, day(user.joined_at, { month: "short", year: "numeric" })))],
  ].filter(Boolean);
  const website = link(user.website);
  const github = `https://github.com/${user.login}`;
  const oneYear = user.periods.find(({ period }) => period === "1y");
  const total = user.periods.find(({ period }) => period === "total");

  return {
    title: `${user.name ? `${user.name} (@${user.login})` : `@${user.login}`} · GitHub Commits, Contributions & Rank`,
    description: `${name} made ${plural(oneYear.count, "GitHub commit and contribution", "GitHub commits and contributions")} in the past year, rank ${number(oneYear.rank)} of ${number(user.tracked)} top contributors${place && user.country_rank ? ` (#${number(user.country_rank)} in ${place})` : ""}, and ${number(total.count)} in total.`,
    canonical: `/users/${encodeURIComponent(user.login)}`,
    noindex: false,
    ready: year.ready,
    nodes: [
      h("nav", { class: "back", "aria-label": "Breadcrumb" },
        h("a", { href: "/", "data-back": true }, icon("left"), "Leaderboard"),
        place && h("span", { class: "sep", "aria-hidden": "true" }, "/"),
        place && h("a", { href: `/?country=${user.country}` }, flag(user.country), place)),
      h("div", { class: "profile" },
        h("section", { class: "panel person", "aria-label": "Profile" },
          avatar(user.avatar_url, 128, { alt: name, eager: true }),
          h("div", { class: "name" }, h("h1", {}, name), roleBadge(user.role)),
          h("p", { class: "handle" }, `@${user.login}`),
          user.bio && h("p", { class: "bio" }, user.bio),
          h("p", { class: "actions" },
            h("a", { class: "btn primary", href: github, rel: "noopener" }, "View on GitHub", icon("arrow")),
            website && h("a", { class: "btn", href: website, rel: "noopener nofollow ugc" }, "Website", icon("arrow"))),
          h("ul", { class: "facts" },
            facts.map((fact) => h("li", {}, icon(fact[0]), fact[1])),
            h("li", {}, active > 0 ? h("i", { class: "live-dot", "aria-hidden": "true" }) : icon("joined"), `Active ${active} of the last ${counts.length} days (${Math.round((active / (counts.length || 1)) * 100)}%)`))),
        h("div", { class: "work" },
          h("dl", { class: "kpis" },
            user.periods.map(({ period, count, rank }) =>
              h("div", { class: "kpi" },
                h("dt", {}, PERIODS[period]),
                h("dd", {}, number(count)),
                h("dd", { class: "note" }, h("a", { class: count > 0 && MEDALS[rank - 1], href: period === "7d" ? "/" : `/?period=${period}` }, `Rank ${number(rank)} of ${number(user.tracked)}`)))),
            h("div", { class: `kpi${streak ? " accent" : ""}` },
              h("dt", {}, "Current streak"),
              h("dd", {}, plural(streak, "day"), streak > 0 && icon("flame")),
              h("dd", { class: "note" }, "Days in a row"))),
          user.missing_years > 0 && h("p", { class: "note" }, `The total will go up: ${plural(user.missing_years, "earlier year")} still to be counted.`),
          h("section", { class: "panel", "aria-label": "Daily contributions" }, year.node),
          h("div", { class: "columns" },
            chart("By year", years),
            chart("By month", year.months)),
          h("p", { class: "updated" }, "Updated ", h("time", { datetime: new Date(user.refreshed_at).toISOString() }, new Date(user.refreshed_at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" }))))),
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

/** A column for each year or month, oldest first. Pointing at one shows its count; the table is for screen readers. */
function chart(title, rows) {
  const most = Math.max(0, ...rows.map(({ count }) => count));
  if (!most) return h("section", { class: "card" }, h("h2", {}, title), h("p", { class: "note" }, "No contributions yet."));
  const readout = h("p", { class: "note" });
  const show = ({ name, count }, before = "") => readout.replaceChildren(`${before}${name} `, h("b", {}, number(count)));
  const best = rows.find(({ count }) => count === most);
  const rest = () => show(best, "Most in ");
  rest();
  const columns = rows.map((row, i) => {
    const fill = h("i");
    fill.style.height = `${(row.count / most) * 100}%`;
    // Every other label goes where they don't all fit, counted from the latest.
    return h("div", { class: `column${row === best ? " best" : ""}${(rows.length - 1 - i) % 2 ? " odd" : ""}`, onpointerover: () => show(row) }, h("span", {}, fill), h("small", {}, row.label));
  });
  return h("section", { class: "card" },
    h("div", { class: "card-top" }, h("h2", {}, title), readout),
    h("div", { class: `chart${rows.length > 14 ? " dense" : ""}`, "aria-hidden": "true", onpointerleave: rest }, columns),
    // A table can't be made small itself, so the box around it hides it.
    h("div", { class: "sr" },
      h("table", {},
        h("caption", {}, title),
        h("thead", {}, h("tr", {}, h("th", { scope: "col" }, title.replace("By ", "")), h("th", { scope: "col" }, "Contributions"))),
        h("tbody", {}, rows.map(({ name, count }) => h("tr", {}, h("td", {}, name), h("td", {}, number(count))))))));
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
