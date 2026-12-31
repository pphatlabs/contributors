import { ask, badgeCard, h, icon } from "./dom.js";
import { changeTo, colorText, enterText, FORMATS, formatText, withCard, withoutCard } from "./editor.js";
import { badgesOf, cardCode, isCardRow, markdownView, PROFILE_CARDS, profileCardPath, README_LIMITS, README_TABS, README_TEMPLATES, README_TEXT, README_TITLE, readmeCode, SMALL_CARD, smallCardCode, statsOf } from "./shared.js";

/**
 * @import { UserDetail } from "../src/api"
 * @import { Edit } from "./editor.js"
 * @import { MarkdownNode } from "./shared.js"
 * @typedef {{ id: string, code: string, button: HTMLButtonElement }} Card One that can go into the README.
 * @typedef {{ line: number, join: boolean, top: number, bottom: number }} Place Where a card would go, and where that is on the screen.
 */

/** Which tab has the code. */
const EDIT = 1;

/** The README for someone's GitHub profile, in an editor like GitHub's: what it will look like, and its code, to edit and copy. Beside it are cards to drag into it. @param {UserDetail} user */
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

  // Cards from beside it. The line shows where the one that is dragged would go.
  const mark = h("i", { class: "drop", hidden: true });
  /** @type {Card | null} */
  let dragged = null;
  let front = 0;
  /** What the preview is made of, and the line that each part starts on. */
  let parts = /** @type {MarkdownNode[]} */ ([]);
  let starts = /** @type {number[]} */ ([]);

  /** @param {{ id: string, label: string }} about @param {string} [code] @returns {Card} */
  const cardOf = ({ id, label: name }, code = smallCardCode(user.login, { id, label: name })) => {
    /** @type {Card} */
    const card = { id, code, button: h("button", { type: "button", class: "add", "aria-label": `${name} in the README`, onclick: () => toggle(card) }, icon("plus"), icon("check")) };
    return card;
  };
  const badges = badgesOf(user).map((badge) => ({ badge, card: cardOf(badge) }));
  const stats = statsOf(user).map((stat) => ({ stat, card: cardOf(stat) }));
  const whole = PROFILE_CARDS.map((one) => ({ one, card: cardOf({ id: one.id, label: `${one.name} card` }, cardCode(user.login, one)) }));
  const big = whole.map(({ card }) => card);
  const cards = [...big, ...[...badges, ...stats].map(({ card }) => card)];
  const templates = README_TEMPLATES.map(({ id, name, note, sketch }) => {
    const code = readmeCode(user, id);
    const button = h("button", { type: "button", onclick: () => use(code, button) },
      h("i", { class: "sketch", "aria-hidden": "true" }, sketch.map((part) => h("i", { class: part }))),
      h("span", {}, h("b", {}, name), h("small", {}, note)),
      icon("check"));
    return { code, button };
  });
  /** @param {Card} card */
  const drags = (card) => ({ draggable: "true", ondragstart: (/** @type {DragEvent} */ event) => drag(event, card), ondragend: stop });
  // Only the first is open at first. The counts say what is in the README without opening them.
  const groups = [
    { name: "Profile cards", sign: icon("idcard"), cards: big, count: h("small"), list: h("ul", { class: "whole" }, whole.map(({ one, card }) => h("li", drags(card),
      /** @type {("dark" | "light")[]} */ (["dark", "light"]).map((theme) => h("img", { class: theme, src: profileCardPath(user.login, one, theme), alt: "", ...one.size, loading: "lazy", draggable: "false" })),
      h("b", {}, one.name), h("small", {}, one.note), card.button))) },
    { name: "Achievements", sign: icon("award"), cards: badges.map(({ card }) => card), count: h("small"), list: h("ul", { class: "earned" }, badges.map(({ badge, card }) => badgeCard(badge, drags(card), card.button))) },
    { name: "Stats", sign: icon("bars"), cards: stats.map(({ card }) => card), count: h("small"), list: h("ul", { class: "stats" }, stats.map(({ stat, card }) => h("li", { class: stat.wide && "wide", ...drags(card) }, h("b", {}, stat.name), h("small", {}, stat.note), card.button))) },
    // They replace the README instead of going into it.
    { name: "Templates", sign: icon("layout"), cards: [], count: h("small", {}, String(templates.length)), list: h("ul", { class: "templates" }, templates.map(({ button }) => h("li", {}, button))) },
  ];

  /** @param {DragEvent} event @param {Card} card */
  function drag(event, card) {
    dragged = card;
    // For other apps, too: it is Markdown anywhere.
    event.dataTransfer?.setData("text/plain", card.code);
  }
  function stop() {
    dragged = null;
    mark.hidden = true;
  }
  /** The line after the last one of a part. @param {number} i */
  function endOf(i) {
    const written = box.value.split("\n");
    let end = starts[i + 1] ?? written.length;
    while (end > starts[i] + 1 && !written[end - 1].trim()) end--;
    return end;
  }
  /** Between two parts, as a card within one would break it, or in a row of cards. @param {number} y @returns {Place} */
  function placeAt(y) {
    const spots = parts.map((_, i) => {
      if (front !== EDIT) return doc.children[i].getBoundingClientRect();
      return { top: lines.children[starts[i]].getBoundingClientRect().top, bottom: lines.children[endOf(i) - 1].getBoundingClientRect().bottom };
    });
    const over = spots.findIndex(({ top, bottom }, i) => y >= top && y <= bottom && dragged && !big.includes(dragged) && isCardRow(parts[i]));
    if (over >= 0) return { line: endOf(over), join: true, top: spots[over].top, bottom: spots[over].bottom };
    const last = spots.at(-1);
    if (!last) return { line: 0, join: false, top: y, bottom: y };
    const gaps = spots.map(({ top }, i) => ({ line: starts[i], y: i ? (spots[i - 1].bottom + top) / 2 : top - 6 }));
    gaps.push({ line: endOf(spots.length - 1), y: last.bottom + 6 });
    const near = gaps.reduce((a, b) => (Math.abs(b.y - y) < Math.abs(a.y - y) ? b : a));
    return { line: near.line, join: false, top: near.y, bottom: near.y };
  }
  /** @param {DragEvent} event */
  function ondragover(event) {
    if (!dragged) return;
    event.preventDefault();
    const { join, top, bottom } = placeAt(event.clientY);
    const frame = editor.getBoundingClientRect();
    mark.className = join ? "drop row" : "drop";
    mark.style.top = `${top - frame.top}px`;
    mark.style.height = join ? `${bottom - top}px` : "";
    mark.hidden = false;
  }
  /** @param {DragEvent} event */
  function ondragleave(event) {
    if (!editor.contains(/** @type {Node | null} */ (event.relatedTarget))) mark.hidden = true;
  }
  /** @param {DragEvent} event */
  function ondrop(event) {
    if (!dragged) return;
    event.preventDefault();
    const { line, join } = placeAt(event.clientY);
    change(withCard(box.value, dragged.code, line, join));
    stop();
  }
  /** Where a big card goes in the templates: after what someone says about themselves, before the next heading. */
  function underAbout() {
    const isHeading = (/** @type {MarkdownNode} */ part) => typeof part === "object" && /^h\d$/.test(String(part.props.class));
    const next = parts.findIndex((part, i) => i > 0 && isHeading(part) && !isHeading(parts[i - 1]));
    return next >= 0 ? starts[next] : parts.length ? endOf(parts.length - 1) : 0;
  }
  /** In or out, without dragging: by the keyboard, and on phones. A small one joins the last row of cards, or starts one under the big card. A big one takes the place of another. @param {Card} card */
  function toggle(card) {
    if (box.value.includes(card.code)) change(withoutCard(box.value, card.code));
    else if (big.includes(card)) {
      const other = big.find(({ code }) => box.value.includes(code));
      change(other ? box.value.replace(other.code, () => card.code) : withCard(box.value, card.code, underAbout()));
    }
    else {
      const row = parts.findLastIndex(isCardRow);
      const above = parts.findIndex((part) => typeof part === "object" && part.props.class === "preview");
      const after = row >= 0 ? row : above >= 0 ? above : parts.length - 1;
      change(withCard(box.value, card.code, after < 0 ? 0 : endOf(after), row >= 0));
    }
    card.button.focus({ preventScroll: true });
  }
  /** Starts over from a template. What someone wrote themselves is only lost if they say so. @param {string} code @param {HTMLButtonElement} button */
  async function use(code, button) {
    const own = box.value.trim() && !templates.some((one) => one.code === box.value);
    if (box.value === code || (own && !(await ask("Use this template?", "Your edits will be lost.", "Use template")))) return;
    change(code, true);
    button.focus({ preventScroll: true });
  }
  /** @param {string} next @param {boolean} [top] Puts the cursor at the start, not after what changed. */
  function change(next, top = false) {
    if (next === box.value) return;
    if (front === EDIT) return apply({ ...changeTo(box.value, next), ...(top && { start: 0, end: 0 }) });
    box.value = next;
    edited();
  }

  function show() {
    for (const { code, button } of cards) button.setAttribute("aria-pressed", String(box.value.includes(code)));
    for (const { code, button } of templates) button.setAttribute("aria-pressed", String(box.value === code));
    for (const { cards, count } of groups) {
      if (!cards.length) continue;
      const added = cards.filter(({ code }) => box.value.includes(code)).length;
      count.textContent = added ? `${added} of ${cards.length}` : String(cards.length);
    }
    reset.hidden = box.value === written;
    label.textContent = "Copy";
    lines.replaceChildren(...colorText(box.value).map((line) => h("div", {}, line.map(([kind, part]) => (kind ? h("span", { class: `md-${kind}` }, part) : part)))));
    starts = [];
    parts = markdownView(box.value, 0, starts);
    const drawn = draw(parts);
    doc.replaceChildren(...(drawn.length ? drawn : [h("p", { class: "missing" }, "Nothing to preview yet.")]));
  }
  /** Scrolls to the cursor. The browser does that before the lines have grown, so at the end it stops short. */
  function follow() {
    if (front !== EDIT) return;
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
  async function startOver() {
    if (!(await ask("Reset the README?", "Your edits will be lost.", "Reset"))) return;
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
    // Cards from before they were all as wide.
    box.value = localStorage.getItem(key)?.replaceAll(' width="240"></picture></a>', ` width="${SMALL_CARD.width}"></picture></a>`) ?? written;
  } catch {
    // Storage is off.
  }
  show();
  const { list, panels, open } = tabs(README_TITLE, [
    ["preview", README_TABS.preview, h("div", {}, doc, h("p", { class: "note limits" }, README_LIMITS))],
    ["edit", README_TABS.edit, text],
  ], (at) => {
    front = at;
    format.hidden = at !== EDIT;
  });
  // A card that is in the preview can be moved.
  doc.addEventListener("dragstart", (event) => {
    const id = /** @type {Element} */ (event.target).closest?.("[data-card]")?.getAttribute("data-card");
    const card = cards.find((one) => one.id === id && box.value.includes(one.code));
    if (card) drag(event, card);
  });
  doc.addEventListener("dragend", stop);
  const editor = h("div", { class: "editor", ondragover, ondragleave, ondrop },
    h("div", { class: "head" }, list, format, h("div", { class: "tools" }, reset, h("button", { type: "button", class: "btn primary", onclick: copy }, icon("copy"), label))),
    panels,
    mark);
  return h("div", { class: "beside" },
    h("section", { class: "readme" },
      h("h1", {}, README_TITLE),
      h("p", { class: "note" }, README_TEXT),
      editor),
    h("aside", { "aria-label": "Cards for your README" },
      groups.filter(({ list }) => list.childElementCount > 0).map(({ name, sign, count, list }, i) => h("details", { open: i === 0 }, h("summary", {}, sign, h("h2", {}, name), count), list))));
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
