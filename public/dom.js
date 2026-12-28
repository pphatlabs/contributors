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

export async function api(path, data) {
  let res;
  try {
    res = await fetch(`/api${path}`, data && { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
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

export const avatar = (url, size) => {
  const src = new URL(url);
  src.searchParams.set("s", size * 2);
  return h("img", { class: "avatar", src: src.href, alt: "", width: size, height: size, loading: "lazy" });
};
