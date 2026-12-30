/** Makes an element. Children that are strings become text nodes, never HTML. */
export function h(tag, props = {}, ...children) {
  return fill(document.createElement(tag), props, children);
}

/** The same, for SVG. */
export function s(tag, props = {}, ...children) {
  return fill(document.createElementNS("http://www.w3.org/2000/svg", tag), props, children);
}

function fill(el, props, children) {
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue;
    if (key.startsWith("on")) el.addEventListener(key.slice(2), value);
    else el.setAttribute(key, value === true ? "" : value);
  }
  el.append(...children.flat().filter((child) => child !== null && child !== undefined && child !== false));
  return el;
}

// The Worker sends the first answer along with the page.
let sent = JSON.parse(document.getElementById("data")?.textContent ?? "null");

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

export const number = (n) => n.toLocaleString("en");
export const plural = (n, one, many = `${one}s`) => `${number(n)} ${n === 1 ? one : many}`;
/** Days are UTC dates, so they are shown in UTC too. */
export const day = (date, options = { day: "numeric", month: "short", year: "numeric" }) =>
  new Date(date).toLocaleDateString("en-GB", { timeZone: "UTC", ...options });

export const avatar = (url, size, { alt = "", eager = false } = {}) => {
  const src = new URL(url);
  src.searchParams.set("s", size * 2);
  return h("img", {
    class: "avatar",
    src: src.href,
    alt,
    width: size,
    height: size,
    ...(eager ? { fetchpriority: "high" } : { loading: "lazy", decoding: "async" }),
  });
};

const regions = new Intl.DisplayNames(["en"], { type: "region" });
export const countryName = (code) => regions.of(code).replace(/ SAR China$/, "");
/** Drawn by the flag font, as Windows has no flags of its own. The country's name has to be beside it or in its label. */
export const flag = (code, props = { "aria-hidden": "true" }) =>
  h("span", { class: "flag", ...props }, String.fromCodePoint(...[...code].map((letter) => letter.charCodeAt(0) + 0x1f1a5)));

const PATHS = {
  arrow: "M7 7h10v10M7 17 17 7",
  crown: "M11.562 3.266a.5.5 0 0 1 .876 0L15.39 8.87a1 1 0 0 0 1.516.294L21.183 5.5a.5.5 0 0 1 .798.519l-2.834 10.246a1 1 0 0 1-.956.734H5.81a1 1 0 0 1-.957-.734L2.02 6.02a.5.5 0 0 1 .798-.519l4.276 3.664a1 1 0 0 0 1.516-.294z",
  globe: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20M2 12h20M12 2a15 15 0 0 1 0 20 15 15 0 0 1 0-20",
  search: "M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16M21 21l-4.3-4.3",
  close: "M18 6 6 18M6 6l12 12",
  left: "M19 12H5M12 19l-7-7 7-7",
  company: "M3 21h18M5 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16M15 9h2a2 2 0 0 1 2 2v10M9 7h2M9 11h2M9 15h2",
  pin: "M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11M12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5",
  people: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8",
  repos: "M4 19V5a2.5 2.5 0 0 1 2.5-2.5H20v19H6.5a2.5 2.5 0 0 1 0-5H20",
  joined: "M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2",
  flame: "M12 3q1 4 4 6.5t3 5.5a1 1 0 0 1-14 0 5 5 0 0 1 1-3 1 1 0 0 0 5 0c0-2-1.5-3-1.5-5q0-2 2.5-4",
};
export const icon = (name) =>
  s("svg", { class: `icon ${name}`, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", "stroke-width": 2, "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true" }, s("path", { d: PATHS[name] }));

const ROLES = { creator: ["Creator", "Created this leaderboard"], contributor: ["Contributor", "Contributed to this leaderboard's code"] };
/** Marks the people who build this project. Nothing for everyone else. */
export const roleBadge = (role) => role && h("span", { class: `role ${role}`, title: ROLES[role][1] }, ROLES[role][0]);

/** A bar for a count, next to the highest one. The number is always beside it, so it's hidden from screen readers. */
export function bar(share) {
  const fill = h("i");
  // Not a style attribute: the page's Content-Security-Policy blocks those.
  fill.style.width = `${share * 100}%`;
  return h("span", { class: "bar", "aria-hidden": "true" }, fill);
}
