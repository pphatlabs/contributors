import { h } from "./dom.js";
import { FAQ, FAQ_PAGE, REPO_URL } from "./shared.js";

/** @import { Page } from "./dom.js" */

/** The questions and answers. @returns {Page} */
export function faq() {
  const { title, description, path, subtitle } = FAQ_PAGE;
  return {
    title,
    description,
    path,
    nodes: [
      h("div", { class: "faq" },
        h("h1", {}, "Frequently asked ", h("em", {}, "questions")),
        h("p", { class: "subtitle" }, subtitle),
        FAQ.map(({ question, answer, link }) =>
          h("details", { class: "card" },
            h("summary", {}, h("h2", {}, question)),
            h("p", {}, answer),
            link && h("p", {}, h("a", { href: link.href }, link.text)))),
        h("p", { class: "ask" }, "Something else? ", h("a", { href: `${REPO_URL}/issues`, rel: "noopener" }, "Ask on GitHub"))),
    ],
  };
}
