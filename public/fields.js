import { api, avatar, claimedMark, flag, h, icon } from "./dom.js";
import { CLAIM_TEXT, countryName, day, dayAfter, findCountries, giftName, GIVE_LIMIT, monthDays, number, plural, SKIPPED } from "./shared.js";

/**
 * @import { RankedUser, UserDetail, UserList } from "../src/api"
 * @import { Child, IconName } from "./dom.js"
 */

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

/** The contributions of the past year. @param {UserDetail} user */
export const yearOf = (user) => user.periods.find(({ period }) => period === "1y")?.count ?? 0;

/**
 * One person or several from the leaderboard. The form sends their names as `username`, with what was typed and not picked, which the server looks up.
 * @param {() => void} changed Draws it again, with why each of them doesn't fit.
 */
export function peoplePicker(changed) {
  const { recipient, person: words } = CLAIM_TEXT;
  /** Who is picked, by their name. @type {Map<string, UserDetail>} */
  const people = new Map();
  /** @type {"one" | "several" | "all"} */
  let mode = "one";
  /** @type {RankedUser[]} */
  let found = [];
  /** Which one Enter takes. None: what was typed. */
  let at = -1;
  let timer = 0;
  const picked = h("ul", { class: "picked" });
  const hint = h("p", { role: "status" }, recipient.one);
  const list = h("ul", { id: "people-list", role: "listbox", tabindex: -1, "aria-label": words.list });
  const none = h("p", { role: "status" });
  const panel = h("div", { class: "options people", hidden: true }, list, none);

  /** As the server reads it: a name, "@name" or a link to the profile. @param {string} text */
  const nameIn = (text) => text.trim().replace(/^(https?:\/\/)?(www\.)?github\.com\//i, "").replace(/^@/, "").replace(/[/?#].*$/, "");
  const input = /** @type {HTMLInputElement} */ (h("input", {
    name: "username", required: true, maxlength: 2500, placeholder: words.find, autocomplete: "off", autocapitalize: "none", spellcheck: "false",
    role: "combobox", "aria-expanded": "false", "aria-controls": "people-list", "aria-autocomplete": "list", "aria-label": words.find,
    onfocus: () => void search(),
    onclick: () => { if (panel.hidden) void search(); },
    oninput: () => {
      clearTimeout(timer);
      const names = input.value.split(/[,;]/).map(nameIn).filter(Boolean);
      if (mode === "several" && /[,;]/.test(input.value) && names.length) return void pick(names);
      timer = window.setTimeout(search, 200);
      changed();
    },
    onkeydown: (/** @type {KeyboardEvent} */ event) => {
      if (event.isComposing) return;
      const typed = nameIn(input.value);
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        if (panel.hidden) void search();
        else move(Math.max(0, Math.min(found.length - 1, at + (event.key === "ArrowDown" ? 1 : -1))));
      } else if (event.key === "Enter" && (typed || (!panel.hidden && at >= 0))) {
        // The list may still be that of what was typed before. A name in full is always that person.
        const fits = (/** @type {RankedUser | undefined} */ user) => user && (user.login.toLowerCase().includes(typed.toLowerCase()) || user.name?.toLowerCase().includes(typed.toLowerCase()));
        const hit = found.find(({ login }) => login.toLowerCase() === typed.toLowerCase()) ?? (fits(found[at]) ? found[at] : undefined);
        if (hit) toggle(hit.login);
        else void pick([typed]);
      } else if (event.key === "Escape" && !panel.hidden) close();
      else if (event.key === "Backspace" && !input.value && people.size) remove([...people.keys()].slice(-1));
      else return;
      event.preventDefault();
    },
  }));
  const field = h("div", { class: "find-person" }, icon("search"), input, panel);

  function close() {
    clearTimeout(timer);
    panel.hidden = true;
    input.setAttribute("aria-expanded", "false");
    input.removeAttribute("aria-activedescendant");
  }
  /** @param {number} to */
  function move(to) {
    list.children[at]?.classList.remove("at");
    at = to;
    const option = list.children[at];
    option?.classList.add("at");
    option?.scrollIntoView({ block: "nearest" });
    if (option) input.setAttribute("aria-activedescendant", option.id);
    else input.removeAttribute("aria-activedescendant");
  }
  /** Who fits what is typed, or the top of the past year before that. */
  async function search() {
    clearTimeout(timer);
    const typed = input.value;
    try {
      /** @type {UserList} */
      const { users } = await api(`/users?period=1y&q=${encodeURIComponent(nameIn(typed))}`);
      // Something else was typed in the meantime, or the focus is gone.
      if (input.value !== typed || document.activeElement !== input) return;
      found = users;
      options();
      panel.hidden = false;
      input.setAttribute("aria-expanded", "true");
      panel.scrollIntoView({ block: "nearest" });
      move(typed.trim() && found.length ? 0 : -1);
    } catch {
      // The name can still be sent as it is.
    }
  }
  function options() {
    none.textContent = found.length ? "" : words.nobody;
    list.replaceChildren(...found.map((user) => h("li", { id: `person-${user.login}`, role: "option", "aria-selected": String(people.has(user.login)), onclick: () => toggle(user.login) },
      mode === "several" && h("i", { class: "tick" }, icon("check")),
      avatar(user.avatar_url, 32, { alt: "", eager: true }),
      h("span", {}, h("b", {}, user.name ?? user.login, claimedMark(user)), h("small", {}, `@${user.login}`)),
      h("small", { title: words.year }, number(user.count)),
      user.country && flag(user.country))));
  }
  /** @param {string} login */
  function toggle(login) {
    if (people.has(login)) remove([login]);
    else void pick([login]);
  }
  /** @param {string[]} logins */
  function remove(logins) {
    for (const login of logins) people.delete(login);
    changed();
    if (!panel.hidden) keepPlace();
  }
  /** Draws the list again, with the same one marked. */
  function keepPlace() {
    const place = at;
    options();
    move(place);
  }
  /** @param {string[]} logins */
  async function pick(logins) {
    const typed = input.value;
    /** @type {string[]} */
    const missing = [];
    let full = false;
    const users = await Promise.all(logins.map((login) => api(`/users/${encodeURIComponent(login)}`).catch(() => void missing.push(login))));
    for (const user of users) {
      if (!user) continue;
      if (mode === "one") people.clear();
      if (people.size < GIVE_LIMIT || people.has(user.login)) people.set(user.login, user);
      else full = true;
    }
    if (input.value === typed) input.value = "";
    changed();
    if (missing.length) hint.textContent = `Not found on the leaderboard: ${missing.join(", ")}`;
    else if (full) hint.textContent = words.full;
    if (mode === "one" && people.size) {
      close();
      picked.querySelector("button")?.focus({ preventScroll: true });
    } else if (typed) await search();
    else if (!panel.hidden) keepPlace();
  }

  /** The one person, with what there is to know before giving them something. @param {UserDetail} user @param {keyof typeof SKIPPED | null} why */
  const card = (user, why) => h("li", { class: `recipient ${why ? "unfit" : ""}` },
    avatar(user.avatar_url, 48, { alt: "", eager: true }),
    h("div", {},
      h("b", {}, user.name ?? user.login, claimedMark(user)),
      h("small", {}, `@${user.login}`, user.country && [" · ", flag(user.country), ` ${countryName(user.country)}`]),
      h("small", {}, `${number(yearOf(user))} ${words.year}`),
      h("small", {}, user.gifts.length ? `${words.has} ${user.gifts.map(({ gift }) => giftName(gift)).join(", ")}` : words.hasNone),
      why && h("small", { class: "why" }, `${words.skipped} ${SKIPPED[why]}`)),
    h("input", { type: "hidden", name: "username", value: user.login, disabled: mode === "all" }),
    h("button", { type: "button", class: "btn", onclick: () => { remove([user.login]); input.focus(); } }, words.change));
  /** One of several. @param {UserDetail} user @param {keyof typeof SKIPPED | null} why */
  const line = (user, why) => h("li", { class: why && "unfit" },
    avatar(user.avatar_url, 32, { alt: "", eager: true }),
    h("span", {}, h("b", {}, user.name ?? user.login, claimedMark(user)), h("small", {}, why ? SKIPPED[why] : `@${user.login}`)),
    h("input", { type: "hidden", name: "username", value: user.login, disabled: mode === "all" }),
    h("button", { type: "button", "aria-label": `Remove ${user.login}`, onclick: (/** @type {Event} */ event) => {
      // The focus goes to who takes the place, to go on from there.
      const place = [...picked.children].indexOf(/** @type {HTMLElement} */ (event.currentTarget).closest("li") ?? picked);
      remove([user.login]);
      const next = picked.children[Math.min(place, picked.children.length - 1)]?.querySelector("button");
      if (next) next.focus({ preventScroll: true });
    } }, icon("close")));
  const count = h("b", { role: "status" });
  const dropUnfit = h("button", { type: "button" });
  const clear = h("button", { type: "button", onclick: () => { remove([...people.keys()]); input.focus(); } }, words.clear);
  const group = h("div", { class: "crowd", hidden: true }, h("header", {}, count, dropUnfit, clear), picked);
  let unfitting = /** @type {string[]} */ ([]);
  dropUnfit.addEventListener("click", () => {
    remove(unfitting);
    (people.size ? clear : input).focus({ preventScroll: true });
  });

  const box = h("div", {
    class: "finder",
    onfocusout: (/** @type {FocusEvent} */ event) => { if (!field.contains(/** @type {Node | null} */ (event.relatedTarget))) close(); },
    // A click in the list leaves the focus in the field.
    onmousedown: (/** @type {MouseEvent} */ event) => { if (panel.contains(/** @type {Node} */ (event.target))) event.preventDefault(); },
  }, field, hint, group);
  return {
    box,
    people,
    typed: () => input.value.trim() !== "",
    /** @param {(keyof typeof SKIPPED | null)[]} why In the order of `people`. */
    draw(why) {
      const all = [...people.values()].map((user, i) => ({ user, why: why[i] ?? null }));
      unfitting = all.filter((one) => one.why).map(({ user }) => user.login);
      // The newest first, where it shows.
      picked.replaceChildren(...all.reverse().map((one) => (mode === "one" ? card : line)(one.user, one.why)));
      group.hidden = !people.size;
      group.classList.toggle("lone", mode === "one");
      count.textContent = `${plural(people.size, "person", "people")}${people.size >= GIVE_LIMIT ? `, ${words.most}` : ""}`;
      dropUnfit.hidden = !unfitting.length;
      dropUnfit.textContent = words.drop(unfitting.length);
      input.placeholder = mode === "several" && people.size ? words.another : words.find;
      field.hidden = mode === "one" && people.size > 0;
      input.required = !people.size;
      hint.textContent = people.size ? "" : recipient[mode];
    },
    /** Who was picked stays when it is for everyone, for when it is for them again. @param {"one" | "several" | "all"} next */
    to(next) {
      mode = next;
      if (mode === "one") for (const login of [...people.keys()].slice(1)) people.delete(login);
      input.disabled = mode === "all";
      for (const one of picked.querySelectorAll("input")) one.disabled = mode === "all";
      field.hidden = mode === "all";
      group.hidden = mode === "all" || !people.size;
      hint.textContent = recipient[mode];
      close();
    },
  };
}
