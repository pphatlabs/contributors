import { flag, h, icon } from "./dom.js";
import { CLAIM_TEXT, day, dayAfter, findCountries, monthDays, number } from "./shared.js";

/** @import { Child, IconName } from "./dom.js" */

/** Fields that the browser has no good one for. Each sends its value with the form, and says when it changed. */

/**
 * A button that says what is chosen, and opens a panel to choose from.
 * @param {string} name What the form calls it.
 * @param {string} label The id of what says what it is for.
 * @param {{ text: string, sign: IconName, popup: "listbox" | "dialog", look?: string, panel: Child[], opened: () => HTMLElement }} about `opened` draws the panel, and gives back what gets the focus.
 */
function picker(name, label, { text, sign, popup, look = "", panel: content, opened }) {
  const value = /** @type {HTMLInputElement} */ (h("input", { type: "hidden", name, value: "" }));
  const chosen = h("span", { id: `${name}-chosen` }, text);
  const button = h("button", { type: "button", "aria-haspopup": popup, "aria-expanded": "false", "aria-labelledby": `${label} ${name}-chosen`, onclick: () => (panel.hidden ? open() : close()) }, chosen, icon(sign));
  const panel = h("div", { class: `options ${look}`, hidden: true }, ...content);
  function open() {
    panel.hidden = false;
    button.setAttribute("aria-expanded", "true");
    opened().focus({ preventScroll: true });
    panel.scrollIntoView({ block: "nearest" });
  }
  function close(focus = true) {
    panel.hidden = true;
    button.setAttribute("aria-expanded", "false");
    if (focus) button.focus({ preventScroll: true });
  }
  const box = h("div", {
    class: "picker",
    // The focus went elsewhere, with Tab or a click.
    onfocusout: (/** @type {FocusEvent} */ event) => { if (!panel.hidden && !box.contains(/** @type {Node | null} */ (event.relatedTarget))) close(false); },
    // A click in the panel leaves the focus where the keys work.
    onmousedown: (/** @type {MouseEvent} */ event) => { if (!(event.target instanceof HTMLInputElement) && panel.contains(/** @type {Node} */ (event.target))) event.preventDefault(); },
    onkeydown: (/** @type {KeyboardEvent} */ event) => {
      if (event.key !== "Escape" || panel.hidden || event.isComposing) return;
      event.preventDefault();
      close();
    },
  }, value, button, panel);
  return {
    box,
    value,
    /** @param {string} to @param {Child[]} says */
    choose(to, ...says) {
      value.value = to;
      chosen.replaceChildren(...h("span", {}, ...says).childNodes);
      value.dispatchEvent(new Event("change", { bubbles: true }));
      close();
    },
  };
}

/** A country, with a field to search for it. Its code is empty for any. @param {string} label */
export function countryPicker(label) {
  const { anyCountry, findCountry, noCountry } = CLAIM_TEXT.terms;
  const list = h("ul", { id: "country-list", role: "listbox", tabindex: -1, "aria-labelledby": label });
  const none = h("p", { role: "status" });
  const search = /** @type {HTMLInputElement} */ (h("input", {
    type: "text", role: "combobox", "aria-expanded": "true", "aria-controls": "country-list", "aria-autocomplete": "list", "aria-label": findCountry, placeholder: findCountry, autocomplete: "off", spellcheck: "false", maxlength: 60,
    oninput: () => draw(),
    onkeydown: (/** @type {KeyboardEvent} */ event) => {
      if (event.isComposing) return;
      const to = { ArrowDown: at + 1, ArrowUp: at - 1, PageDown: at + 7, PageUp: at - 7 }[event.key];
      if (to !== undefined) move(Math.max(0, Math.min(list.children.length - 1, to)));
      else if (event.key === "Enter") /** @type {HTMLElement | undefined} */ (list.children[at])?.click();
      else return;
      // Enter would send the form.
      event.preventDefault();
    },
  }));
  const { box, value, choose } = picker("country", label, {
    text: anyCountry, sign: "chevron", popup: "listbox",
    panel: [h("div", { class: "find-option" }, icon("search"), search), list, none],
    opened() {
      search.value = "";
      draw();
      return search;
    },
  });
  /** Which one Enter takes. */
  let at = 0;

  /** @param {number} to */
  function move(to) {
    list.children[at]?.classList.remove("at");
    at = to;
    const option = list.children[at];
    option?.classList.add("at");
    option?.scrollIntoView({ block: "nearest" });
    if (option) search.setAttribute("aria-activedescendant", option.id);
    else search.removeAttribute("aria-activedescendant");
  }
  function draw() {
    const found = findCountries(search.value);
    const all = search.value.trim() ? found : [{ code: "", name: anyCountry }, ...found];
    list.replaceChildren(...all.map(({ code, name }) => h("li", {
      id: `country-option-${code || "any"}`, role: "option", "aria-selected": String(code === value.value),
      onclick: () => (code ? choose(code, flag(code), ` ${name}`) : choose("", name)),
    }, code ? flag(code) : icon("globe"), h("span", {}, name), code === value.value && icon("check"))));
    none.textContent = all.length ? "" : noCountry;
    move(search.value.trim() ? 0 : Math.max(0, all.findIndex(({ code }) => code === value.value)));
  }
  return box;
}

/** A day from today on, in UTC, such as 2027-01-31, or none: forever. @param {string} label */
export function datePicker(label) {
  const { forever, lasts } = CLAIM_TEXT.terms;
  const today = () => new Date().toISOString().slice(0, 10);
  const shortcuts = h("div", { class: "shortcuts" });
  const title = h("b", { id: "until-month", "aria-live": "polite" });
  /** @param {string} text @param {IconName} sign @param {number} months */
  const turn = (text, sign, months) => /** @type {HTMLButtonElement} */ (h("button", { type: "button", "aria-label": text, onclick: () => move(dayAfter(at, { months })) }, icon(sign)));
  const before = turn("Previous month", "chevronLeft", -1);
  const after = turn("Next month", "chevronRight", 1);
  const weeks = h("div", {
    class: "days", role: "grid", tabindex: 0, "aria-labelledby": "until-month",
    onkeydown: (/** @type {KeyboardEvent} */ event) => {
      const by = { ArrowLeft: { days: -1 }, ArrowRight: { days: 1 }, ArrowUp: { days: -7 }, ArrowDown: { days: 7 }, PageUp: { months: -1 }, PageDown: { months: 1 } }[event.key];
      if (by) move(dayAfter(at, by));
      else if (event.key === "Enter" || event.key === " ") pick(at);
      else return;
      event.preventDefault();
    },
  });
  const { box, value, choose } = picker("until", label, {
    text: forever, sign: "joined", popup: "dialog", look: "dates",
    panel: [shortcuts, h("div", { class: "turn" }, before, title, after), weeks],
    opened() {
      move(value.value || today());
      return weeks;
    },
  });
  /** The day that Enter takes. Its month shows. */
  let at = today();

  /** @param {string} date */
  const pick = (date) => (date ? choose(date, day(date)) : choose("", forever));
  /** @param {string} to */
  function move(to) {
    at = to < today() ? today() : to;
    const { blanks, days } = monthDays(at);
    title.textContent = day(at, { month: "long", year: "numeric" });
    before.disabled = days[0] <= today();
    shortcuts.replaceChildren(...[{ text: forever, date: "" }, ...lasts.map(({ text, ...by }) => ({ text, date: dayAfter(today(), by) }))].map(({ text, date }) =>
      h("button", { type: "button", "aria-pressed": String(date === value.value), onclick: () => pick(date) }, text)));
    /** @type {(HTMLElement | null)[]} */
    const cells = [...Array(blanks).fill(null), ...days.map((date) => h("span", {
      id: `until-${date}`, role: "gridcell", class: [date === at && "at", date === today() && "today"].filter(Boolean).join(" "),
      "aria-selected": String(date === value.value), "aria-disabled": date < today() && "true", "aria-label": day(date, { weekday: "long", day: "numeric", month: "long", year: "numeric" }),
      onclick: () => { if (date >= today()) pick(date); },
    }, String(Number(date.slice(8)))))];
    weeks.replaceChildren(
      h("div", { role: "row" }, ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((name) => h("small", { role: "columnheader" }, name))),
      ...Array.from({ length: Math.ceil(cells.length / 7) }, (_, week) => h("div", { role: "row" }, cells.slice(week * 7, week * 7 + 7).map((cell) => cell ?? h("span", { role: "gridcell" })))));
    weeks.setAttribute("aria-activedescendant", `until-${at}`);
  }
  return box;
}

/** A whole number from 0, to type or to change in steps. @param {string} name @param {number} max @param {number} step */
export function stepper(name, max, step) {
  const input = /** @type {HTMLInputElement} */ (h("input", { type: "number", name, min: 0, max, step: 1, inputmode: "numeric", placeholder: "0", oninput: () => show() }));
  /** To the next whole step, so that 130 goes to 200 or 100. @param {1 | -1} way */
  const go = (way) => {
    const now = Math.max(0, Number(input.value) || 0);
    const to = Math.min(max, Math.max(0, (way > 0 ? Math.floor(now / step) + 1 : Math.ceil(now / step) - 1) * step));
    input.value = to ? String(to) : "";
    input.dispatchEvent(new Event("change", { bubbles: true }));
    show();
  };
  const less = /** @type {HTMLButtonElement} */ (h("button", { type: "button", "aria-label": `${number(step)} less`, onclick: () => go(-1) }, icon("minimize")));
  const more = /** @type {HTMLButtonElement} */ (h("button", { type: "button", "aria-label": `${number(step)} more`, onclick: () => go(1) }, icon("plus")));
  const show = () => {
    less.disabled = !(Number(input.value) > 0);
    more.disabled = Number(input.value) >= max;
  };
  show();
  return h("span", { class: "stepper" }, input, less, more);
}
