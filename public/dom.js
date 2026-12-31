import { avatarUrl, claimedBy, flagOf, levelText, listPath, medalOf, number, PERIODS, ROLES } from "./shared.js";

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

/** The Worker sends the first answer along with the page. @type {{ path: string, json: any } | null} */
let sent = JSON.parse(document.getElementById("data")?.textContent ?? "null");

/**
 * What the call gives back is up to who calls: src/api.ts has the answers.
 * @param {string} path
 * @param {object} [data]
 * @returns {Promise<any>}
 */
export async function api(path, data) {
  const first = sent;
  sent = null;
  if (!data && first?.path === path) return first.json;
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
  return json;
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

const PATHS = {
  arrow: "M7 7h10v10M7 17 17 7",
  crown: "M11.562 3.266a.5.5 0 0 1 .876 0L15.39 8.87a1 1 0 0 0 1.516.294L21.183 5.5a.5.5 0 0 1 .798.519l-2.834 10.246a1 1 0 0 1-.956.734H5.81a1 1 0 0 1-.957-.734L2.02 6.02a.5.5 0 0 1 .798-.519l4.276 3.664a1 1 0 0 0 1.516-.294z",
  globe: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20M2 12h20M12 2a15 15 0 0 1 0 20 15 15 0 0 1 0-20",
  sun: "M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41",
  moon: "M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9",
  search: "M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16M21 21l-4.3-4.3",
  close: "M18 6 6 18M6 6l12 12",
  plus: "M12 5v14M5 12h14",
  check: "m5 12.5 4.5 4.5L19 7.5",
  minimize: "M5 12h14",
  restore: "M4 9h11v11H4zM9 9V4h11v11h-5",
  left: "M19 12H5M12 19l-7-7 7-7",
  company: "M3 21h18M5 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16M15 9h2a2 2 0 0 1 2 2v10M9 7h2M9 11h2M9 15h2",
  pin: "M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11M12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5",
  people: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8",
  repos: "M4 19V5a2.5 2.5 0 0 1 2.5-2.5H20v19H6.5a2.5 2.5 0 0 1 0-5H20",
  joined: "M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2",
  commit: "M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8M2 12h6M16 12h6",
  copy: "M10 8h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2V10a2 2 0 0 1 2-2M4 16a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2",
  github: "M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.4 5.4 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65S8.93 17.38 9 18v4M9 18c-4.51 2-5-2-7-2",
  heading: "M6 12h12M6 20V4M18 20V4",
  bold: "M6 12h9a4 4 0 0 1 0 8H7a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h7a4 4 0 0 1 0 8",
  italic: "M19 4h-9M14 20H5M15 4 9 20",
  quote: "M17 6H3M21 12H8M21 18H8M3 12v6",
  brackets: "m16 18 6-6-6-6M8 6l-6 6 6 6",
  link: "M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71",
  bullets: "M3 12h.01M3 18h.01M3 6h.01M8 12h13M8 18h13M8 6h13",
  numbers: "M10 12h11M10 18h11M10 6h11M4 10h2M4 6h1v4M6 18H4c0-1 2-2 2-3s-1-1.5-2-1",
  tasks: "M13 5h8M13 12h8M13 19h8M3 17l2 2 4-4M3 7l2 2 4-4",
  award: "M12 14a6 6 0 1 0 0-12 6 6 0 0 0 0 12M15.5 12.9 17 22l-5-3-5 3 1.5-9.1",
  idcard: "M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2M8.5 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4M5.5 16a3 3 0 0 1 6 0M15 10h3.5M15 14h3.5",
  layout: "M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2M3 9h18M9 21V9",
  bars: "M6 20v-6M12 20V4M18 20V10",
  heart: "M12 20.5S3 15 3 8.7A4.7 4.7 0 0 1 12 6.8 4.7 4.7 0 0 1 21 8.7C21 15 12 20.5 12 20.5",
  star: "m12 3 2.7 5.7 6.3.8-4.6 4.3 1.2 6.2-5.6-3.1L6.4 20l1.2-6.2L3 9.5l6.3-.8z",
  flame: "M12 3q1 4 4 6.5t3 5.5a1 1 0 0 1-14 0 5 5 0 0 1 1-3 1 1 0 0 0 5 0c0-2-1.5-3-1.5-5q0-2 2.5-4",
};
/** @typedef {keyof typeof PATHS} IconName */
/** @param {IconName} name */
export const icon = (name) =>
  s("svg", { class: `icon ${name}`, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", "stroke-width": 2, "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true" }, s("path", { d: PATHS[name] }));

/** Marks the people who build this project. Nothing for everyone else. @param {Role | null} role */
export const roleBadge = (role) => role && h("span", { class: `role ${role}`, title: ROLES[role][1] }, ROLES[role][0]);

/** Beside the name of who claimed their profile. The label also shows on hover, see style.css. @param {{ login: string, claimed: boolean }} user */
export const claimedMark = ({ login, claimed }) => claimed && h("span", { class: "claimed", role: "img", "aria-label": claimedBy(login) });

/** An achievement. @param {import("./shared.js").Badge} badge @param {Props} [props] @param {Child[]} more */
export const badgeCard = (badge, props = {}, ...more) =>
  h("li", { class: badge.metal, ...props },
    h("span", { class: "trophy", "aria-hidden": "true" }, h("i", {}, icon(badge.icon))),
    h("b", {}, badge.name),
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
