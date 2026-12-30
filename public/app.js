import { api, h } from "./dom.js";
import { leaderboard } from "./leaderboard.js";
import { profile } from "./profile.js";

const main = document.getElementById("main");
const dialog = document.getElementById("add");
const input = document.getElementById("username");
const error = document.getElementById("add-error");
let visit = 0;

/** Draws the page for the current address. */
async function render() {
  const mine = ++visit;
  const { pathname } = location;
  const user = pathname.match(/^\/users\/([^/]+)\/?$/);
  main.setAttribute("aria-busy", "true");
  let page;
  try {
    if (user) page = await profile(user[1], openAdd);
    else if (pathname === "/") page = await leaderboard(new URLSearchParams(location.search), { go, openAdd });
    else page = { title: "Page not found", description: "GitHub Top Contributors & Top Commits Leaderboard", noindex: true, nodes: [h("div", { class: "empty page" }, h("h1", {}, "Page not found"), h("a", { class: "btn", href: "/" }, "Go to the leaderboard"))] };
  } catch (err) {
    page = { title: "Something went wrong", noindex: true, nodes: [h("div", { class: "empty page" }, h("p", {}, err.message), h("button", { type: "button", class: "btn", onclick: render }, "Try again"))] };
  }
  // A newer visit started while this one was loading.
  if (mine !== visit) return;
  const focused = main.contains(document.activeElement) ? document.activeElement.id : "";
  const caret = focused ? document.activeElement.selectionStart : null;
  const typed = focused === "search" ? document.activeElement.value : null;
  syncHead(page);
  main.replaceChildren(...page.nodes);
  main.removeAttribute("aria-busy");
  page.ready?.();
  // Redrawing replaces the control in use, so give the focus back to its successor.
  const again = focused && document.getElementById(focused);
  if (again) {
    if (typed !== null) again.value = typed;
    again.focus({ preventScroll: true });
    if (typeof caret === "number") again.setSelectionRange(caret, caret);
  }
}

function syncHead({ title, description, canonical, prev, next, noindex }) {
  document.title = title;
  const setMeta = (name, content) => {
    let el = document.head.querySelector(`meta[name="${name}"]`);
    if (!content) return el?.remove();
    if (!el) {
      el = document.createElement("meta");
      el.name = name;
      document.head.append(el);
    }
    el.content = content;
  };
  const setLink = (rel, href) => {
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
  setMeta("robots", noindex ? "noindex" : "");
  setLink("canonical", noindex ? "" : canonical);
  setLink("prev", noindex ? "" : prev);
  setLink("next", noindex ? "" : next);
}

// The browser can't restore the place itself, as the page is still empty when it tries.
history.scrollRestoration = "manual";
let scrolled;
function keepPlace() {
  clearTimeout(scrolled);
  history.replaceState({ ...history.state, y: scrollY }, "");
}
addEventListener("scroll", () => {
  clearTimeout(scrolled);
  scrolled = setTimeout(keepPlace, 150);
}, { passive: true });

async function restore() {
  clearTimeout(scrolled);
  const y = history.state?.y ?? 0;
  await render();
  scrollTo(0, y);
}

/** Goes to another address without loading the document again. */
async function go(url, { replace = false, top = true } = {}) {
  keepPlace();
  // "fromList" lets the link on a user's page go back to the list as it was.
  history[replace ? "replaceState" : "pushState"]({ fromList: location.pathname === "/" }, "", url);
  const leaving = top && !(document.activeElement?.id && main.contains(document.activeElement));
  await render();
  if (top) scrollTo(0, 0);
  // A new choice from further down the list starts at its top.
  else if (document.getElementById("board")?.getBoundingClientRect().top < 0) document.getElementById("board").scrollIntoView();
  if (leaving) main.focus({ preventScroll: true });
}

function openAdd(username = "") {
  input.value = username;
  error.textContent = "";
  dialog.showModal();
}

document.addEventListener("click", (event) => {
  if (event.target.closest("[data-close]")) return dialog.close();
  const link = event.target.closest("a[href]");
  if (!link || link.hasAttribute("data-more") || link.origin !== location.origin || link.hash || link.target || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  if (link.hasAttribute("data-back") && history.state?.fromList) return history.back();
  go(link.href, { top: !link.hasAttribute("data-stay") });
});
addEventListener("popstate", restore);

dialog.querySelector("form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = event.submitter ?? event.target.querySelector(".primary");
  if (button.disabled) return;
  button.disabled = true;
  button.textContent = "Adding…";
  error.textContent = "";
  try {
    const { login } = await api("/users", { username: input.value });
    dialog.close();
    await go(`/users/${login}`);
  } catch (err) {
    error.textContent = err.message;
    input.focus();
  } finally {
    button.disabled = false;
    button.textContent = "Add user";
  }
});

restore();
