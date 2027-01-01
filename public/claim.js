import { api, avatar, claimedMark, h, kpi } from "./dom.js";
import { globe } from "./mail.js";
import { AWARDS, CLAIM_TEXT, claimView, PRIVACY_PAGE, SITE, userPath } from "./shared.js";

/**
 * @import { Account } from "../src/api"
 * @import { Child, Page } from "./dom.js"
 */

/** @param {string} action @param {Child[]} children */
const form = (action, ...children) => h("form", { method: "post", action: `/claim/${action}` }, children);

/** Claiming a profile, and then managing it. @param {URLSearchParams} params @returns {Promise<Page>} */
export async function claim(params) {
  /** @type {Account} */
  const account = await api("/claim");
  const { title, heading, em, text, error, notice } = claimView(account, params);
  const { user } = account;
  const signOut = () => form("sign-out", h("button", { class: "btn" }, "Sign out"));

  /** @returns {Child[]} */
  const choices = () => {
    if (!user)
      return [
        account.available && h("a", { class: "btn primary", href: "/auth/github" }, "Sign in with GitHub"),
        h("p", { class: "note" }, "We only learn who you are, and get no access to your code or email. See the ", h("a", { href: PRIVACY_PAGE.path }, "privacy policy"), "."),
      ];
    if (!user.listed) return [h("div", { class: "actions" }, form("add", h("button", { class: "btn primary" }, "Add me to the leaderboard")), signOut())];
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
    ready: globe,
    nodes: [
      h("section", { class: "hero mail claim" },
        h("div", { class: "earth", "aria-hidden": "true" }),
        user ? h("span", { class: "letter face" }, avatar(user.avatar_url, 96, { eager: true }), claimedMark({ login: user.login, claimed: user.listed })) : h("span", { class: "badge" }, h("b", {}, "Claim your profile")),
        h("h1", {}, `${heading} `, h("em", {}, em)),
        h("p", { class: "subtitle" }, text),
        error && h("p", { class: "error", role: "alert" }, error),
        notice && h("p", { class: "notice", role: "status" }, notice),
        choices()),
    ],
  };
}
