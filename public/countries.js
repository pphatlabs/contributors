import { flag, h, icon } from "./dom.js";
import { countryName, plural } from "./shared.js";

/** @import { UserList } from "../src/api" */

const SPEED = 36; // pixels per second
const still = matchMedia("(prefers-reduced-motion: reduce)");
const mouse = matchMedia("(hover: hover)");
let place = 0; // The list redraws the strip, which then goes on from here.

/**
 * The countries that filter the list, gliding from right to left. They can be scrolled and swiped by hand too.
 * @param {UserList} list
 * @param {(code: string) => string} href The address of the list for a country, or for all of them.
 */
export function countries({ countries: groups, country, tracked }, href) {
  /** @param {string} code @param {Element} sign @param {string} name @param {number} users */
  const link = (code, sign, name, users) =>
    h("a", { id: `country-${code || "all"}`, href: href(code), "data-stay": true, "aria-current": code === (country ?? "") && "true" },
      sign, h("span", {}, h("b", {}, name), h("small", {}, plural(users, "user"))));
  // A shared link can name a country nobody is from.
  const shown = country && !groups.some((group) => group.country === country) ? [{ country, users: 0 }, ...groups] : groups;
  const strip = h("ul", { class: "strip" }, shown.map((group) => h("li", {}, link(group.country, flag(group.country), countryName(group.country), group.users))));

  return {
    node: h("nav", { class: "countries", "aria-label": "Countries" }, link("", icon("globe"), "All countries", tracked), strip),
    ready() {
      const chosen = /** @type {HTMLElement | null} */ (strip.querySelector("[aria-current]"));
      if (chosen) strip.scrollLeft = chosen.offsetLeft - (strip.clientWidth - chosen.offsetWidth) / 2;
      else if (!still.matches && strip.scrollWidth > strip.clientWidth) glide(strip);
    },
  };
}

/** @param {HTMLElement} strip */
function glide(strip) {
  // A second set follows the first, so that going back to the start can't be seen.
  const items = /** @type {HTMLElement[]} */ ([...strip.children]);
  const copies = items.map((item) => {
    const copy = /** @type {HTMLElement} */ (item.cloneNode(true));
    copy.setAttribute("aria-hidden", "true");
    const link = /** @type {HTMLElement} */ (copy.firstElementChild);
    link.removeAttribute("id");
    link.tabIndex = -1;
    return copy;
  });
  strip.append(...copies);
  // Measured each time, as the names change width when their font arrives.
  const length = () => copies[0].offsetLeft - items[0].offsetLeft;
  let at = place % length();
  let last = 0;
  let rest = 0; // no gliding before this time
  strip.scrollLeft = at;
  let set = strip.scrollLeft;

  /** @param {number} now */
  const step = (now) => {
    if (!strip.isConnected) return seen.disconnect();
    const seconds = Math.min(0.1, (now - last) / 1000);
    last = now;
    const lap = length();
    if (Math.abs(strip.scrollLeft - set) > 1) {
      // Somebody is scrolling it.
      at = strip.scrollLeft;
      rest = now + 1500;
      if (at <= 0) at = lap;
    } else if (now > rest && !strip.matches(":focus-within") && !(mouse.matches && strip.matches(":hover"))) {
      at += SPEED * seconds;
    }
    // One past the start, where scrolling back is still possible.
    if (at >= lap + 1) at -= lap;
    if (Math.abs(at - set) >= 0.1) strip.scrollLeft = at;
    set = strip.scrollLeft;
    place = at;
    frame = requestAnimationFrame(step);
  };
  let frame = 0;
  const seen = new IntersectionObserver((entries) => {
    cancelAnimationFrame(frame);
    if (entries.at(-1)?.isIntersecting) frame = requestAnimationFrame(step);
  });
  seen.observe(strip);
  // A finger on it holds it, before it has moved.
  strip.addEventListener("touchstart", () => (rest = performance.now() + 2500), { passive: true });
}
