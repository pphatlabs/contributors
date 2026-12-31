import { calendar } from "./calendar.js";
import { api, avatar, claimedMark, flag, h, icon, kpi, roleBadge } from "./dom.js";
import { rankChart } from "./ranks.js";
import { readme } from "./readme.js";
import { levelText, listPath, medalCount, missingUser, number, plural, README_BUTTON, readmePath, readmePageView, SITE, siteIconPath, userPath, userView } from "./shared.js";

/**
 * @import { UserDetail } from "../src/api"
 * @import { Child, IconName, OpenAdd, Page } from "./dom.js"
 */

/**
 * A page about someone, or one that says they aren't listed.
 * @param {string} login As it is in the address.
 * @param {OpenAdd} openAdd
 * @param {(user: UserDetail) => Page} draw
 * @returns {Promise<Page>}
 */
async function about(login, openAdd, draw) {
  /** @type {UserDetail} */
  let user;
  try {
    user = await api(`/users/${login}`);
  } catch (err) {
    if (err.status !== 404) throw err;
    const name = decodeURIComponent(login);
    const { title, heading, text } = missingUser(name);
    return {
      title,
      description: SITE,
      nodes: [h("div", { class: "empty page" },
        h("i", { class: "sign", "aria-hidden": "true" }, icon("people")),
        h("h1", {}, heading),
        h("p", {}, text),
        h("p", { class: "actions" }, h("button", { type: "button", class: "btn primary", onclick: () => openAdd(name) }, "Add this user"), h("a", { class: "btn", href: "/" }, "Back to the leaderboard"))),
      ],
    };
  }
  return draw(user);
}

/** @param {string} login @param {OpenAdd} openAdd */
export const profile = (login, openAdd) => about(login, openAdd, profileOf);

/** The page that the button on a profile leads to, with what they earned beside it. @param {string} login @param {OpenAdd} openAdd */
export const readmePage = (login, openAdd) => about(login, openAdd, (user) => {
  const { badges } = userView(user);
  return {
    ...readmePageView(user),
    nodes: [
      h("nav", { class: "back", "aria-label": "Breadcrumb" }, h("a", { href: userPath(user.login) }, icon("left"), user.name ?? user.login)),
      badges.length ? h("div", { class: "beside" }, readme(user), h("aside", { "aria-label": "Achievements" }, achievements(badges))) : readme(user),
    ],
  };
});

/** @param {ReturnType<typeof userView>["badges"]} badges */
const achievements = (badges) =>
  h("ul", { class: "earned" }, badges.map((badge) =>
    h("li", { class: badge.metal },
      h("span", { class: "trophy", "aria-hidden": "true" }, h("i", {}, icon(badge.icon))),
      h("b", {}, badge.name),
      h("small", {}, badge.note),
      badge.next && h("progress", { value: badge.next.share, max: 1, "aria-label": "Progress to the next level" }),
      h("small", { class: "next" }, levelText(badge)))));

/** @param {UserDetail} user @returns {Page} */
function profileOf(user) {
  const { name, place, title, description, path, website, active, streak, years, months, badges, crown, ...text } = userView(user);
  const year = calendar(user.days);
  const facts = /** @type {[IconName, Child][]} */ ([
    user.company && ["company", user.company],
    user.location && ["pin", user.location],
    text.countryRank && ["globe", h("a", { href: listPath({ country: user.country }) }, text.countryRank)],
    ["people", text.followers],
    ["repos", text.repos],
    ["joined", h("span", {}, "Joined ", h("time", { datetime: user.joined_at }, text.joined))],
  ].filter(Boolean));
  const photo = avatar(user.avatar_url, 128, { alt: name, eager: true });
  const github = `https://github.com/${user.login}`;

  return {
    title,
    description,
    path,
    ready: year.ready,
    nodes: [
      h("nav", { class: "back", "aria-label": "Breadcrumb" },
        h("a", { href: "/", "data-back": true }, icon("left"), "Leaderboard"),
        place && h("span", { class: "sep", "aria-hidden": "true" }, "/"),
        user.country && h("a", { href: listPath({ country: user.country }) }, flag(user.country), place)),
      h("div", { class: "profile" },
        h("section", { class: `panel person${crown ? ` ${crown}` : ""}`, "aria-label": "Profile" },
          crown ? h("i", { class: "ring" }, photo, icon("crown")) : photo,
          h("div", { class: "name" }, h("h1", {}, name), claimedMark(user), roleBadge(user.role)),
          h("p", { class: "handle" }, `@${user.login}`),
          user.bio && h("p", { class: "bio" }, user.bio),
          h("p", { class: "actions" },
            h("a", { class: "btn outline visit", href: github, rel: "noopener" }, h("span", { class: "swap" }, icon("github")), h("span", { class: "label" }, "GitHub")),
            website && h("a", { class: "btn outline visit", href: website, rel: "noopener nofollow ugc" }, siteIcon(user.login), h("span", { class: "label" }, "Website"))),
          h("ul", { class: "facts" },
            facts.map((fact) => h("li", {}, icon(fact[0]), fact[1])),
            h("li", {}, active > 0 ? h("i", { class: "live-dot", "aria-hidden": "true" }) : icon("joined"), text.activity)),
          h("div", { class: "own" },
            h("p", { class: "mine" }, "Is this you? ", h("a", { href: "/claim" }, user.claimed ? "Manage your profile" : "Claim this profile")),
            h("a", { class: "btn outline generate", href: readmePath(user.login) }, icon("repos"), README_BUTTON))),
        h("div", { class: "work" },
          h("dl", { class: "kpis" },
            user.periods.map((place) => kpi(place, user.tracked)),
            h("div", { class: `kpi${streak ? " accent" : ""}` },
              h("dt", {}, "Current streak"),
              h("dd", {}, plural(streak, "day"), streak > 0 && icon("flame")),
              h("dd", { class: "note" }, "Days in a row"))),
          user.missing_years > 0 && h("p", { class: "note" }, `The total will go up: ${plural(user.missing_years, "earlier year")} still to be counted.`),
          badges.length > 0 && h("section", { class: "card" },
            h("div", { class: "card-top" }, h("h2", {}, "Achievements"), h("p", { class: "note" }, medalCount(badges))),
            achievements(badges)),
          h("section", { class: "panel", "aria-label": "Daily contributions" }, year.node),
          rankChart(user.history),
          h("div", { class: "columns" },
            chart("By year", years),
            chart("By month", months)),
          h("section", { class: "card words" }, h("h2", {}, text.about.heading), text.about.text.map((line) => h("p", {}, line))),
          user.nearby.users.length > 0 && h("section", { class: "card near" },
            h("div", { class: "card-top" }, h("h2", {}, text.nearby), h("p", { class: "note" }, "Contributions in the past year")),
            h("ul", {}, user.nearby.users.map((other) =>
              h("li", {}, h("a", { href: userPath(other.login) },
                avatar(other.avatar_url, 36),
                h("span", {}, h("b", {}, other.name ?? other.login), h("small", {}, `Rank ${number(other.rank)} · ${number(other.count)}`))))))),
          h("p", { class: "updated" }, "Updated ", h("time", { datetime: new Date(user.refreshed_at).toISOString() }, new Date(user.refreshed_at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" }))))),
    ],
  };
}

/** The icon of someone's website, which turns into a chain when pointed at, see style.css. Until it's there, or if there is none, it's the chain. @param {string} login */
function siteIcon(login) {
  const swap = h("span", { class: "swap" }, icon("link"));
  const image = h("img", { class: "site", alt: "", width: 18, height: 18 });
  image.onload = () => swap.append(image);
  image.src = siteIconPath(login);
  return swap;
}

/**
 * A column for each year or month, oldest first. Pointing at one shows its count; the table is for screen readers.
 * @param {string} title
 * @param {{ label: string, name: string, count: number }[]} rows
 */
function chart(title, rows) {
  const most = Math.max(0, ...rows.map(({ count }) => count));
  if (!most) return h("section", { class: "card" }, h("h2", {}, title), h("p", { class: "note" }, "No contributions yet."));
  const readout = h("p", { class: "note" });
  /** @param {{ name: string, count: number }} row */
  const show = ({ name, count }, before = "") => readout.replaceChildren(`${before}${name} `, h("b", {}, number(count)));
  const best = rows.find(({ count }) => count === most) ?? rows[0];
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
