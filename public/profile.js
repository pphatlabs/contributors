import { calendar } from "./calendar.js";
import { api, avatar, badgeTimes, claimedMark, flag, form, h, icon, kpi, roleBadge } from "./dom.js";
import { rankChart } from "./ranks.js";
import { readme } from "./readme.js";
import { arrangedBadges, AWARDS, badgeDetail, borderYears, CLAIM_TEXT, claimPath, countryName, findCountries, giftName, GIVE_LIMIT, GIVEN_BORDER, isAward, listPath, manageView, medalCount, missingUser, number, offerText, ownTab, plural, README_BUTTON, README_CRUMB, readmePath, REASON_LIMIT, sectionsOf, shownText, readmePageView, SITE, siteIconPath, SKIPPED, tabPath, unfit, untilText, userPath, userView, wonYear } from "./shared.js";

/**
 * @import { Account, Gift, RankedUser, UserDetail, UserList } from "../src/api"
 * @import { Child, IconName, OpenAdd, Page } from "./dom.js"
 */

/**
 * A page about someone, or one that says they aren't listed.
 * @param {string} login As it is in the address.
 * @param {OpenAdd} openAdd
 * @param {(user: UserDetail) => Page | Promise<Page>} draw
 * @returns {Promise<Page>}
 */
async function about(login, openAdd, draw) {
  /** @type {UserDetail} */
  let user;
  try {
    user = await api(`/users/${login}`);
  } catch (err) {
    if (err.status !== 404) throw err;
    return missing(login, openAdd);
  }
  return draw(user);
}

/** Says that they aren't listed. @param {string} login As it is in the address. @param {OpenAdd} openAdd @returns {Page} */
export function missing(login, openAdd) {
  const name = decodeURIComponent(login);
  const { title, heading, text } = missingUser(name);
  return {
    title,
    description: SITE,
    nodes: [h("div", { class: "empty page" },
      h("i", { class: "sign", "aria-hidden": "true" }, icon("people")),
      h("h1", {}, heading),
      h("p", {}, text),
      h("p", { class: "actions" }, h("button", { type: "button", class: "btn primary", onclick: () => openAdd(name) }, "Add this user"), h("a", { class: "btn", href: "/" }, "Back to the leaderboard"))),
    ],
  };
}

/** With an account, its owner manages it. @param {string} login @param {OpenAdd} openAdd @param {Account} [account] */
export const profile = (login, openAdd, account) => about(login, openAdd, (user) => profileOf(user, user.profile_owner === true, account?.user));

/** The page that the button on a profile leads to. @param {string} login @param {OpenAdd} openAdd */
export const readmePage = (login, openAdd) => about(login, openAdd, (user) => ({
  ...readmePageView(user),
  nodes: [
    h("nav", { class: "back", "aria-label": "Breadcrumb" },
      h("a", { href: "/" }, icon("left"), "Leaderboard"),
      h("span", { class: "sep", "aria-hidden": "true" }, "/"),
      h("a", { href: userPath(user.login) }, user.login),
      h("span", { class: "sep", "aria-hidden": "true" }, "/"),
      h("span", { "aria-current": "page" }, README_CRUMB)),
    readme(user),
  ],
}));

/** @param {UserDetail} user @param {boolean} profileOwner @param {Account["user"]} [managed] Set on the Manage tab. @returns {Page} */
function profileOf(user, profileOwner, managed) {
  const { name, place, title, description, path, website, active, streak, years, months, badges, crown, yearlyBorder, yearlyStyle, yearlyTitle, yearlyBorderYears, ...text } = userView(user);
  const year = calendar(user.days);
  const at = managed ? ownTab(new URLSearchParams(location.search), managed.creator) : "overview";
  const tabs = /** @type {const} */ (["overview", "manage", ...(user.role === "creator" ? /** @type {const} */ (["give"]) : [])]);
  const facts = /** @type {[IconName, Child][]} */ ([
    user.company && ["company", user.company],
    text.location && ["pin", text.location],
    ["joined", h("span", {}, "Joined ", h("time", { datetime: user.joined_at }, text.joined))],
  ].filter(Boolean));
  const photo = avatar(user.avatar_url, 128, { alt: name, eager: true });
  const github = `https://github.com/${user.login}`;
  /** The cards, which the owner can put in another order. @type {Record<ReturnType<typeof sectionsOf>[number]["id"], () => Child>} */
  const cards = {
    stats: () =>
      h("div", {},
        h("dl", { class: "kpis" },
          user.periods.map((place) => kpi(place, user.tracked)),
          h("div", { class: `kpi${streak ? " accent" : ""}` },
            h("dt", {}, "Current streak"),
            h("dd", {}, plural(streak, "day"), streak > 0 && icon("flame")),
            h("dd", { class: "note" }, "Days in a row"))),
        user.missing_years > 0 && h("p", { class: "note" }, `The total will go up: ${plural(user.missing_years, "earlier year")} still to be counted.`)),
    achievements: () =>
      badges.length > 0 && h("section", { class: "card" },
        h("div", { class: "card-top" }, h("h2", {}, "Achievements"), h("p", { class: "note" }, medalCount(badges))),
        h("ul", { class: "earned" }, badges.map((badge) =>
          h("li", { class: `${badge.metal}${badge.id === "project-contributor" || badge.id === "sponsor" ? " special-medal" : ""}` },
            h("button", { type: "button", class: "badge-open", "aria-haspopup": "dialog", onclick: () => openBadge(user, badge) },
              h("span", { class: "trophy", "aria-hidden": "true" }, h("i", {}, icon(badge.icon))),
              h("span", { class: "badge-name" }, h("b", {}, badge.name), badgeTimes(badge.times)),
              h("small", {}, badge.note)))))),
    calendar: () =>
      h("section", { class: "panel", "aria-label": "Daily contributions" }, year.node),
    history: () =>
      rankChart(user.history),
    charts: () =>
      h("div", { class: "columns" },
        chart("By year", years),
        chart("By month", months)),
    about: () =>
      h("section", { class: "card words" }, h("h2", {}, text.about.heading), text.about.text.map((line) => h("p", {}, line))),
    nearby: () =>
      user.nearby.users.length > 0 && h("section", { class: "card near" },
        h("div", { class: "card-top" }, h("h2", {}, text.nearby), h("p", { class: "note" }, "Contributions in the past year")),
        h("ul", {}, user.nearby.users.map((other) =>
          h("li", {}, h("a", { href: userPath(other.login) },
            avatar(other.avatar_url, 36),
            h("span", {}, h("b", {}, other.name ?? other.login), h("small", {}, `Rank ${number(other.rank)} · ${number(other.count)}`))))))),
  };

  return {
    title: at === "overview" ? title : at === "give" ? CLAIM_TEXT.give : CLAIM_TEXT.manage,
    description: managed ? SITE : description,
    path: managed ? undefined : path,
    ready() {
      // On phones it is below the sidebar. The page only scrolls to where it was after this.
      if (managed) return void requestAnimationFrame(() => document.querySelector(".manage > :is(.notice, .error)")?.scrollIntoView({ block: "nearest" }));
      year.ready();
      animateProfileCounts([...user.periods.map(({ count }) => count), streak]);
      if (location.hash.startsWith("#badge-")) {
        const chosen = badges.find(({ id }) => `#badge-${id}` === location.hash);
        if (chosen) openBadge(user, chosen);
      }
    },
    nodes: [
      h("nav", { class: "back", "aria-label": "Breadcrumb" },
        h("a", { href: "/", "data-back": true }, icon("left"), "Leaderboard"),
        place && h("span", { class: "sep", "aria-hidden": "true" }, "/"),
        user.country && h("a", { href: listPath({ country: user.country }) }, flag(user.country), place)),
      h("div", { class: "profile" },
        h("section", { class: `panel person${crown ? ` ${crown}` : ""}${yearlyBorder ? " yearly-winner" : ""}`, "aria-label": "Profile" },
          crown || yearlyBorder
            ? h("i", {
              class: `ring${yearlyBorder ? " yearly-winner" : ""}`,
              ...(yearlyBorder ? { "data-year": yearlyBorder, "data-style": yearlyStyle, title: yearlyTitle } : {}),
            }, photo, icon("crown"))
            : photo,
          h("div", { class: "name" }, h("h1", {}, name), claimedMark(user), roleBadge(user.role)),
          h("p", { class: "handle" }, `@${user.login}`),
          user.bio && h("p", { class: "bio" }, user.bio),
          h("p", { class: "actions" },
            h("a", { class: "btn outline visit", href: github, rel: "noopener" }, h("span", { class: "swap" }, icon("github")), h("span", { class: "label" }, "GitHub")),
            website && h("a", { class: "btn outline visit", href: website, rel: "noopener nofollow ugc" }, siteIcon(user.login), h("span", { class: "label" }, "Website"))),
          h("p", { class: "reach" }, h("span", {}, text.followers), h("span", {}, text.repos)),
          h("div", { class: "standing" },
            user.country && text.countryPlace && h("a", { class: "country-place", "aria-label": text.countryRank, href: listPath({ country: user.country }) }, h("b", {}, text.countryPlace.rank), h("span", {}, text.countryPlace.of), flag(user.country)),
            h("div", { class: "active-days" },
              h("p", {}, h("span", {}, "Active days"), h("b", {}, text.activeDays)),
              h("progress", { value: active, max: user.days.counts.length || 1, "aria-label": "Active days" }))),
          h("ul", { class: "facts" }, facts.map((fact) => h("li", {}, icon(fact[0]), fact[1]))),
          h("div", { class: "own" },
            h("a", { class: "btn outline generate", href: readmePath(user.login) }, icon("repos"), README_BUTTON),
            !profileOwner && h("p", { class: "mine" }, "Is this you? ", h("a", { href: claimPath(user.login), rel: "nofollow" }, user.claimed ? CLAIM_TEXT.manage : CLAIM_TEXT.claim)))),
        h("div", { class: "work" },
          profileOwner && h("div", { class: "views" },
            h("nav", { "aria-label": "Your profile" },
              tabs.map((tab) => h("a", { href: tabPath(user.login, tab), "data-stay": true, "aria-current": tab === at && "page" }, CLAIM_TEXT.tabs[tab]))),
            form("sign-out", h("button", { class: "btn" }, "Sign out"))),
          managed ? manage(managed, user, () => openBorderCollection(user, yearlyBorderYears, yearlyBorder, yearlyStyle)) : [
            h("div", { class: "sections" }, sectionsOf(user).filter(({ shown }) => shown).map(({ id }) => cards[id]())),
            h("p", { class: "updated" }, "Updated ", h("time", { datetime: new Date(user.refreshed_at).toISOString() }, new Date(user.refreshed_at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })))
          ])),
    ],
  };
}

/** What only the owner can do. @param {NonNullable<Account["user"]>} account @param {UserDetail} user @param {() => void} editBorder */
function manage({ weekly, creator, offers }, user, editBorder) {
  const badges = arrangedBadges(user);
  const params = new URLSearchParams(location.search);
  const { error, notice } = manageView(params, creator);
  const { yearlyBorder, yearlyStyle, yearlyTitle } = userView(user);
  const said = [error && h("p", { class: "error", role: "alert" }, error), notice && h("p", { class: "notice", role: "status" }, notice)];
  if (ownTab(params, creator) === "give") return h("div", { class: "manage" }, said, giveAway());
  return h("div", { class: "manage" },
    said,
    offers.map(offered),
    h("section", { class: "card tile" },
      h("header", {},
        ringed(user, yearlyBorder ?? undefined, yearlyStyle ?? undefined, 48),
        h("div", {}, h("h2", {}, "Profile border"), h("small", {}, yearlyBorder ? yearlyTitle : CLAIM_TEXT.defaultBorder))),
      h("p", {}, CLAIM_TEXT.border),
      h("button", { type: "button", class: "btn outline", "aria-haspopup": "dialog", onclick: editBorder }, CLAIM_TEXT.editBorder)),
    h("section", { class: "card tile" },
      h("header", {},
        h("i", { class: "part" }, icon("envelope")),
        h("div", {}, h("h2", {}, "Your rank by email"), h("small", { class: weekly && "on" }, weekly ? CLAIM_TEXT.weeklyState.on : CLAIM_TEXT.weeklyState.off))),
      h("p", {}, weekly ? CLAIM_TEXT.weeklyOn : CLAIM_TEXT.weekly),
      weekly
        ? form("stop-weekly", h("button", { class: "btn outline" }, "Turn off"))
        : form("weekly",
          h("input", { type: "email", name: "email", required: true, maxlength: 254, placeholder: "you@example.com", autocomplete: "email", "aria-label": "Email address" }),
          h("button", { class: "btn outline" }, "Get it"))),
    badges.length > 0 && arrange("badges", "badge", "Achievements", CLAIM_TEXT.badges, badges.map(({ badge, shown }) => ({ ...badge, shown })), user.badge_choice !== null),
    arrange("sections", "section", "Cards on your profile", CLAIM_TEXT.sections, sectionsOf(user), user.sections !== null),
    h("section", { class: "card danger-zone" },
      h("div", {}, h("h2", {}, "Leave the leaderboard"), h("p", {}, CLAIM_TEXT.leave)),
      form("remove", h("label", {}, h("input", { type: "checkbox", required: true }), " I want to leave"), h("button", { class: "btn danger" }, "Remove me"))));
}

/** What a gift looks like: the medal of a badge, or a ring in the color of a border. @param {string} gift */
const giftSign = (gift) =>
  isAward(gift) ? h("i", { class: "medal" }, icon(AWARDS[gift].icon)) : h("i", { class: "border-preview ring yearly-winner", "data-style": Number(gift.slice(GIVEN_BORDER.length)) % 12 });

/** Something the owner was given and has yet to accept. @param {Gift} offer */
const offered = (offer) =>
  h("section", { class: `card offer ${isAward(offer.gift) ? AWARDS[offer.gift].metal : ""}` },
    giftSign(offer.gift),
    h("div", {}, h("small", {}, CLAIM_TEXT.offer), h("h2", {}, giftName(offer.gift)), h("p", {}, offerText(offer))),
    form("gift", h("input", { type: "hidden", name: "gift", value: offer.gift }), h("button", { class: "btn primary" }, "Accept"), h("button", { class: "btn", name: "decline", value: "1" }, "Decline")));

/** A country to choose, with a field to search for it. A form sends its code as `country`, which is empty for any. @param {string} label The id of what says what it is for. */
function countryPicker(label) {
  const { anyCountry, findCountry, noCountry } = CLAIM_TEXT.terms;
  const value = /** @type {HTMLInputElement} */ (h("input", { type: "hidden", name: "country", value: "" }));
  const chosen = h("span", { id: "country-chosen" }, anyCountry);
  const button = h("button", { type: "button", "aria-haspopup": "listbox", "aria-expanded": "false", "aria-labelledby": `${label} country-chosen`, onclick: () => (panel.hidden ? open() : close()) }, chosen, icon("down"));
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
      else if (event.key === "Escape") close();
      else return;
      // Enter would send the form.
      event.preventDefault();
    },
  }));
  const panel = h("div", { class: "options", hidden: true }, h("div", { class: "find-option" }, icon("search"), search), list, none);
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
      onclick: () => {
        value.value = code;
        chosen.replaceChildren(...(code ? [flag(code), ` ${name}`] : [name]));
        value.dispatchEvent(new Event("change", { bubbles: true }));
        close();
      },
    }, code ? flag(code) : icon("globe"), h("span", {}, name), code === value.value && icon("check"))));
    none.textContent = all.length ? "" : noCountry;
    move(search.value.trim() ? 0 : Math.max(0, all.findIndex(({ code }) => code === value.value)));
  }
  function open() {
    panel.hidden = false;
    button.setAttribute("aria-expanded", "true");
    search.value = "";
    draw();
    search.focus({ preventScroll: true });
    panel.scrollIntoView({ block: "nearest" });
  }
  function close(focus = true) {
    panel.hidden = true;
    button.setAttribute("aria-expanded", "false");
    if (focus) button.focus({ preventScroll: true });
  }
  const picker = h("div", {
    class: "picker",
    // The focus went elsewhere, with Tab or a click.
    onfocusout: (/** @type {FocusEvent} */ event) => { if (!panel.hidden && !picker.contains(/** @type {Node | null} */ (event.relatedTarget))) close(false); },
    // A click in the list keeps the focus in the field.
    onmousedown: (/** @type {MouseEvent} */ event) => { if (event.target !== search && panel.contains(/** @type {Node} */ (event.target))) event.preventDefault(); },
  }, value, button, panel);
  return picker;
}

/** What the creator of the site can give people, and on what terms. Typing finds people to pick, and each one picked says if they don't fit the terms. */
function giveAway() {
  const { terms, to, recipient } = CLAIM_TEXT;
  /** Who is picked, by their name. @type {Map<string, UserDetail>} */
  const people = new Map();
  /** @type {RankedUser[]} */
  let found = [];
  let timer = 0;
  const picked = h("ul", { class: "picked" });
  const hits = h("div", { class: "hits" });
  const hint = h("p", { role: "status" }, recipient.one);
  const outcome = h("p", { role: "status" });
  const give = /** @type {HTMLButtonElement} */ (h("button", { class: "btn primary", disabled: true }, "Give"));
  const take = /** @type {HTMLButtonElement} */ (h("button", { class: "btn danger", name: "take", value: "1", formnovalidate: true, disabled: true }, "Take away"));
  const field = (/** @type {string} */ name) => /** @type {HTMLInputElement} */ (body.elements.namedItem(name));
  const mode = () => /** @type {"one" | "several" | "all"} */ (/** @type {RadioNodeList} */ (body.elements.namedItem("to")).value);
  const several = () => mode() === "several";
  const gifts = () => /** @type {HTMLInputElement[]} */ ([...body.querySelectorAll('[name="gift"]')]);

  /** Draws who is picked again, and what would happen to them. */
  const show = () => {
    const chosen = gifts().some(({ checked }) => checked);
    const all = mode() === "all";
    // Who was picked stays, for when it is for them again.
    name.disabled = all;
    for (const input of /** @type {NodeListOf<HTMLInputElement>} */ (picked.querySelectorAll("input"))) input.disabled = all;
    if (all) {
      give.disabled = take.disabled = !chosen;
      outcome.textContent = "";
      for (const input of gifts()) input.parentElement?.classList.remove("owned");
      return;
    }
    const rules = { claimed: field("claimed").checked, country: field("country").value || null, least: Number(field("least").value) };
    const why = [...people.values()].map((user) => unfit({ claimed: user.claimed, country: user.country, year: user.periods.find(({ period }) => period === "1y")?.count ?? 0 }, rules));
    picked.replaceChildren(...[...people.values()].map((user, i) => h("li", { class: why[i] && "unfit" },
      avatar(user.avatar_url, 28, { alt: "", eager: true }),
      h("span", {}, h("b", {}, user.login), why[i] && h("small", {}, SKIPPED[why[i]])),
      h("input", { type: "hidden", name: "username", value: user.login }),
      h("button", { type: "button", "aria-label": `Remove ${user.login}`, onclick: () => { people.delete(user.login); show(); name.focus(); } }, icon("close")))));
    name.required = !people.size;
    const typed = name.value.trim() !== "";
    const fit = why.filter((reason) => !reason).length;
    for (const input of gifts()) input.parentElement?.classList.toggle("owned", people.size > 0 && [...people.values()].every((user) => user.gifts.some(({ gift }) => gift === input.value)));
    // A name that was typed and not picked goes along too. The server looks it up.
    give.disabled = !chosen || !(fit || typed);
    take.disabled = !chosen || !(people.size || typed);
    outcome.textContent = people.size > fit ? `${number(fit)} of ${number(people.size)} can get it` : "";
  };

  /** @param {string[]} logins */
  async function pick(logins) {
    name.value = "";
    found = [];
    hits.replaceChildren();
    clearTimeout(timer);
    hint.textContent = several() ? recipient.several : recipient.one;
    /** @type {string[]} */
    const missing = [];
    const users = await Promise.all(logins.map((login) => api(`/users/${encodeURIComponent(login)}`).catch(() => void missing.push(login))));
    for (const user of users) {
      if (!user) continue;
      if (!several()) people.clear();
      if (people.size < GIVE_LIMIT) people.set(user.login, user);
    }
    if (missing.length) hint.textContent = `Not found on the leaderboard: ${missing.join(", ")}`;
    show();
  }

  async function search() {
    const typed = name.value;
    try {
      /** @type {UserList} */
      const list = await api(`/users?period=1y&q=${encodeURIComponent(nameIn(typed))}`);
      // Something else was typed in the meantime.
      if (name.value !== typed) return;
      found = list.users.filter(({ login }) => !people.has(login)).slice(0, 6);
      hint.textContent = list.users.length ? (several() ? recipient.several : recipient.one) : "Nobody with that name is on the leaderboard.";
      hits.replaceChildren(...found.map((user) => h("button", { type: "button", onclick: () => { void pick([user.login]); name.focus(); } },
        avatar(user.avatar_url, 28, { alt: "", eager: true }), h("span", {}, h("b", {}, user.name ?? user.login), h("small", {}, `@${user.login}`)))));
    } catch {
      // The name can still be sent as it is.
    }
  }
  /** As the server reads it: a name, "@name" or a link to the profile. @param {string} text */
  const nameIn = (text) => text.trim().replace(/^(https?:\/\/)?(www\.)?github\.com\//i, "").replace(/^@/, "").replace(/[/?#].*$/, "");

  const name = /** @type {HTMLInputElement} */ (h("input", {
    name: "username", required: true, maxlength: 2500, placeholder: "GitHub username", autocomplete: "off", autocapitalize: "none", spellcheck: "false", "aria-label": "GitHub username",
    oninput: () => {
      clearTimeout(timer);
      const names = name.value.split(/[,;]/).map(nameIn).filter(Boolean);
      if (several() && /[,;]/.test(name.value) && names.length) return void pick(names);
      if (names.length) timer = window.setTimeout(search, 250);
      else {
        found = [];
        hits.replaceChildren();
      }
      show();
    },
    onkeydown: (/** @type {KeyboardEvent} */ event) => {
      const typed = nameIn(name.value);
      if (event.key !== "Enter" || event.isComposing || !typed) return;
      event.preventDefault();
      const hit = found.find(({ login }) => login.toLowerCase() === typed.toLowerCase()) ?? found.find(({ login, name }) => login.toLowerCase().includes(typed.toLowerCase()) || name?.toLowerCase().includes(typed.toLowerCase()));
      void pick([hit?.login ?? typed]);
    },
  }));

  const target = (/** @type {"one" | "several" | "all"} */ value) => h("label", {}, h("input", {
    type: "radio", name: "to", value, checked: value === "one",
    onchange: () => {
      hint.textContent = recipient[value];
      if (value === "one") for (const login of [...people.keys()].slice(1)) people.delete(login);
      show();
    },
  }), to[value]);
  /** @param {string} id @param {string} look @param {Child[]} children */
  const gift = (id, look, ...children) => h("label", { class: `gift ${look}` }, h("input", { type: "checkbox", name: "gift", value: id }), giftSign(id), ...children);
  /** @param {string} title @param {string} note @param {Child} control */
  const row = (title, note, control) => h("label", { class: "term" }, h("span", {}, h("b", {}, title), note && h("small", {}, note)), control);
  const toggle = (/** @type {string} */ name, /** @type {string} */ label) => h("span", { class: "toggle" }, h("input", { type: "checkbox", name, value: "1", "aria-label": label }), h("i"));
  const body = form("give",
    h("fieldset", { class: "who" }, h("legend", {}, "Who"), h("div", { class: "segment" }, target("one"), target("several"), target("all")), picked, name, hits, hint),
    h("fieldset", {}, h("legend", {}, "Badges"), Object.entries(AWARDS).map(([id, { name, note, metal }]) => gift(id, metal, h("span", {}, h("b", {}, name), h("small", {}, note))))),
    h("fieldset", { class: "years" }, h("legend", {}, "Borders"), borderYears().map((year) => gift(GIVEN_BORDER + year, "", h("b", {}, year)))),
    h("fieldset", { class: "terms" }, h("legend", {}, "Terms"),
      row(terms.claimed, "", toggle("claimed", terms.claimed)),
      // Not a label, which would pass each click in the list on to the button.
      h("div", { class: "term" }, h("span", { id: "country-label" }, h("b", {}, terms.country)), countryPicker("country-label")),
      row(terms.least, "", h("input", { type: "number", name: "least", min: 0, max: 9999999, step: 1, inputmode: "numeric", placeholder: "0" })),
      row(terms.until, terms.untilNote, h("input", { type: "date", name: "until", min: new Date().toISOString().slice(0, 10) })),
      row(terms.reason, terms.reasonNote, h("input", { name: "reason", maxlength: REASON_LIMIT, placeholder: "Winner of the New Year giveaway", autocomplete: "off" })),
      row(terms.accept, terms.acceptNote, toggle("accept", terms.accept))),
    h("div", { class: "acts" }, give, take, outcome));
  body.addEventListener("change", show);
  body.addEventListener("submit", (event) => {
    if (mode() === "all" && !confirm(CLAIM_TEXT.sure[event.submitter === take ? "take" : "give"])) event.preventDefault();
  });
  return h("section", { class: "card give" },
    h("header", {}, h("h2", {}, CLAIM_TEXT.give), h("span", { class: "chip" }, CLAIM_TEXT.creator)),
    h("p", {}, CLAIM_TEXT.giveText),
    body);
}

/** Their photo in the border of a year, or in the default one. Eager, as a dialog's images would otherwise wait to be scrolled to. @param {UserDetail} user @param {string | undefined} year @param {number | undefined} style @param {number} size */
const ringed = (user, year, style, size) =>
  h("span", { class: `border-preview ${year ? "ring yearly-winner" : "default-border"}`, "data-year": year, "data-style": style, "aria-hidden": "true" }, avatar(user.avatar_url, size, { alt: "", eager: true }));

/**
 * A list to put in order, with a switch for what can be hidden. Its rows move with the arrows, or by their grip, which works with a mouse and a finger.
 * @param {"badges" | "sections"} action
 * @param {string} field
 * @param {string} title
 * @param {string} text
 * @param {{ id: string, name: string, note: string, icon: IconName, metal?: string, shown?: boolean }[]} items
 * @param {boolean} chosen Whether there is a choice to reset.
 */
function arrange(action, field, title, text, items, chosen) {
  const save = /** @type {HTMLButtonElement} */ (h("button", { class: "btn primary", disabled: true }, "Save"));
  const list = h("ol", {});
  const count = h("span", { class: "chip", role: "status" });
  const recount = () => {
    const on = /** @type {NodeListOf<HTMLInputElement>} */ (list.querySelectorAll(".toggle :checked"));
    count.textContent = shownText(on.length, items.length);
    if (action !== "sections") return;
    // A profile needs at least one card. Not `disabled`, as the form wouldn't send it then.
    for (const input of list.querySelectorAll(".toggle input")) input.removeAttribute("aria-disabled");
    if (on.length === 1) on[0].setAttribute("aria-disabled", "true");
  };
  const changed = () => {
    save.disabled = false;
    recount();
    // The first can't go up, nor the last down.
    for (const row of list.children) {
      const [up, down] = /** @type {NodeListOf<HTMLButtonElement>} */ (row.querySelectorAll(".move"));
      up.disabled = !row.previousElementSibling;
      down.disabled = !row.nextElementSibling;
    }
  };
  list.append(...items.map(({ id, name, note, icon: sign, metal, shown }, i) => {
    /** @param {"up" | "down"} way */
    const arrow = (way) => h("button", {
      type: "button",
      class: "move",
      "aria-label": `Move ${name} ${way}`,
      disabled: i === (way === "up" ? 0 : items.length - 1),
      onclick: (/** @type {MouseEvent} */ event) => {
        step(way);
        // At the end of the list it can't be used again, so the other one gets the focus.
        const button = /** @type {HTMLButtonElement} */ (event.currentTarget);
        (button.disabled ? /** @type {HTMLElement | null} */ (row.querySelector(".move:not(:disabled)")) : button)?.focus();
      },
    }, icon(way));
    const grip = h("span", {
      class: "grip",
      onpointerdown: (/** @type {PointerEvent} */ event) => {
        if (event.button) return;
        event.preventDefault();
        grip.setPointerCapture(event.pointerId);
        row.classList.add("held");
      },
      onpointermove: (/** @type {PointerEvent} */ event) => {
        if (!row.classList.contains("held")) return;
        const middle = (/** @type {Element} */ other) => other.getBoundingClientRect().top + other.getBoundingClientRect().height / 2;
        while (row.previousElementSibling && event.clientY < middle(row.previousElementSibling)) step("up");
        while (row.nextElementSibling && event.clientY > middle(row.nextElementSibling)) step("down");
      },
      onlostpointercapture: () => row.classList.remove("held"),
    }, icon("grip"));
    const row = h("li", { class: metal },
      h("input", { type: "hidden", name: field, value: id }),
      grip,
      h("i", { class: metal ? "medal" : "part" }, icon(sign)),
      h("span", { class: "what" }, h("b", {}, name), h("small", {}, note)),
      arrow("up"),
      arrow("down"),
      shown !== undefined && h("span", { class: "toggle" }, h("input", { type: "checkbox", name: "show", value: id, checked: shown, "aria-label": `Show ${name}`, onclick: (/** @type {MouseEvent} */ event) => { if (/** @type {Element} */ (event.currentTarget).hasAttribute("aria-disabled")) event.preventDefault(); } }), h("i")));
    /** Moves the neighbor, not the row, which would lose the pointer and the focus. @param {"up" | "down"} way */
    const step = (way) => {
      const other = way === "up" ? row.previousElementSibling : row.nextElementSibling;
      if (!other) return;
      if (way === "up") row.after(other);
      else row.before(other);
      changed();
    };
    return row;
  }));
  recount();
  return h("form", { method: "post", action: `/claim/${action}`, class: "card arrange", onchange: changed },
    h("header", {}, h("div", {}, h("h2", {}, title, items.some(({ shown }) => shown !== undefined) && [" ", count]), h("p", {}, text)),
      // Save comes first, as Enter in the form presses the first button.
      h("div", { class: "acts" }, save, chosen && h("button", { class: "btn reset", name: "reset", value: "1", title: CLAIM_TEXT.resetTitle }, CLAIM_TEXT.reset))),
    list);
}

/** @param {number[]} targets */
function animateProfileCounts(targets) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const values = [...document.querySelectorAll(".profile .kpi dd:not(.note)")];
  values.forEach((element, index) => {
    const target = targets[index];
    const text = [...element.childNodes].find((node) => node.nodeType === Node.TEXT_NODE);
    if (!Number.isFinite(target) || !text) return;
    const match = /^([\d,]+)(.*)$/.exec(text.textContent ?? "");
    if (!match) return;
    const suffix = match[2];
    const start = performance.now();
    const duration = 900;
    /** @param {number} now */
    const update = (now) => {
      if (!element.isConnected) return;
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - (1 - progress) ** 3;
      text.textContent = `${number(Math.round(target * eased))}${suffix}`;
      if (progress < 1) requestAnimationFrame(update);
    };
    text.textContent = `0${suffix}`;
    requestAnimationFrame(update);
  });
}

/**
 * The border picker: the profile photo in the chosen border on top, then every border to choose from, each drawn
 * around the same photo, so what is picked is what the profile will show.
 * @param {UserDetail} user @param {string[]} years @param {string | null} newestYear @param {number | null} newestStyle
 */
function openBorderCollection(user, years, newestYear, newestStyle) {
  document.querySelector("dialog.border-dialog")?.remove();
  const place = user.country ? countryName(user.country) : "your country";
  // What is saved now, as the value of its choice: "default", "" for the newest one, or a year.
  const saved = user.border_year === "default" || (user.border_year === null && years.length === 0) ? "default" : user.border_year ?? "";
  const givenNote = (/** @type {string} */ year) => {
    const terms = user.gifts.find(({ gift }) => gift === GIVEN_BORDER + year);
    return [terms?.reason ?? "Given to you by TopContributor", terms?.until && untilText(terms.until)].filter(Boolean).join(" · ");
  };
  /** @param {string} value */
  const describe = (value) =>
    value === "default"
      ? { title: "Default", note: "A simple outline.", year: undefined, style: undefined }
      : value === ""
        ? { title: `Newest · ${newestYear}`, note: "Changes by itself when you get a newer one.", year: newestYear ?? undefined, style: newestStyle ?? undefined }
        : {
              ...(wonYear(user, value)
                ? { title: `Yearly #1 · ${value}`, note: `For ending ${value} first in ${place}.` }
                : value === user.claim_border
                  ? { title: `Claimed in ${value}`, note: `For claiming your profile in ${value}.` }
                  : { title: `Given · ${value}`, note: givenNote(value) }),
              year: value,
              style: Number(value) % 12,
            };

  const previewTitle = h("b", { id: "border-dialog-choice" });
  const previewNote = h("small", {});
  const preview = h("span", { class: "border-hero-photo" });
  const save = /** @type {HTMLButtonElement} */ (h("button", { class: "btn primary", disabled: true }, "Save border"));
  /** @param {string} value */
  const show = (value) => {
    const { title, note, year, style } = describe(value);
    previewTitle.textContent = title;
    previewNote.textContent = note;
    preview.replaceChildren(ringed(user, year, style, 96));
    save.disabled = value === saved;
    save.textContent = value === saved ? "Saved" : "Save border";
  };

  /** @param {string} value */
  const choice = (value) => {
    const { title, year, style } = describe(value);
    const input = h("input", { type: "radio", name: "border_year", value, checked: value === saved, onchange: () => show(value) });
    return h("label", { class: "border-choice" }, input, ringed(user, year, style, 52), h("b", {}, value === "" ? "Newest" : value === "default" ? title : year), value === saved && h("small", {}, "In use"));
  };
  const group = (/** @type {string} */ heading, /** @type {Child[]} */ ...items) => h("div", { class: "border-group" }, h("h3", {}, heading), h("div", { class: "border-grid" }, ...items));

  const dialog = h("dialog", {
    class: "border-dialog",
    "aria-labelledby": "border-dialog-title",
    onclick: (/** @type {MouseEvent} */ event) => { if (event.target === dialog) dialog.close(); },
    onclose: () => dialog.remove(),
  },
    h("form", { method: "post", action: "/claim/border" },
      h("header", { class: "border-hero" },
        preview,
        h("div", {}, h("h2", { id: "border-dialog-title" }, "Profile border"), previewTitle, previewNote),
        h("button", { type: "button", class: "border-dialog-close", "aria-label": "Close", onclick: () => dialog.close() }, icon("close"))),
      h("fieldset", { class: "border-collection", "aria-describedby": "border-dialog-choice" },
        h("legend", { class: "sr" }, "Choose a profile border"),
        group("Standard", choice("default"), years.length > 0 && choice("")),
        years.length > 0
          ? group(`Your borders · ${years.length}`, ...years.map((year) => choice(year)))
          : group("Earned", h("div", { class: "border-locked" },
              h("span", { class: "border-preview default-border", "aria-hidden": "true" }, icon("crown")),
              h("span", {}, h("b", {}, "Yearly #1 borders"), h("small", {}, `End a year first in ${place} to unlock one in its own color.`))))),
      h("div", { class: "actions" },
        h("button", { type: "button", class: "btn", onclick: () => dialog.close() }, "Cancel"),
        save)));
  show(saved);
  document.getElementById("main")?.append(dialog);
  dialog.showModal();
}

/** Opens an achievement with its summary and full timeline, like GitHub's. @param {UserDetail} user @param {import("./shared.js").Badge} badge */
function openBadge(user, badge) {
  document.querySelector("dialog.badge-dialog")?.remove();
  const { tier, summary, unlocked, history } = badgeDetail(user, badge);
  const hash = `#badge-${badge.id}`;
  let timer = 0;
  const shareIcon = h("span", {}, icon("share"));
  const share = h("button", {
    type: "button",
    class: "badge-share",
    "aria-label": "Copy link to this achievement",
    title: "Copy link",
    onclick: async () => {
      await navigator.clipboard?.writeText(`${location.origin}${userPath(user.login)}${hash}`).catch(() => {});
      clearTimeout(timer);
      share.classList.add("copied");
      share.setAttribute("aria-label", "Link copied");
      shareIcon.replaceChildren(icon("check"));
      timer = window.setTimeout(() => {
        share.classList.remove("copied");
        share.setAttribute("aria-label", "Copy link to this achievement");
        shareIcon.replaceChildren(icon("share"));
      }, 1600);
    },
  }, shareIcon);
  const dialog = h("dialog", {
    class: `badge-dialog ${badge.metal}`,
    "aria-labelledby": "badge-dialog-title",
    onclick: (/** @type {MouseEvent} */ event) => { if (event.target === dialog) dialog.close(); },
    onclose: () => {
      clearTimeout(timer);
      dialog.remove();
      if (location.hash === hash) window.history.replaceState(null, "", location.pathname + location.search);
    },
  },
    h("div", { class: "badge-hero" },
      h("span", { class: "badge-tier" }, tier),
      h("button", { type: "button", class: "badge-close", "aria-label": "Close", onclick: () => dialog.close() }, icon("close")),
      h("span", { class: "trophy", "aria-hidden": "true" }, h("i", {}, icon(badge.icon)))),
    h("div", { class: "badge-body" },
      h("div", { class: "badge-head" },
        h("h2", { id: "badge-dialog-title", class: "badge-name" }, h("b", {}, badge.name), badgeTimes(badge.times)),
        share),
      h("p", { class: "badge-about" }, summary),
      badge.next && h("progress", { class: "badge-progress", value: badge.next.share, max: 1, "aria-label": "Progress to the next level" }),
      h("div", { class: "badge-history" },
        h("h3", {}, "History"),
        h("ol", { class: "badge-timeline" },
          h("li", { class: "lead" },
            h("span", { class: "mark", "aria-hidden": "true" }, icon("award")),
            h("span", {}, h("b", {}, unlocked.lead), ` · ${unlocked.note}`)),
          history.map((item) => h("li", { class: item.done ? "done" : "locked" },
            h("span", { class: "mark", "aria-hidden": "true" }, h("i")),
            h("span", {}, h("b", {}, item.label), ` · ${item.note}`)))))));
  document.getElementById("main")?.append(dialog);
  if (location.hash !== hash) window.history.replaceState(null, "", location.pathname + location.search + hash);
  dialog.showModal();
}

/** The icon of someone's website, which turns into a chain when pointed at, see style.css. Until it's there, or if there is none, it's the chain. @param {string} login */
function siteIcon(login) {
  const swap = h("span", { class: "swap" }, icon("link"));
  const image = h("img", { class: "site", alt: "", width: 18, height: 18 });
  image.onload = () => swap.append(image);
  image.src = siteIconPath(login);
  return swap;
}

/**
 * A column for each year or month, oldest first. Pointing at one shows its count; the table is for screen readers.
 * @param {string} title
 * @param {{ label: string, name: string, count: number }[]} rows
 */
function chart(title, rows) {
  const most = Math.max(0, ...rows.map(({ count }) => count));
  if (!most) return h("section", { class: "card" }, h("h2", {}, title), h("p", { class: "note" }, "No contributions yet."));
  const readout = h("p", { class: "note" });
  /** @param {{ name: string, count: number }} row */
  const show = ({ name, count }, before = "") => readout.replaceChildren(`${before}${name} `, h("b", {}, number(count)));
  const best = rows.find(({ count }) => count === most) ?? rows[0];
  const rest = () => show(best, "Most in ");
  rest();
  const columns = rows.map((row, i) => {
    const fill = h("i");
    fill.style.height = `${(row.count / most) * 100}%`;
    // Every other label goes where they don't all fit, counted from the latest.
    return h("div", { class: `column${row === best ? " best" : ""}${(rows.length - 1 - i) % 2 ? " odd" : ""}`, onpointerover: () => show(row) }, h("span", {}, fill), h("small", {}, row.label));
  });
  return h("section", { class: "card" },
    h("div", { class: "card-top" }, h("h2", {}, title), readout),
    h("div", { class: `chart${rows.length > 14 ? " dense" : ""}`, "aria-hidden": "true", onpointerleave: rest }, columns),
    // A table can't be made small itself, so the box around it hides it.
    h("div", { class: "sr" },
      h("table", {},
        h("caption", {}, title),
        h("thead", {}, h("tr", {}, h("th", { scope: "col" }, title.replace("By ", "")), h("th", { scope: "col" }, "Contributions"))),
        h("tbody", {}, rows.map(({ name, count }) => h("tr", {}, h("td", {}, name), h("td", {}, number(count))))))));
}
