import { api, h } from "./dom.js";
import { day, MAIL_STEPS, mailView, PRIVACY, PRIVACY_PAGE, REPO_URL, SUBSCRIBE_PAGE } from "./shared.js";

/** @import { Page } from "./dom.js" */

/** Puts the globe behind the page. Only a background, so the page doesn't wait for it, and works without. */
export function globe() {
  const earth = document.querySelector(".earth");
  Promise.all([import("./globe.js"), api("/users")]).then(([{ showGlobe }, list]) => earth?.isConnected && showGlobe(earth, list.countries, "", false), () => {});
}

/** Subscribing, confirming and unsubscribing. @param {string} pathname @param {URLSearchParams} params @returns {Page} */
export function mail(pathname, params) {
  const { title, description, path, heading, em, text, error, form, step, again } = mailView(pathname, params);
  return {
    title,
    description,
    path,
    ready: globe,
    nodes: [
      h("section", { class: "hero mail" },
        h("div", { class: "earth", "aria-hidden": "true" }),
        h("img", { class: "letter", src: "/icons/letter.svg", alt: "", width: 220, height: 168 }),
        h("h1", {}, `${heading} `, h("em", {}, em)),
        h("p", { class: "subtitle" }, text),
        form
          ? h("form", { method: "post", action: form.action },
              form.email && h("input", { type: "email", name: "email", required: true, maxlength: 254, placeholder: "you@example.com", autocomplete: "email", "aria-label": "Email address" }),
              h("button", { class: "btn primary" }, form.button))
          : h("a", { class: "btn primary", href: "/" }, "Go to the leaderboard"),
        error && h("p", { class: "error", role: "alert" }, error),
        form?.email && h("p", { class: "note" }, "Unsubscribe with one click. See the ", h("a", { href: PRIVACY_PAGE.path }, "privacy policy"), "."),
        again && h("p", { class: "note" }, "Wrong address? ", h("a", { href: SUBSCRIBE_PAGE.path }, "Enter another one"), "."),
        step !== undefined && h("ol", { class: "steps" }, MAIL_STEPS.map((name, i) => h("li", { class: i < step && "done", "aria-current": i === step && "step" }, name)))),
    ],
  };
}

/** @returns {Page} */
export function privacy() {
  const { title, description, path, subtitle, updated } = PRIVACY_PAGE;
  return {
    title,
    description,
    path,
    nodes: [
      h("div", { class: "faq policy" },
        h("h1", {}, "Privacy ", h("em", {}, "policy")),
        h("p", { class: "subtitle" }, subtitle),
        PRIVACY.map(({ heading, text }) => h("section", { class: "card" }, h("h2", {}, heading), text.map((line) => h("p", {}, line)))),
        h("p", { class: "ask" }, `Last changed on ${day(updated)}. A question? `, h("a", { href: `${REPO_URL}/issues`, rel: "noopener" }, "Ask on GitHub"), ", where everyone can read it.")),
    ],
  };
}
