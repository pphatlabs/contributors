import { api, avatar, badgeTimes, claimedMark, flag, h, icon } from "./dom.js";
import { number, userPath, winnersPath, winnersView } from "./shared.js";

/** @import { Page } from "./dom.js" */
/** @import { Winner, Winners } from "../src/api" */

/** @param {Winner & { metal?: string }} user @param {number} size */
const picture = (user, size) => {
  const image = avatar(user.avatar_url, size);
  return user.metal ? h("i", { class: "ring" }, image, icon("crown")) : image;
};

/** Who ended a year, and each month of it, on top of their country. Like winnersPage in src/pages.ts. @param {string} year @returns {Promise<Page>} */
export async function winners(year) {
  /** @type {Winners} */
  const answer = await api(`/winners/${year}`);
  const { title, description, path, heading, em, subtitle, countries, others } = winnersView(answer);
  return {
    title,
    description,
    path,
    nodes: [
      h("nav", { class: "back", "aria-label": "Breadcrumb" },
        h("a", { href: "/" }, "Leaderboard"),
        h("span", { class: "sep", "aria-hidden": "true" }, "/"),
        h("span", { "aria-current": "page" }, heading)),
      h("div", { class: "winners" },
        h("h1", {}, `${heading} `, h("em", {}, em)),
        h("p", { class: "subtitle" }, subtitle),
        countries.length > 1 && h("nav", { class: "jump", "aria-label": "Countries" },
          countries.map(({ country, name }) => h("a", { href: `#${country}` }, flag(country), name))),
        countries.map(({ country, name, podium, months, most }) =>
          h("section", { class: "card place", id: country, "aria-labelledby": `${country}-name` },
            h("div", { class: "card-top" },
              h("h2", { id: `${country}-name` }, flag(country), name),
              h("a", { class: "note", href: `/?country=${country}` }, `${name} leaderboard`)),
            podium.length > 0 && [
              h("h3", {}, `Top 3 of ${year}`),
              h("ol", { class: "podium", "aria-label": `Top three of ${year} in ${name}` },
                podium.map((user) =>
                  h("li", { class: `step ${user.metal}` },
                    h("a", { href: userPath(user.login) },
                      picture(user, 96),
                      h("span", { class: "spot" }, h("span", { class: "sr" }, "Rank "), number(user.rank)),
                      h("span", { class: "title" }, h("b", {}, user.name ?? user.login), claimedMark(user)),
                      h("small", {}, `@${user.login}`),
                      h("span", { class: "total" }, h("b", {}, number(user.count)), h("small", {}, `in ${year}`)))))),
            ],
            months.length > 0 && [
              h("h3", {}, "#1 of each month"),
              ...most.map(({ winner, months: won }) =>
                h("p", { class: "most gold" },
                  h("span", {}, "Most months at #1"),
                  h("a", { href: userPath(winner.login) }, avatar(winner.avatar_url, 24), h("b", {}, winner.name ?? winner.login)),
                  badgeTimes(won.length),
                  h("small", {}, won.join(", ")))),
              h("ol", { class: "month-wins" },
                months.map(({ name: month, winners: first }) =>
                  h("li", { class: "gold" },
                    h("small", {}, month),
                    first.map((user) =>
                      h("a", { href: userPath(user.login) },
                        h("i", { class: "ring" }, avatar(user.avatar_url, 36)),
                        h("span", {}, h("b", {}, user.name ?? user.login), h("small", {}, `@${user.login}`))))))),
            ])),
        others.length > 0 && h("p", { class: "ask" }, "Other years: ",
          others.flatMap((other, i) => [i ? ", " : "", h("a", { href: winnersPath(other) }, other)]))),
    ],
  };
}
