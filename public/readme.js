import { ask, avatar, badgeCard, h, icon } from "./dom.js";
import { changeTo, colorText, enterText, FORMATS, formatText, withCard, withoutCard } from "./editor.js";
import { badgesOf, cardCode, isCardRow, languageCards, LANGUAGES, markdownView, plural, PROFILE_CARDS, profileCardPath, README_LIMITS, README_NOTE, README_TABS, README_TEMPLATES, README_TEXT, README_THEMES, README_TITLE, readmeCode, SMALL_CARD, smallCardCode, statsOf, userPath } from "./shared.js";

/**
 * @import { UserDetail } from "../src/api"
 * @import { Edit } from "./editor.js"
 * @import { MarkdownNode } from "./shared.js"
 * @typedef {{ id: string, code: string, button: HTMLButtonElement }} Card One that can go into the README.
 * @typedef {{ line: number, join: boolean, top: number, bottom: number }} Place Where a card would go, and where that is on the screen.
 */

/** The code or the preview. @typedef {"edit" | "preview"} View */
const VIEWS = /** @type {View[]} */ (["edit", "preview"]);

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
  // The one in the footer isn't there on a wide window. The cards follow it, too.
  const theme = h("button", { type: "button", class: "btn theme", "data-theme-toggle": "", "aria-label": "Switch between light and dark", title: "Light or dark" }, h("span", { class: "sun" }, icon("sun")), h("span", { class: "moon" }, icon("moon")));
  const saved = h("span", { class: "saved", role: "status" });
  const size = h("span");
  const command = /Mac|iPhone|iPad/.test(navigator.userAgent) ? "⌘" : "Ctrl+";
  const format = h("div", { class: "format", role: "group", "aria-label": "Formatting" }, FORMATS.map((group) =>
    h("span", {}, group.map(({ id, name, icon: picture, key }) =>
      h("button", { type: "button", "aria-label": name, title: key ? `${name} (${command}${key.toUpperCase()})` : name, onclick: () => apply(formatText(id, box.value, box.selectionStart, box.selectionEnd)) }, icon(picture))))));

  // Cards from beside it. The line shows where the one that is dragged would go.
  const mark = h("i", { class: "drop", hidden: true });
  /** @type {Card | null} */
  let dragged = null;
  let view = /** @type {View} */ ("preview");
  /** What the preview is made of, and the line that each part starts on. */
  let parts = /** @type {MarkdownNode[]} */ ([]);
  let starts = /** @type {number[]} */ ([]);
  /** What each part was drawn as, to keep those that didn't change: new pictures would flicker with every letter. @type {[key: string, node: Node | string][]} */
  let drawn = [];

  /** @param {{ id: string, label: string }} about @param {string} [code] @returns {Card} */
  const cardOf = ({ id, label: name }, code = smallCardCode(user.login, { id, label: name })) => {
    /** @type {Card} */
    const card = { id, code, button: h("button", { type: "button", class: "add", "aria-label": `${name} in the README`, onclick: () => toggle(card) }, icon("plus"), icon("check")) };
    return card;
  };
  const badges = badgesOf(user).map((badge) => ({ badge, card: cardOf(badge) }));
  // The languages have a tab of their own.
  const stats = statsOf(user).filter(({ id }) => id !== LANGUAGES).map((stat) => ({ stat, card: cardOf(stat) }));
  const languages = languageCards(user).map((one) => ({ one, card: cardOf({ id: one.id, label: one.name }, one.code) }));
  const whole = PROFILE_CARDS.map((one) => ({ one: { ...one, src: (/** @type {"dark" | "light"} */ theme) => profileCardPath(user.login, one, theme) }, card: cardOf({ id: one.id, label: `${one.name} card` }, cardCode(user.login, one)) }));
  const big = whole.map(({ card }) => card);
  const cards = [...big, ...[...languages, ...badges, ...stats].map(({ card }) => card)];
  /** @param {{ id: string, name: string, note: string }} about @param {HTMLElement} sketch */
  const templateOf = ({ id, name, note }, sketch) => {
    const code = readmeCode(user, id);
    const button = h("button", { type: "button", title: note, onclick: () => use(code, button) }, sketch, h("span", {}, h("b", {}, name), h("small", {}, note)), icon("check"));
    return { code, button };
  };
  const layouts = README_TEMPLATES.map((one) => templateOf(one, h("i", { class: "sketch", "aria-hidden": "true" }, one.sketch.map((part) => h("i", { class: part })))));
  // Around the card itself, as nothing else shows a style as well.
  const themes = README_THEMES.map(({ card }) => templateOf(card, h("i", { class: "sketch page", "aria-hidden": "true" },
    h("i", { class: "title" }),
    /** @type {("dark" | "light")[]} */ (["dark", "light"]).map((theme) => picture({ class: theme, src: profileCardPath(user.login, card, theme), alt: "", ...card.size, loading: "lazy", draggable: "false" })),
    h("i"), h("i", { class: "short" }))));
  const templates = [...layouts, ...themes];
  /** @param {Card} card */
  const drags = (card) => ({ draggable: "true", ondragstart: (/** @type {DragEvent} */ event) => drag(event, card), ondragend: stop });
  /** What a tab of cards with their pictures has. @param {{ one: { name: string, note: string, size: { width: number, height: number }, src: (theme: "dark" | "light") => string }, card: Card }[]} list */
  const pictured = (list) => ({
    words: list.map(({ one }) => `${one.name} ${one.note}`),
    cards: list.map(({ card }) => card),
    count: h("small"),
    list: h("ul", { class: "whole" }, list.map(({ one, card }) => h("li", drags(card),
      /** @type {("dark" | "light")[]} */ (["dark", "light"]).map((theme) => picture({ class: theme, src: one.src(theme), alt: "", ...one.size, loading: "lazy", draggable: "false" })),
      h("b", {}, one.name), h("small", {}, one.note), card.button))),
  });
  // The words are what the search looks through, in the order of the list. Only the first shows at first. The counts say what is in the README without opening them.
  const groups = [
    { name: "Profile cards", ...pictured(whole) },
    { name: "Languages", ...pictured(languages) },
    { name: "Achievements", words: badges.map(({ badge }) => `${badge.name} ${badge.label} ${badge.note}`), cards: badges.map(({ card }) => card), count: h("small"), list: h("ul", { class: "earned" }, badges.map(({ badge, card }) => badgeCard(badge, drags(card), card.button))) },
    { name: "Stats", words: stats.map(({ stat }) => `${stat.name} ${stat.label} ${stat.note}`), cards: stats.map(({ card }) => card), count: h("small"), list: h("ul", { class: "stats" }, stats.map(({ stat, card }) => h("li", drags(card), h("span", {}, stat.label, stat.wide && h("small", {}, stat.note)), !stat.wide && h("b", {}, stat.name), card.button))) },
  ];

  const shown = groups.filter(({ list }) => list.childElementCount > 0).map((group) => ({ ...group, none: h("p", { class: "none", hidden: true }) }));
  const library = tabs("Cards for your README", shown.map(({ name, count, list, none }) => [name.toLowerCase().replace(" ", "-"), h("span", { class: "tab" }, h("b", {}, name.replace("Profile cards", "Cards")), count), h("div", { class: "shelf" }, list, none)]));
  // With this id, "/" and Escape work as in the search of the leaderboard, see public/app.js.
  const search = h("input", { id: "search", type: "search", maxlength: 100, placeholder: "Search cards", "aria-label": "Search cards, achievements and stats", "aria-keyshortcuts": "/", autocomplete: "off", spellcheck: "false", oninput: find });
  const results = h("p", { class: "sr", role: "status" });
  /** The tab that was open when the search began. @type {number | null} */
  let home = null;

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
  /** Between two parts, as a card within one would break it, or in a row of cards. @param {DragEvent} event @returns {Place} */
  function placeAt(event) {
    const y = event.clientY;
    const spots = parts.map((_, i) => {
      if (view === "preview") return doc.children[i].getBoundingClientRect();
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
    const { join, top, bottom } = placeAt(event);
    const frame = editor.getBoundingClientRect();
    const pane = (view === "edit" ? text : right).getBoundingClientRect();
    mark.className = join ? "drop row" : "drop";
    // A place that is scrolled out of view is marked at the edge.
    mark.style.top = `${(join ? top : Math.min(Math.max(top, pane.top + 3), pane.bottom - 3)) - frame.top}px`;
    mark.style.left = `${pane.left - frame.left + 12}px`;
    mark.style.width = `${pane.width - 24}px`;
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
    const { line, join } = placeAt(event);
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
    if (view !== "preview") return apply({ ...changeTo(box.value, next), ...(top && { start: 0, end: 0 }) });
    box.value = next;
    edited();
  }

  function show() {
    for (const { code, button } of cards) button.setAttribute("aria-pressed", String(box.value.includes(code)));
    for (const { code, button } of templates) button.setAttribute("aria-pressed", String(box.value === code));
    tally();
    reset.hidden = box.value === written;
    label.textContent = "Copy";
    lines.replaceChildren(...colorText(box.value).map((line) => h("div", {}, line.map(([kind, part]) => (kind ? h("span", { class: `md-${kind}` }, part) : part)))));
    starts = [];
    parts = markdownView(box.value, 0, starts);
    const before = drawn;
    drawn = parts.map((part) => {
      const key = JSON.stringify(part);
      const same = before.findIndex((one) => one[0] === key);
      return same < 0 ? [key, draw([part])[0]] : before.splice(same, 1)[0];
    });
    doc.replaceChildren(...(drawn.length ? drawn.map(([, node]) => node) : [h("p", { class: "missing" }, "Nothing to preview yet.")]));
    const words = box.value.match(/\S+/g)?.length ?? 0;
    size.textContent = `${plural(box.value.split("\n").length, "line")} · ${plural(words, "word")}`;
  }
  /** How many each tab has: those that were found, or else those in the README. */
  function tally() {
    for (const { cards, count, list } of groups) {
      const all = [...list.children];
      const added = cards.filter(({ code }) => box.value.includes(code)).length;
      const searching = search.value.trim() !== "";
      const found = all.filter((one) => !(/** @type {HTMLElement} */ (one).hidden)).length;
      const [short, long] = searching ? [found, `${found} found`] : [added || "", `${added} of ${all.length} in the README`];
      count.replaceChildren(h("span", { "aria-hidden": "true" }, String(short)), h("span", { class: "sr" }, ` ${long}`));
      count.className = searching ? (found ? "some" : "zero") : added ? "some" : "";
    }
  }
  /** Shows what has all the words, in every tab, and goes to one that has any. */
  function find() {
    const wanted = plain(search.value).split(/\s+/).filter(Boolean);
    const found = shown.map(({ list, words }) => {
      const hits = words.map((text) => wanted.every((word) => plain(text).includes(word)));
      hits.forEach((hit, i) => (/** @type {HTMLElement} */ (list.children[i]).hidden = !hit));
      return hits.filter(Boolean).length;
    });
    shown.forEach(({ none }, i) => {
      none.hidden = found[i] > 0;
      none.textContent = `Nothing here matches “${search.value.trim()}”.`;
    });
    tally();
    const sum = found.reduce((a, b) => a + b, 0);
    results.textContent = wanted.length ? `${sum || "None"} found` : "";
    if (wanted.length) home ??= library.at();
    if (sum && !found[library.at()]) library.open(found.findIndex(Boolean));
    // Without a search, it is back where it started.
    if (!wanted.length && home !== null) {
      library.open(home);
      home = null;
    }
    for (const panel of library.panels) /** @type {HTMLElement} */ (panel.firstElementChild).scrollTop = 0;
  }
  /** @param {View} next */
  function look(next) {
    view = next;
    for (const [i, button] of views.entries()) button.setAttribute("aria-pressed", String(VIEWS[i] === next));
    text.hidden = next === "preview";
    format.hidden = next === "preview";
    right.hidden = next === "edit";
  }
  /** Scrolls to the cursor. The browser does that before the lines have grown, so at the end it stops short. */
  function follow() {
    if (view === "preview") return;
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
    const pane = text.getBoundingClientRect();
    if (spot.bottom + 10 > pane.bottom) text.scrollTop += spot.bottom + 10 - pane.bottom;
    else if (spot.top - 10 < pane.top) text.scrollTop -= pane.top - spot.top + 10;
  }
  function edited() {
    show();
    follow();
    try {
      if (box.value === written) localStorage.removeItem(key);
      else localStorage.setItem(key, box.value);
      keep(true);
    } catch {
      // Storage can be off or full. The edits then last until the page closes.
      keep(false);
    }
  }
  /** Says where the edits are. @param {boolean} stored */
  function keep(stored) {
    saved.textContent = box.value === written ? "No edits yet" : stored ? "Saved in this browser" : "Not saved: this browser’s storage is off or full";
    saved.classList.toggle("bad", !stored && box.value !== written);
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
      if (view === "preview") look("edit");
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
  keep(true);
  const right = h("div", { class: "sheet", tabindex: "0", role: "region", "aria-label": README_TABS.preview }, doc);
  const views = VIEWS.map((one) => h("button", { type: "button", onclick: () => look(one) }, README_TABS[one]));
  // A card that is in the preview can be moved.
  doc.addEventListener("dragstart", (event) => {
    const id = /** @type {Element} */ (event.target).closest?.("[data-card]")?.getAttribute("data-card");
    const card = cards.find((one) => one.id === id && box.value.includes(one.code));
    if (card) drag(event, card);
  });
  doc.addEventListener("dragend", stop);
  const editor = h("div", { class: "editor", ondragover, ondragleave, ondrop },
    h("div", { class: "head" },
      h("div", { class: "switch", role: "group", "aria-label": "View" }, views),
      format),
    h("div", { class: "panes" }, text, right),
    h("div", { class: "foot" }, saved, size, h("span", { class: "limits" }, README_LIMITS)),
    mark);
  look(view);
  // The way here ends in the title. What is done with the whole README is at the other end.
  const bar = h("header", { class: "studio-bar" },
    h("nav", { class: "back", "aria-label": "Breadcrumb" },
      h("a", { href: "/" }, icon("left"), h("span", {}, "Leaderboard")),
      h("span", { class: "sep", "aria-hidden": "true" }, "/"),
      h("a", { href: userPath(user.login) }, avatar(user.avatar_url, 24), h("span", {}, user.login)),
      h("span", { class: "sep", "aria-hidden": "true" }, "/")),
    h("h1", {}, README_TITLE),
    h("p", {}, README_TEXT, " ", h("span", {}, README_NOTE)),
    h("div", { class: "tools" }, theme, reset, h("button", { type: "button", class: "btn primary", onclick: copy }, icon("copy"), label)));
  return [bar, h("div", { class: "beside studio" },
    h("section", { class: "readme" }, editor),
    // They replace the README instead of going into it, so they aren't with the cards.
    h("section", { class: "starters", "aria-labelledby": "starters" }, h("h2", { id: "starters" }, "Templates"), h("ul", { class: "templates" }, layouts.map(({ button }) => h("li", {}, button))),
      h("h3", {}, "Themes"), h("ul", { class: "templates themes" }, themes.map(({ button }) => h("li", {}, button)))),
    h("aside", { class: "library", "aria-label": "Cards for your README" }, library.list, h("div", { class: "find" }, icon("search"), search, h("kbd", { class: "hint", "aria-hidden": "true" }, "/")), results, library.panels))];
}

/** Without capitals and accents, for the search. @param {string} text */
const plain = (text) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/**
 * Tabs, with the first one open. The arrow keys, Home and End move between them, and Tab goes on to what is open.
 * @param {string} label
 * @param {[id: string, name: HTMLElement, content: HTMLElement][]} items
 */
function tabs(label, items) {
  const panels = items.map(([id, , content]) => h("div", { id: `panel-${id}`, role: "tabpanel", "aria-labelledby": `tab-${id}` }, content));
  const buttons = items.map(([id, name], i) => h("button", { type: "button", id: `tab-${id}`, role: "tab", "aria-controls": `panel-${id}`, onclick: () => open(i) }, name));
  /** @param {number} at */
  function open(at) {
    buttons.forEach((button, i) => {
      button.setAttribute("aria-selected", String(i === at));
      button.tabIndex = i === at ? 0 : -1;
      panels[i].hidden = i !== at;
    });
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
  return { list: h("div", { class: "tabs", role: "tablist", "aria-label": label, onkeydown }, buttons), panels, open, at: () => buttons.findIndex((button) => button.tabIndex === 0) };
}

/** What markdownView gives, as elements. @param {MarkdownNode[]} nodes @returns {(Node | string)[]} */
function draw(nodes) {
  return nodes.map((node) => (typeof node === "string" ? node : node.tag === "img" ? picture(node.props) : h(/** @type {keyof HTMLElementTagNameMap} */ (node.tag), node.props, draw(node.children))));
}

/** A card's picture, with a skeleton in its place until it has loaded or failed. @param {import("./dom.js").Props} props */
function picture(props) {
  const done = () => img.classList.remove("skeleton");
  const img = h("img", { ...props, onload: done, onerror: done });
  img.classList.add("skeleton");
  return img;
}
