import { api, avatar, claimedMark, form, h, icon } from "./dom.js";
import { missing, profile } from "./profile.js";
import { CLAIM_TEXT, claimView, ownTab, PRIVACY_PAGE, SITE, tabPath, userPath } from "./shared.js";

/**
 * @import { Account } from "../src/api"
 * @import { Child, OpenAdd, Page } from "./dom.js"
 */

/** Claiming the profile of whoever is signed in. Once it's theirs, they manage it on the profile itself. @param {URLSearchParams} params @param {OpenAdd} openAdd @returns {Promise<Page>} */
export async function claim(params, openAdd) {
  /** @type {Account} */
  const account = await api("/claim");
  return account.user?.listed ? manage(account, account.user.login, params, openAdd) : draw(account, params);
}

/** The same, from the link on a profile. @param {string} login As it is in the address. @param {URLSearchParams} params @param {OpenAdd} openAdd @returns {Promise<Page>} */
export async function claimProfile(login, params, openAdd) {
  /** @type {Account} */
  let account;
  try {
    account = await api(`/users/${login}/claim`);
  } catch (err) {
    if (err.status !== 404) throw err;
    return missing(login, openAdd);
  }
  return account.profile?.mine && account.user?.listed ? manage(account, account.user.login, params, openAdd) : draw(account, params);
}

/** Their own profile, at the address of its Manage tab. @param {Account} account @param {string} login @param {URLSearchParams} params @param {OpenAdd} openAdd */
function manage(account, login, params, openAdd) {
  history.replaceState(history.state, "", tabPath(login, ownTab(params, account.user?.creator), params));
  return profile(encodeURIComponent(login), openAdd, account);
}

/** @param {Account} account @param {URLSearchParams} params @returns {Page} */
function draw(account, params) {
  const { title, heading, text, error, notice, who, signIn } = claimView(account, params);
  const { user, profile: about } = account;

  /** @returns {Child[]} */
  const choices = () => {
    if (!user || (about && !about.mine))
      return [
        (signIn || user) && h("div", { class: "actions" },
          signIn && h("a", { class: "btn primary", href: signIn.href }, signIn.text),
          user && h("a", { class: "btn", href: "/claim" }, CLAIM_TEXT.manage)),
        h("p", { class: "note" }, "We only learn who you are, and get no access to your code or email. See the ", h("a", { href: PRIVACY_PAGE.path }, "privacy policy"), "."),
      ];
    return [h("div", { class: "actions" }, form("add", h("button", { class: "btn primary" }, about ? CLAIM_TEXT.claim : CLAIM_TEXT.add)), form("sign-out", h("button", { class: "btn" }, "Sign out")))];
  };

  return {
    title,
    description: SITE,
    nodes: [
      about && h("nav", { class: "back", "aria-label": "Breadcrumb" },
        h("a", { href: "/" }, icon("left"), "Leaderboard"),
        h("span", { class: "sep", "aria-hidden": "true" }, "/"),
        h("a", { href: userPath(about.login) }, about.login),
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
