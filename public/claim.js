import { api, avatar, h } from "./dom.js";
import { globe } from "./mail.js";
import { claimView, PRIVACY_PAGE, SITE, userPath } from "./shared.js";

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
  const picture = user && avatar(user.avatar_url, 88, { eager: true });
  picture?.classList.add("letter");

  /** @returns {Child[]} */
  const choices = () => {
    if (!user)
      return [
        account.available && h("a", { class: "btn primary", href: "/auth/github" }, "Sign in with GitHub"),
        h("p", { class: "note" }, "We only learn who you are, and get no access to your code or email. See the ", h("a", { href: PRIVACY_PAGE.path }, "privacy policy"), "."),
      ];
    if (!user.listed) return [h("div", { class: "actions" }, form("add", h("button", { class: "btn primary" }, "Add me to the leaderboard")), signOut())];
    return [
      h("p", { class: "actions" }, h("a", { class: "btn primary", href: userPath(user.login) }, "See your profile")),
      h("div", { class: "choices" },
        h("section", { class: "card" },
          h("h2", {}, "Your rank by email"),
          user.weekly
            ? [h("p", {}, "Your rank and count are in your weekly email."), form("stop-weekly", h("button", { class: "btn" }, "Leave them out"))]
            : [
                h("p", {}, "Get your own rank and count every Monday, next to the top 10. We ask the address to confirm first."),
                form("weekly",
                  h("input", { type: "email", name: "email", required: true, maxlength: 254, placeholder: "you@example.com", autocomplete: "email", "aria-label": "Email address" }),
                  h("button", { class: "btn" }, "Get it")),
              ]),
        h("section", { class: "card" },
          h("h2", {}, "Leave the leaderboard"),
          h("p", {}, "This deletes your profile and its rank history here. Nobody can add you again, except yourself."),
          form("remove", h("label", {}, h("input", { type: "checkbox", required: true }), " I want to leave"), h("button", { class: "btn" }, "Remove me")))),
      signOut(),
    ];
  };

  return {
    title,
    description: SITE,
    ready: globe,
    nodes: [
      h("section", { class: "hero mail claim" },
        h("div", { class: "earth", "aria-hidden": "true" }),
        picture || h("span", { class: "badge" }, h("b", {}, "Claim your profile")),
        h("h1", {}, `${heading} `, h("em", {}, em)),
        h("p", { class: "subtitle" }, text),
        error && h("p", { class: "error", role: "alert" }, error),
        notice && h("p", { class: "notice", role: "status" }, notice),
        choices()),
    ],
  };
}
