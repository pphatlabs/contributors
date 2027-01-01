import { api, avatar, claimedMark, h, icon, kpi } from "./dom.js";
import { missing } from "./profile.js";
import { AWARDS, CLAIM_TEXT, claimView, PRIVACY_PAGE, SITE, userPath } from "./shared.js";

/**
 * @import { Account } from "../src/api"
 * @import { Child, OpenAdd, Page } from "./dom.js"
 */

/** @param {string} action @param {Child[]} children */
const form = (action, ...children) => h("form", { method: "post", action: `/claim/${action}` }, children);

/** Claiming the profile of whoever is signed in, and then managing it. @param {URLSearchParams} params */
export const claim = async (params) => draw(await api("/claim"), params);

/** The same, from the link on a profile. @param {string} login As it is in the address. @param {URLSearchParams} params @param {OpenAdd} openAdd @returns {Promise<Page>} */
export async function claimProfile(login, params, openAdd) {
  try {
    return draw(await api(`/users/${login}/claim`), params);
  } catch (err) {
    if (err.status !== 404) throw err;
    return missing(login, openAdd);
  }
}

/** @param {Account} account @param {URLSearchParams} params @returns {Page} */
function draw(account, params) {
  const { title, heading, text, error, notice, who, signIn } = claimView(account, params);
  const { user, profile } = account;
  const signOut = () => form("sign-out", h("button", { class: "btn" }, "Sign out"));

  /** @returns {Child[]} */
  const choices = () => {
    if (!user || (profile && !profile.mine))
      return [
        (signIn || user) && h("div", { class: "actions" },
          signIn && h("a", { class: "btn primary", href: signIn.href }, signIn.text),
          user && h("a", { class: "btn", href: "/claim" }, CLAIM_TEXT.manage)),
        h("p", { class: "note" }, "We only learn who you are, and get no access to your code or email. See the ", h("a", { href: PRIVACY_PAGE.path }, "privacy policy"), "."),
      ];
    if (!user.listed) return [h("div", { class: "actions" }, form("add", h("button", { class: "btn primary" }, profile ? CLAIM_TEXT.claim : CLAIM_TEXT.add)), signOut())];
    return [
      h("div", { class: "actions" }, h("a", { class: "btn primary", href: userPath(user.login) }, "See your profile"), signOut()),
      user.periods.length > 0 && h("dl", { class: "kpis" }, user.periods.map((place) => kpi(place, user.tracked))),
      h("div", { class: "card settings" },
        h("section", {},
          h("div", {},
            h("h2", {}, "Your rank by email", user.weekly && [" ", h("span", { class: "on" }, "On")]),
            h("p", {}, user.weekly ? CLAIM_TEXT.weeklyOn : CLAIM_TEXT.weekly)),
          user.weekly
            ? form("stop-weekly", h("button", { class: "btn" }, "Turn off"))
            : form("weekly",
                h("input", { type: "email", name: "email", required: true, maxlength: 254, placeholder: "you@example.com", autocomplete: "email", "aria-label": "Email address" }),
                h("button", { class: "btn" }, "Get it"))),
        user.creator && h("section", { class: "badge-settings" },
          h("div", {}, h("h2", {}, "Give a badge"), h("p", {}, CLAIM_TEXT.award)),
          form("award",
            h("input", { name: "username", required: true, maxlength: 100, placeholder: "GitHub username", autocomplete: "off", autocapitalize: "none", spellcheck: "false", "aria-label": "GitHub username" }),
            h("select", { name: "award", "aria-label": "Badge" }, Object.entries(AWARDS).map(([award, { name }]) => h("option", { value: award }, name))),
            h("button", { class: "btn primary" }, "Give"),
            h("button", { class: "btn danger", name: "take", value: "1" }, "Take away"))),
        h("details", {},
          h("summary", {}, "Leave the leaderboard"),
          h("p", {}, CLAIM_TEXT.leave),
          form("remove", h("label", {}, h("input", { type: "checkbox", required: true }), " I want to leave"), h("button", { class: "btn danger" }, "Remove me")))),
    ];
  };

  return {
    title,
    description: SITE,
    nodes: [
      profile && h("nav", { class: "back", "aria-label": "Breadcrumb" },
        h("a", { href: "/" }, icon("left"), "Leaderboard"),
        h("span", { class: "sep", "aria-hidden": "true" }, "/"),
        h("a", { href: userPath(profile.login) }, profile.login),
        h("span", { class: "sep", "aria-hidden": "true" }, "/"),
        h("span", { "aria-current": "page" }, CLAIM_TEXT.crumb)),
      h("section", { class: "hero mail claim" },
        who && h("span", { class: "letter face" }, avatar(who.avatar_url, 96, { eager: true }), claimedMark(who)),
        h("h1", {}, heading),
        h("p", { class: "subtitle" }, text),
        error && h("p", { class: "error", role: "alert" }, error),
        notice && h("p", { class: "notice", role: "status" }, notice),
        choices()),
    ],
  };
}
