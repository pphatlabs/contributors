import { api, h } from "./dom.js";
import { claim, claimProfile } from "./claim.js";
import { faq } from "./faq.js";
import { leaderboard } from "./leaderboard.js";
import { mail, privacy } from "./mail.js";
import { profile, readmePage } from "./profile.js";
import { winners } from "./winners.js";
import { asksToClaim, FAQ_PAGE, NEW_YEAR, PRIVACY_PAGE, ROBOTS, SITE, userPath } from "./shared.js";

/** @import { Go, OpenAdd, Page } from "./dom.js" */

const main = /** @type {HTMLElement} */ (document.getElementById("main"));
const dialog = /** @type {HTMLDialogElement} */ (document.getElementById("add"));
const input = /** @type {HTMLInputElement} */ (document.getElementById("username"));
const error = /** @type {HTMLElement} */ (document.getElementById("add-error"));
let visit = 0;

/** Draws the page for the current address. */
async function render() {
  const mine = ++visit;
  const { pathname } = location;
  const params = new URLSearchParams(location.search);
  const user = pathname.match(/^\/users\/([^/]+)(\/readme)?\/?$/);
  main.setAttribute("aria-busy", "true");
  /** @type {Page} */
  let page;
  try {
    if (user && !user[2] && asksToClaim(params)) page = await claimProfile(user[1], params, openAdd);
    else if (user) page = await (user[2] ? readmePage : profile)(user[1], openAdd);
    else if (pathname === "/") page = await leaderboard(params, { go, openAdd });
    else if (/^\/winners\/\d{4}\/?$/.test(pathname)) page = await winners(pathname.split("/")[2]);
    else if (pathname.replace(/\/$/, "") === FAQ_PAGE.path) page = faq();
    else if (pathname === "/claim") page = await claim(params, openAdd);
    else if (pathname.replace(/\/$/, "") === PRIVACY_PAGE.path) page = privacy();
    else if (["/subscribe", "/subscribe/confirm", "/unsubscribe", "/claim/email"].includes(pathname)) page = mail(pathname, params);
    else page = { title: "Page not found", description: SITE, nodes: [h("div", { class: "empty page" }, h("h1", {}, "Page not found"), h("a", { class: "btn", href: "/" }, "Go to the leaderboard"))] };
  } catch (err) {
    page = { title: "Something went wrong", nodes: [h("div", { class: "empty page" }, h("p", {}, err.message), h("button", { type: "button", class: "btn", onclick: render }, "Try again"))] };
  }
  // A newer visit started while this one was loading.
  if (mine !== visit) return;
  // Only the search field has a caret and a value. For anything else they are undefined.
  const active = /** @type {HTMLInputElement | null} */ (document.activeElement);
  const focused = active && main.contains(active) ? active.id : "";
  const caret = focused ? active?.selectionStart : null;
  const typed = focused === "search" ? active?.value : undefined;
  syncHead(page);
  main.replaceChildren(...page.nodes.filter((node) => node !== null && node !== undefined && node !== false));
  syncBackToTop();
  main.removeAttribute("aria-busy");
  page.ready?.();
  // Redrawing replaces the control in use, so give the focus back to its successor.
  const again = focused && /** @type {HTMLInputElement | null} */ (document.getElementById(focused));
  if (again) {
    if (typed !== undefined) again.value = typed;
    again.focus({ preventScroll: true });
    if (typeof caret === "number") again.setSelectionRange(caret, caret);
  }
}

/** @param {Page} page */
function syncHead({ title, description, path, prev, next }) {
  document.title = title;
  /** @param {string} name @param {string} [content] */
  const setMeta = (name, content) => {
    /** @type {HTMLMetaElement | null} */
    let el = document.head.querySelector(`meta[name="${name}"]`);
    if (!content) return el?.remove();
    if (!el) {
      el = document.createElement("meta");
      el.name = name;
      document.head.append(el);
    }
    el.content = content;
  };
  /** @param {string} rel @param {string} [href] */
  const setLink = (rel, href) => {
    /** @type {HTMLLinkElement | null} */
    let el = document.head.querySelector(`link[rel="${rel}"]`);
    if (!href) return el?.remove();
    if (!el) {
      el = document.createElement("link");
      el.rel = rel;
      document.head.append(el);
    }
    el.href = new URL(href, location.origin).href;
  };
  if (description) setMeta("description", description);
  setMeta("robots", path ? ROBOTS.listed : ROBOTS.unlisted);
  setLink("canonical", path);
  setLink("prev", prev);
  setLink("next", next);
}

// The browser can't restore the place itself, as the page is still empty when it tries.
history.scrollRestoration = "manual";
/** @type {number | undefined} */
let scrolled;
function keepPlace() {
  clearTimeout(scrolled);
  history.replaceState({ ...history.state, y: scrollY }, "");
}
function syncBackToTop() {
  document.querySelector(".back-to-top")?.toggleAttribute("data-visible", scrollY > 600);
}
addEventListener("scroll", () => {
  clearTimeout(scrolled);
  scrolled = setTimeout(keepPlace, 150);
}, { passive: true });
addEventListener("scroll", syncBackToTop, { passive: true });

async function restore() {
  clearTimeout(scrolled);
  const y = history.state?.y ?? 0;
  await render();
  scrollTo(0, y);
}

/** Goes to another address without loading the document again. @type {Go} */
async function go(url, { replace = false, top = true } = {}) {
  keepPlace();
  // "fromList" lets the link on a user's page go back to the list as it was.
  history[replace ? "replaceState" : "pushState"]({ fromList: location.pathname === "/" }, "", url);
  const leaving = top && !(document.activeElement?.id && main.contains(document.activeElement));
  await render();
  if (top) scrollTo(0, 0);
  // A new choice from further down the list starts at its top.
  else {
    const board = document.getElementById("board");
    if (board && board.getBoundingClientRect().top < 0) board.scrollIntoView();
  }
  if (leaving) main.focus({ preventScroll: true });
}

/** @type {OpenAdd} */
function openAdd(username = "") {
  input.value = username;
  error.textContent = "";
  dialog.showModal();
}

document.addEventListener("click", (event) => {
  const target = /** @type {Element} */ (event.target);
  if (target.closest("[data-close]")) return dialog.close();
  if (target.closest("[data-top]")) {
    event.preventDefault();
    scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    return;
  }
  const link = /** @type {HTMLAnchorElement | null} */ (target.closest("a[href]"));
  if (!link || link.hasAttribute("data-more") || link.pathname === "/stories" || link.pathname.replace(/\/$/, "") === "/winners" || link.pathname.startsWith("/stories/") || link.pathname.startsWith("/auth/") || link.pathname === "/rss.xml" || link.origin !== location.origin || link.hash || link.target || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  if (link.hasAttribute("data-back") && history.state?.fromList) return history.back();
  go(link.href, { top: !link.hasAttribute("data-stay") });
});
// "/" jumps to the search, as on many sites. Escape clears it, then leaves it.
document.addEventListener("keydown", (event) => {
  const field = document.getElementById("search");
  if (!(field instanceof HTMLInputElement) || dialog.open || event.defaultPrevented || event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return;
  const active = document.activeElement;
  if (event.key === "/" && (active === document.body || active === main || active === null)) {
    event.preventDefault();
    field.focus();
  } else if (event.key === "Escape" && event.target === field) {
    event.preventDefault();
    if (field.value) {
      field.value = "";
      field.dispatchEvent(new Event("input"));
    } else {
      field.blur();
    }
  }
});
addEventListener("popstate", restore);

// Forms the server answers with another page: the button shows that it is working, and a second press doesn't send it again.
document.addEventListener("submit", (event) => {
  const { target, submitter } = event;
  if (event.defaultPrevented || !(target instanceof HTMLFormElement) || target.method !== "post") return;
  if (target.querySelector("[aria-busy]")) return event.preventDefault();
  // Not disabled, as the name and value of a disabled button aren't sent.
  submitter?.setAttribute("aria-busy", "true");
});
// Back to a page that the browser kept as it was.
addEventListener("pageshow", ({ persisted }) => {
  if (persisted) for (const button of document.querySelectorAll("button[aria-busy]")) button.removeAttribute("aria-busy");
});

const form = /** @type {HTMLFormElement} */ (dialog.querySelector("form"));
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = /** @type {HTMLButtonElement} */ (event.submitter ?? form.querySelector(".primary"));
  if (button.disabled) return;
  button.disabled = true;
  button.textContent = "Adding…";
  error.textContent = "";
  try {
    const { login } = await api("/users", { username: input.value });
    dialog.close();
    await go(userPath(login));
  } catch (err) {
    error.textContent = err.message;
    input.focus();
  } finally {
    button.disabled = false;
    button.textContent = "Add user";
  }
});

restore();
// A failure only means that there is no popup.
if (Date.now() >= NEW_YEAR.from && Date.now() < NEW_YEAR.until) import("./newyear.js").then(({ newYear }) => newYear()).catch(() => {});
