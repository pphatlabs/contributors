import { avatarUrl, CLAIM_TEXT, claimedBy, flagOf, ICONS, levelText, listPath, medalOf, NEWBIE, number, PERIODS, PRIVACY_PAGE, ROLES } from "./shared.js";

/**
 * @import { Role } from "../src/api"
 * @typedef {Node | string | false | null | undefined} Child
 * @typedef {Record<string, unknown>} Props Attributes, and listeners under names like "onclick".
 */

/**
 * What app.js draws. Without a path, search engines are told to leave the page out.
 * @typedef {object} Page
 * @property {string} title
 * @property {string} [description]
 * @property {string} [path]
 * @property {string} [prev]
 * @property {string} [next]
 * @property {Child[]} nodes
 * @property {() => void} [ready] Called once the nodes are on the page.
 */

/** @typedef {(username?: string) => void} OpenAdd Opens the form that adds a user. */
/** @typedef {(url: string, options?: { replace?: boolean, top?: boolean }) => Promise<void>} Go */

/**
 * Makes an element. Children that are strings become text nodes, never HTML.
 * @template {keyof HTMLElementTagNameMap} Tag
 * @param {Tag} tag
 * @param {Props} props
 * @param {(Child | Child[])[]} children
 */
export function h(tag, props = {}, ...children) {
  return fill(document.createElement(tag), props, children);
}

/**
 * The same, for SVG.
 * @template {keyof SVGElementTagNameMap} Tag
 * @param {Tag} tag
 * @param {Props} props
 * @param {(Child | Child[])[]} children
 */
export function s(tag, props = {}, ...children) {
  return fill(document.createElementNS("http://www.w3.org/2000/svg", tag), props, children);
}

/**
 * @template {Element} E
 * @param {E} el
 * @param {Props} props
 * @param {(Child | Child[])[]} children
 */
function fill(el, props, children) {
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue;
    if (key.startsWith("on")) el.addEventListener(key.slice(2), /** @type {EventListener} */ (value));
    else el.setAttribute(key, value === true ? "" : String(value));
  }
  el.append(...children.flat().filter((child) => child !== null && child !== undefined && child !== false));
  return el;
}

/** The Worker sends the first answers along with the page. @type {{ path: string, json: any }[]} */
let sent = [JSON.parse(document.getElementById("data")?.textContent ?? "[]")].flat();

/**
 * What the owner of a profile sees of it, for a minute, so that its tabs switch at once.
 * Saving anything there loads the document again, which forgets it. @type {Map<string, { at: number, json: any }>}
 */
const kept = new Map();
/** @param {string} path @param {any} json */
function keep(path, json) {
  if (json.profile_owner || json.profile?.mine) kept.set(path, { at: Date.now(), json });
  return json;
}

/**
 * What the call gives back is up to who calls: src/api.ts has the answers.
 * @param {string} path
 * @param {object} [data]
 * @returns {Promise<any>}
 */
export async function api(path, data) {
  const first = sent.find((one) => one.path === path);
  // Only for the first page. Later ones ask again.
  sent = first ? sent.filter((one) => one !== first) : [];
  if (!data && first) return keep(path, first.json);
  const before = kept.get(path);
  if (!data && before && Date.now() - before.at < 60_000) return before.json;
  let res;
  try {
    res = await fetch(`/api${path}`, data
      ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) }
      : { signal: AbortSignal.timeout(15_000) });
  } catch {
    throw new Error("Could not reach the server. Check your connection, then try again.");
  }
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(json.error ?? "Something went wrong. Try again."), { status: res.status });
  return data ? json : keep(path, json);
}

/** @param {string} url @param {number} size */
export const avatar = (url, size, { alt = "", eager = false } = {}) =>
  h("img", {
    class: "avatar",
    src: avatarUrl(url, size),
    alt,
    width: size,
    height: size,
    ...(eager ? { fetchpriority: "high" } : { loading: "lazy", decoding: "async" }),
  });

/**
 * Drawn by the flag font, as Windows has no flags of its own. The country's name has to be beside it or in its label.
 * @param {string} code
 * @param {Props} [props]
 */
export const flag = (code, props = { "aria-hidden": "true" }) =>
  h("span", { class: "flag", ...props }, flagOf(code));

/** @typedef {keyof typeof ICONS} IconName */
/** @param {IconName} name */
export const icon = (name) =>
  s("svg", { class: `icon ${name}`, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", "stroke-width": 2, "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true" }, s("path", { d: ICONS[name] }));

/** A form that src/index.ts answers. @param {string} action @param {(Child | Child[])[]} children */
export const form = (action, ...children) => h("form", { method: "post", action: `/claim/${action}` }, ...children);

/** A text with the link to the policy in it. @param {string[]} text */
export const withPolicy = ([before, after]) => [before, h("a", { href: PRIVACY_PAGE.path }, CLAIM_TEXT.policy), after];

/** Marks the people who build this project. Nothing for everyone else. @param {Role | null} role */
export const roleBadge = (role) => role && h("span", { class: `role ${role}`, title: ROLES[role][1] }, ROLES[role][0]);

/** Marks who was added in the last days. Only in the list. @param {{ newbie: boolean }} user */
export const newbieBadge = ({ newbie }) => newbie && h("span", { class: "role newbie", title: NEWBIE[1] }, NEWBIE[0]);

/** Beside the name of who claimed their profile. The label also shows on hover, see style.css. @param {{ login: string, claimed: boolean }} user */
export const claimedMark = ({ login, claimed }) => claimed && h("span", { class: "claimed", role: "img", "aria-label": claimedBy(login) });

/** How often a badge was earned, as a pill beside its name. @param {number | undefined} times */
export const badgeTimes = (times) =>
  !!times && h("em", { class: "times" }, h("span", { class: "sr" }, `, ${number(times)} times`), h("span", { "aria-hidden": "true" }, `×${number(times)}`));

/** An achievement in the README studio's shelf. @param {import("./shared.js").Badge} badge @param {Props} [props] @param {Child[]} more */
export const badgeCard = (badge, props = {}, ...more) =>
  h("li", { class: badge.metal, ...props },
    h("span", { class: "trophy", "aria-hidden": "true" }, h("i", {}, icon(badge.icon))),
    h("span", { class: "badge-name" }, h("b", {}, badge.name), badgeTimes(badge.times)),
    h("small", {}, badge.note),
    badge.next && h("progress", { value: badge.next.share, max: 1, "aria-label": "Progress to the next level" }),
    h("small", { class: "next" }, levelText(badge)),
    ...more);

/** Someone's count and rank in one period. @param {import("../src/api").UserDetail["periods"][number]} place @param {number} tracked */
export const kpi = ({ period, count, rank }, tracked) =>
  h("div", { class: "kpi" },
    h("dt", {}, PERIODS[period]),
    h("dd", {}, number(count)),
    h("dd", { class: "note" }, h("a", { class: medalOf({ count, rank }), href: listPath({ period }) }, `Rank ${number(rank)} of ${number(tracked)}`)));

/** A bar for a count, next to the highest one. The number is always beside it, so it's hidden from screen readers. @param {number} share */
export function bar(share) {
  const fill = h("i");
  // Not a style attribute: the page's Content-Security-Policy blocks those.
  fill.style.width = `${share * 100}%`;
  return h("span", { class: "bar", "aria-hidden": "true" }, fill);
}

/**
 * Asks before something that can't be undone. It starts on Cancel, and Escape cancels too.
 * It is within the page, so that it goes when the page does.
 * @param {string} question
 * @param {string} text What would happen.
 * @param {string} action What the button that goes ahead says.
 * @returns {Promise<boolean>}
 */
export function ask(question, text, action) {
  return new Promise((resolve) => {
    const dialog = h("dialog", { class: "ask", role: "alertdialog", "aria-labelledby": "ask-title", "aria-describedby": "ask-text", onclose: () => {
      dialog.remove();
      resolve(dialog.returnValue === "yes");
    } },
      h("form", { method: "dialog" },
        h("h2", { id: "ask-title" }, question),
        h("p", { id: "ask-text" }, text),
        h("div", { class: "actions" },
          h("button", { class: "btn", value: "no", autofocus: true }, "Cancel"),
          h("button", { class: "btn danger", value: "yes" }, action))));
    document.getElementById("main")?.append(dialog);
    dialog.showModal();
  });
}
