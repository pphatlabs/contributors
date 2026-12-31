import { h, icon } from "./dom.js";
import { colorText, enterText, FORMATS, formatText } from "./editor.js";
import { markdownView, README_LIMITS, README_TABS, README_TEXT, README_TITLE, readmeCode } from "./shared.js";

/**
 * @import { UserDetail } from "../src/api"
 * @import { Edit } from "./editor.js"
 * @import { MarkdownNode } from "./shared.js"
 */

/** Which tab has the code. */
const EDIT = 1;

/** The README for someone's GitHub profile, in an editor like GitHub's: what it will look like, and its code, to edit and copy. @param {UserDetail} user */
export function readme(user) {
  const written = readmeCode(user);
  // Edits stay in this browser, so that a reload or a link in the preview doesn't lose them.
  const key = `readme:${user.login}`;
  // The text in the box is see-through. The same text lies under it, line by line, with the numbers and colors.
  const box = h("textarea", { "aria-label": "Code for your README, in Markdown", rows: 1, spellcheck: "false", autocomplete: "off", autocapitalize: "off", oninput: edited, onkeydown });
  const lines = h("div", { class: "lines", "aria-hidden": "true" });
  const text = h("div", { class: "text" }, lines, box);
  const label = h("span", { role: "status" }, "Copy");
  const reset = h("button", { type: "button", class: "btn", onclick: startOver }, "Reset");
  const doc = h("div", { class: "doc" });
  const command = /Mac|iPhone|iPad/.test(navigator.userAgent) ? "⌘" : "Ctrl+";
  const format = h("div", { class: "format", role: "group", "aria-label": "Formatting" }, FORMATS.map((group) =>
    h("span", {}, group.map(({ id, name, icon: picture, key }) =>
      h("button", { type: "button", "aria-label": name, title: key ? `${name} (${command}${key.toUpperCase()})` : name, onclick: () => apply(formatText(id, box.value, box.selectionStart, box.selectionEnd)) }, icon(picture))))));

  function show() {
    reset.hidden = box.value === written;
    label.textContent = "Copy";
    lines.replaceChildren(...colorText(box.value).map((line) => h("div", {}, line.map(([kind, part]) => (kind ? h("span", { class: `md-${kind}` }, part) : part)))));
    const drawn = draw(markdownView(box.value));
    doc.replaceChildren(...(drawn.length ? drawn : [h("p", { class: "missing" }, "Nothing to preview yet.")]));
  }
  /** Scrolls to the cursor. The browser does that before the lines have grown, so at the end it stops short. */
  function follow() {
    const before = box.value.slice(0, box.selectionEnd).split("\n");
    const line = lines.children[before.length - 1];
    let left = before[before.length - 1].length;
    let spot = line.getBoundingClientRect();
    const walker = document.createTreeWalker(line, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node && left > 0; node = walker.nextNode()) {
      const { length } = /** @type {Text} */ (node);
      if (left <= length) {
        const range = document.createRange();
        range.setStart(node, left - 1);
        range.setEnd(node, left);
        spot = range.getBoundingClientRect();
      }
      left -= length;
    }
    const view = text.getBoundingClientRect();
    if (spot.bottom + 10 > view.bottom) text.scrollTop += spot.bottom + 10 - view.bottom;
    else if (spot.top - 10 < view.top) text.scrollTop -= view.top - spot.top + 10;
  }
  function edited() {
    show();
    follow();
    try {
      if (box.value === written) localStorage.removeItem(key);
      else localStorage.setItem(key, box.value);
    } catch {
      // Storage can be off or full. The edits then last until the page closes.
    }
  }
  /** @param {Edit} edit */
  function apply({ from, to, insert, start, end }) {
    box.focus({ preventScroll: true });
    box.setSelectionRange(from, to);
    // Out of date, but the only way that Ctrl+Z can undo.
    if (!document.execCommand(insert ? "insertText" : "delete", false, insert)) {
      box.setRangeText(insert, from, to);
      edited();
    }
    box.setSelectionRange(start, end);
    follow();
  }
  /** @param {KeyboardEvent} event */
  function onkeydown(event) {
    if (event.isComposing || event.altKey || event.shiftKey) return;
    const { value, selectionStart, selectionEnd } = box;
    const pressed = event.ctrlKey || event.metaKey;
    const button = pressed && FORMATS.flat().find((one) => one.key === event.key.toLowerCase());
    const edit = button ? formatText(button.id, value, selectionStart, selectionEnd) : event.key === "Enter" && !pressed ? enterText(value, selectionStart, selectionEnd) : null;
    if (!edit) return;
    event.preventDefault();
    apply(edit);
  }
  function startOver() {
    if (!confirm("Reset the README? Your edits will be lost.")) return;
    box.value = written;
    box.setSelectionRange(0, 0);
    edited();
    box.focus({ preventScroll: true });
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(box.value);
      label.textContent = "Copied";
    } catch {
      // Not allowed: select it, so that the keys work. It can't be while the preview is in front.
      open(EDIT);
      box.focus({ preventScroll: true });
      box.select();
      label.textContent = "Press Ctrl+C";
    }
  }

  box.value = written;
  try {
    box.value = localStorage.getItem(key) ?? written;
  } catch {
    // Storage is off.
  }
  show();
  const { list, panels, open } = tabs(README_TITLE, [
    ["preview", README_TABS.preview, h("div", {}, doc, h("p", { class: "note limits" }, README_LIMITS))],
    ["edit", README_TABS.edit, text],
  ], (at) => (format.hidden = at !== EDIT));
  return h("section", { class: "readme" },
    h("h1", {}, README_TITLE),
    h("p", { class: "note" }, README_TEXT),
    h("div", { class: "editor" },
      h("div", { class: "head" }, list, format, h("div", { class: "tools" }, reset, h("button", { type: "button", class: "btn primary", onclick: copy }, icon("copy"), label))),
      panels));
}

/**
 * Tabs, with the first one open. The arrow keys, Home and End move between them, and Tab goes on to what is open.
 * @param {string} label
 * @param {[id: string, name: string, content: HTMLElement][]} items
 * @param {(at: number) => void} opened
 */
function tabs(label, items, opened) {
  const panels = items.map(([id, , content]) => h("div", { id: `panel-${id}`, role: "tabpanel", "aria-labelledby": `tab-${id}` }, content));
  const buttons = items.map(([id, name], i) => h("button", { type: "button", id: `tab-${id}`, role: "tab", "aria-controls": `panel-${id}`, onclick: () => open(i) }, name));
  /** @param {number} at */
  function open(at) {
    buttons.forEach((button, i) => {
      button.setAttribute("aria-selected", String(i === at));
      button.tabIndex = i === at ? 0 : -1;
      panels[i].hidden = i !== at;
    });
    opened(at);
  }
  /** @param {KeyboardEvent} event */
  function onkeydown(event) {
    if (event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
    const at = buttons.findIndex((button) => button.tabIndex === 0);
    const last = buttons.length - 1;
    const to = { ArrowLeft: at ? at - 1 : last, ArrowRight: at < last ? at + 1 : 0, Home: 0, End: last }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    open(to);
    buttons[to].focus();
  }
  open(0);
  return { list: h("div", { class: "switch", role: "tablist", "aria-label": label, onkeydown }, buttons), panels, open };
}

/** What markdownView gives, as elements. @param {MarkdownNode[]} nodes @returns {(Node | string)[]} */
function draw(nodes) {
  return nodes.map((node) => (typeof node === "string" ? node : h(/** @type {keyof HTMLElementTagNameMap} */ (node.tag), node.props, draw(node.children))));
}
