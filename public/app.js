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
    else page = { title: "Page not found", nodes: [h("div", { class: "empty" }, h("h1", {}, "Page not found"), h("a", { class: "btn", href: "/" }, "Go to the leaderboard"))] };
  } catch (err) {
    page = { title: "Something went wrong", nodes: [h("div", { class: "empty" }, h("p", {}, err.message), h("button", { type: "button", class: "btn", onclick: render }, "Try again"))] };
  }
  // A newer visit started while this one was loading.
  if (mine !== visit) return;
  const focused = main.contains(document.activeElement) ? document.activeElement.id : "";
  const caret = focused ? document.activeElement.selectionStart : null;
  const typed = focused === "search" ? document.activeElement.value : null;
  document.title = page.title;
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

/** Goes to another address without loading the document again. */
async function go(url, { replace = false, top = true, to } = {}) {
  history[replace ? "replaceState" : "pushState"](null, "", url);
  const leaving = top && !(document.activeElement?.id && main.contains(document.activeElement));
  await render();
  if (to) document.getElementById(to)?.scrollIntoView();
  else if (top) scrollTo(0, 0);
  if (leaving) main.focus({ preventScroll: true });
}

function openAdd(username = "") {
  input.value = username;
  error.textContent = "";
  dialog.showModal();
}

document.addEventListener("click", (event) => {
  if (event.target.closest("[data-add]")) return openAdd();
  if (event.target.closest("[data-close]")) return dialog.close();
  const link = event.target.closest("a[href]");
  if (!link || link.origin !== location.origin || link.hash || link.target || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  go(link.href, { top: !link.hasAttribute("data-stay"), to: link.dataset.to });
});
addEventListener("popstate", render);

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

render();
