import { calendar } from "./calendar.js";
import { api, avatar, claimedMark, flag, h, icon, kpi, roleBadge } from "./dom.js";
import { rankChart } from "./ranks.js";
import { CARD_SIZE, cardSvgPath, levelText, listPath, medalCount, missingUser, number, plural, README_TABS, README_TEXT, README_TITLE, readmeCode, readmeView, SITE, userPath, userView } from "./shared.js";

/**
 * @import { UserDetail } from "../src/api"
 * @import { Child, IconName, OpenAdd, Page } from "./dom.js"
 */

/** @param {string} login As it is in the address. @param {OpenAdd} openAdd @returns {Promise<Page>} */
export async function profile(login, openAdd) {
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
            h("a", { class: "btn primary", href: github, rel: "noopener" }, "View on GitHub", icon("arrow")),
            website && h("a", { class: "btn", href: website, rel: "noopener nofollow ugc" }, "Website", icon("arrow"))),
          h("ul", { class: "facts" },
            facts.map((fact) => h("li", {}, icon(fact[0]), fact[1])),
            h("li", {}, active > 0 ? h("i", { class: "live-dot", "aria-hidden": "true" }) : icon("joined"), text.activity)),
          h("p", { class: "mine" }, "Is this you? ", h("a", { href: "/claim" }, user.claimed ? "Manage your profile" : "Claim this profile"))),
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
            h("ul", { class: "earned" }, badges.map((badge) =>
              h("li", { class: badge.metal },
                h("span", { class: "trophy", "aria-hidden": "true" }, h("i", {}, icon(badge.icon))),
                h("b", {}, badge.name),
                h("small", {}, badge.note),
                badge.next && h("progress", { value: badge.next.share, max: 1, "aria-label": "Progress to the next level" }),
                h("small", { class: "next" }, levelText(badge)))))),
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
          readme(user),
          h("p", { class: "updated" }, "Updated ", h("time", { datetime: new Date(user.refreshed_at).toISOString() }, new Date(user.refreshed_at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" }))))),
    ],
  };
}

/** The card for someone's GitHub profile README: what it will look like, and the code to copy. @param {UserDetail} user */
function readme(user) {
  const code = h("code", {}, readmeCode(user));
  const box = h("pre", { tabindex: 0, "aria-label": "Code for your README" }, code);
  const label = h("span", { role: "status" }, "Copy");
  async function copy() {
    try {
      await navigator.clipboard.writeText(code.textContent ?? "");
      label.textContent = "Copied";
    } catch {
      // Not allowed: select it, so that the keys work.
      getSelection()?.selectAllChildren(code);
      label.textContent = "Press Ctrl+C";
    }
  }
  return h("section", { class: "card readme" },
    h("h2", {}, README_TITLE),
    h("p", { class: "note" }, README_TEXT),
    tabs(README_TITLE, [
      ["code", README_TABS.code, h("div", { class: "code" }, box, h("button", { type: "button", class: "btn", onclick: copy }, icon("copy"), label))],
      ["preview", README_TABS.preview, preview(user)],
    ]));
}

/**
 * Tabs, with the first one open. The arrow keys, Home and End move between them, and Tab goes on to what is open.
 * @param {string} label
 * @param {[id: string, name: string, content: HTMLElement][]} items
 */
function tabs(label, items) {
  const panels = items.map(([id, , content]) => h("div", { id: `panel-${id}`, role: "tabpanel", "aria-labelledby": `tab-${id}` }, content));
  const buttons = items.map(([id, name], i) => h("button", { type: "button", id: `tab-${id}`, role: "tab", "aria-controls": `panel-${id}`, onclick: () => open(i) }, name));
  /** @param {number} at */
  function open(at) {
    buttons.forEach((button, i) => {
      button.setAttribute("aria-selected", String(i === at));
      button.tabIndex = i === at ? 0 : -1;
      panels[i].hidden = i !== at;
    });
  }
  /** @param {KeyboardEvent} event */
  function onkeydown(event) {
    if (event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
    const at = buttons.findIndex((button) => button.tabIndex === 0);
    const last = buttons.length - 1;
    const to = { ArrowLeft: at ? at - 1 : last, ArrowRight: at < last ? at + 1 : 0, Home: 0, End: last }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    open(to);
    buttons[to].focus();
  }
  open(0);
  return [h("div", { class: "pills", role: "tablist", "aria-label": label, onkeydown }, buttons), ...panels];
}

/** The README as GitHub draws it, from the same words as its code. Not headings, so that the page keeps its own outline. @param {UserDetail} user */
function preview(user) {
  const { greeting, about, facts, repos, contact } = readmeView(user);
  return h("div", { class: "doc" },
    h("p", { class: "h1" }, greeting),
    h("p", { class: "h2" }, about.heading),
    h("p", about.missing ? { class: "missing" } : {}, about.text),
    facts.length > 0 && h("ul", {}, facts.map((fact) => h("li", {}, fact))),
    // Both versions, as GitHub has one for each mode. The page's theme shows one of them.
    h("a", { class: "preview", href: userPath(user.login), "aria-label": "Your card" },
      /** @type {["dark" | "light", string][]} */ ([["dark", "Your card in dark mode"], ["light", "Your card in light mode"]]).map(([theme, alt]) =>
        h("img", { class: theme, src: cardSvgPath(user.login, theme), alt, ...CARD_SIZE, loading: "lazy" }))),
    repos.list.length > 0 && [
      h("p", { class: "h2" }, repos.heading),
      h("ul", {}, repos.list.map((repo) => h("li", {}, h("a", { href: repo.url, rel: "noopener" }, h("b", {}, repo.name)), repo.description && `: ${repo.description}`, ` · ${repo.about}`))),
    ],
    h("p", { class: "h2" }, contact.heading),
    h("p", { class: "links" }, contact.links.flatMap((link, i) => [i > 0 && " · ", h("a", { href: link.url, rel: "noopener nofollow ugc" }, link.label)])));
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
