import { calendar } from "./calendar.js";
import { api, avatar, badgeTimes, claimedMark, flag, h, icon, kpi, roleBadge } from "./dom.js";
import { rankChart } from "./ranks.js";
import { readme } from "./readme.js";
import { badgeDetail, CLAIM_TEXT, listPath, medalCount, missingUser, number, plural, README_BUTTON, README_CRUMB, readmePath, readmePageView, SITE, siteIconPath, userPath, userView } from "./shared.js";

/**
 * @import { UserDetail } from "../src/api"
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
  return draw(user);
}

/** @param {string} login @param {OpenAdd} openAdd */
export const profile = (login, openAdd) => about(login, openAdd, (user) => profileOf(user, user.profile_owner === true));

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

/** @param {UserDetail} user @param {boolean} profileOwner @returns {Page} */
function profileOf(user, profileOwner) {
  const params = new URLSearchParams(location.search);
  const { name, place, title, description, path, website, active, streak, years, months, badges, crown, yearlyBorder, yearlyStyle, yearlyBorderYears, borderFeedback, ...text } = userView(user, params);
  const year = calendar(user.days);
  const facts = /** @type {[IconName, Child][]} */ ([
    user.company && ["company", user.company],
    user.location && ["pin", user.location],
    text.countryRank && ["globe", h("a", { href: listPath({ country: user.country }) }, text.countryRank)],
    ["people", text.followers],
    ["repos", text.repos],
    ["joined", h("span", {}, "Joined ", h("time", { datetime: user.joined_at }, text.joined))],
  ].filter(Boolean));
  const photo = avatar(user.avatar_url, 128, { alt: name, eager: true });
  const github = `https://github.com/${user.login}`;

  return {
    title,
    description,
    path,
    ready() {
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
              ...(yearlyBorder ? { "data-year": yearlyBorder, "data-style": yearlyStyle, title: `Country Yearly #1 · ${yearlyBorder}` } : {}),
            }, photo, icon("crown"))
            : photo,
          h("div", { class: "name" }, h("h1", {}, name), claimedMark(user), roleBadge(user.role)),
          h("p", { class: "handle" }, `@${user.login}`),
          user.bio && h("p", { class: "bio" }, user.bio),
          h("p", { class: "actions" },
            h("a", { class: "btn outline visit", href: github, rel: "noopener" }, h("span", { class: "swap" }, icon("github")), h("span", { class: "label" }, "GitHub")),
            website && h("a", { class: "btn outline visit", href: website, rel: "noopener nofollow ugc" }, siteIcon(user.login), h("span", { class: "label" }, "Website"))),
          h("ul", { class: "facts" },
            facts.map((fact) => h("li", {}, icon(fact[0]), fact[1])),
            h("li", {}, active > 0 ? h("i", { class: "live-dot", "aria-hidden": "true" }) : icon("joined"), text.activity)),
          h("div", { class: "own" },
            h("p", { class: "mine" }, "Is this you? ", h("a", { href: "/claim" }, user.claimed ? "Manage your profile" : "Claim this profile")),
            h("a", { class: "btn outline generate", href: readmePath(user.login) }, icon("repos"), README_BUTTON)),
          profileOwner && h("section", { class: "profile-border-settings" },
            h("div", {}, h("h2", {}, "Profile border"), h("p", { class: "note" }, CLAIM_TEXT.border)),
            borderFeedback && h("p", { class: borderFeedback.type, role: borderFeedback.type === "error" ? "alert" : "status" }, borderFeedback.text),
            h("button", {
              type: "button",
              class: "btn outline",
              "aria-haspopup": "dialog",
              onclick: () => openBorderCollection(user, yearlyBorderYears, yearlyBorder, yearlyStyle),
            }, "Edit border"))),
        h("div", { class: "work" },
          h("dl", { class: "kpis" },
            user.periods.map((place) => kpi(place, user.tracked)),
            h("div", { class: `kpi${streak ? " accent" : ""}` },
              h("dt", {}, "Current streak"),
              h("dd", {}, plural(streak, "day"), streak > 0 && icon("flame")),
              h("dd", { class: "note" }, "Days in a row"))),
          user.missing_years > 0 && h("p", { class: "note" }, `The total will go up: ${plural(user.missing_years, "earlier year")} still to be counted.`),
          badges.length > 0 && h("section", { class: "card" },
            h("div", { class: "card-top" }, h("h2", {}, "Achievements"), h("p", { class: "note" }, medalCount(badges))),
            h("ul", { class: "earned" }, badges.map((badge) =>
              h("li", { class: `${badge.metal}${badge.id === "project-contributor" || badge.id === "sponsor" ? " special-medal" : ""}` },
                h("button", { type: "button", class: "badge-open", "aria-haspopup": "dialog", onclick: () => openBadge(user, badge) },
                  h("span", { class: "trophy", "aria-hidden": "true" }, h("i", {}, icon(badge.icon))),
                  h("span", { class: "badge-name" }, h("b", {}, badge.name), badgeTimes(badge.times)),
                  h("small", {}, badge.note)))))),
          h("section", { class: "panel", "aria-label": "Daily contributions" }, year.node),
          rankChart(user.history),
          h("div", { class: "columns" },
            chart("By year", years),
            chart("By month", months)),
          h("section", { class: "card words" }, h("h2", {}, text.about.heading), text.about.text.map((line) => h("p", {}, line))),
          user.nearby.users.length > 0 && h("section", { class: "card near" },
            h("div", { class: "card-top" }, h("h2", {}, text.nearby), h("p", { class: "note" }, "Contributions in the past year")),
            h("ul", {}, user.nearby.users.map((other) =>
              h("li", {}, h("a", { href: userPath(other.login) },
                avatar(other.avatar_url, 36),
                h("span", {}, h("b", {}, other.name ?? other.login), h("small", {}, `Rank ${number(other.rank)} · ${number(other.count)}`))))))),
          h("p", { class: "updated" }, "Updated ", h("time", { datetime: new Date(user.refreshed_at).toISOString() }, new Date(user.refreshed_at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" }))))),
    ],
  };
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

/** @param {UserDetail} user @param {string[]} years @param {string | null} newestYear @param {number | null} newestStyle */
function openBorderCollection(user, years, newestYear, newestStyle) {
  document.querySelector("dialog.border-dialog")?.remove();
  const isDefault = user.border_year === "default" || (user.border_year === null && years.length === 0);
  const activeYear = isDefault ? null : user.border_year ?? newestYear;
  const activeStyle = isDefault ? null : user.border_year === null ? newestStyle : Number(user.border_year) % 12;
  const previewTitle = h("b", {}, isDefault ? "Default border" : user.border_year === null ? `Newest win · ${activeYear}` : `Yearly #1 · ${activeYear}`);
  const previewRing = h("span", {
    class: isDefault ? "border-live-preview default-border" : "ring yearly-winner border-preview border-live-preview",
    "data-year": activeYear,
    "data-style": activeStyle,
    "aria-hidden": "true",
  }, avatar(user.avatar_url, 76, { alt: "" }));
  const previewNote = h("small", {}, isDefault ? "Simple profile outline." : user.border_year === null ? "Automatically follows your newest win." : "Country Yearly #1 border.");
  const dialog = h("dialog", {
    class: "border-dialog",
    "aria-labelledby": "border-dialog-title",
    onclick: (/** @type {MouseEvent} */ event) => { if (event.target === dialog) dialog.close(); },
    onclose: () => dialog.remove(),
  },
    h("div", { class: "border-dialog-head" },
      h("div", {},
        h("h2", { id: "border-dialog-title" }, "Border collection"),
        h("p", {}, "Choose the default, follow your newest win, or use an earned border.")),
      h("button", { type: "button", class: "border-dialog-close", "aria-label": "Close", onclick: () => dialog.close() }, icon("close"))),
    h("form", { method: "post", action: "/claim/border" },
      h("div", { class: "border-dialog-layout" },
      h("nav", { class: "border-sidebar", "aria-label": "Border categories" },
        h("span", { class: "border-sidebar-title" }, "Collection"),
        borderCategory("All", "all", years.length + (years.length ? 1 : 0) + 1, true),
        borderCategory("Default", "default", 1),
        years.length > 0 && borderCategory("Automatic", "automatic", 1),
        years.length > 0 && borderCategory("Yearly #1", "yearly", years.length)),
      h("fieldset", { class: "border-collection" },
        h("legend", { class: "sr" }, "Choose a profile border"),
        borderChoice("default", "Default", "Simple profile outline", undefined, undefined, isDefault, "default"),
        years.length > 0 && borderChoice("", "Newest win", "Automatically use your latest win", newestYear ?? years.at(-1), newestStyle ?? Number(years.at(-1)) % 12, user.border_year === null, "automatic"),
        years.map((year) => borderChoice(year, `Yearly #1 · ${year}`, "Country winner", year, Number(year) % 12, user.border_year === year, "yearly"))),
      h("div", { class: "border-live" }, previewRing, h("span", {}, "Selected border", previewTitle, previewNote))),
      h("div", { class: "actions" },
        h("button", { type: "button", class: "btn", onclick: () => dialog.close() }, "Cancel"),
        h("button", { class: "btn primary" }, "Save border"))));
  const choices = /** @type {HTMLLabelElement[]} */ ([...dialog.querySelectorAll(".border-choice")]);
  /** @param {HTMLInputElement} selected */
  const updatePreview = (selected) => {
    if (selected.value === "default") {
      previewTitle.textContent = "Default border";
      previewNote.textContent = "Simple profile outline.";
      previewRing.className = "border-live-preview default-border";
      previewRing.removeAttribute("data-year");
      previewRing.removeAttribute("data-style");
      return;
    }
    previewTitle.textContent = selected.value ? `Yearly #1 · ${selected.value}` : `Newest win · ${selected.dataset.year}`;
    previewNote.textContent = selected.value ? "Country Yearly #1 border." : "Automatically follows your newest win.";
    previewRing.className = "ring yearly-winner border-preview border-live-preview";
    previewRing.setAttribute("data-year", selected.dataset.year ?? "");
    previewRing.setAttribute("data-style", selected.dataset.style ?? "");
  };
  dialog.querySelectorAll('input[name="border_year"]').forEach((input) => {
    input.addEventListener("change", () => updatePreview(/** @type {HTMLInputElement} */ (input)));
  });
  dialog.querySelectorAll("[data-border-filter]").forEach((button) => {
    button.addEventListener("click", () => {
      const filter = /** @type {HTMLButtonElement} */ (button).dataset.borderFilter;
      dialog.querySelectorAll("[data-border-filter]").forEach((item) => item.setAttribute("aria-pressed", String(item === button)));
      for (const choice of choices) choice.hidden = filter !== "all" && choice.dataset.category !== filter;
      const checked = /** @type {HTMLInputElement | null} */ (dialog.querySelector('input[name="border_year"]:checked'));
      if (checked?.closest("label")?.hidden) {
        const firstVisible = /** @type {HTMLInputElement | undefined} */ (choices.find((choice) => !choice.hidden)?.querySelector('input[name="border_year"]') ?? undefined);
        if (firstVisible) {
          firstVisible.checked = true;
          updatePreview(firstVisible);
        }
      }
    });
  });
  document.getElementById("main")?.append(dialog);
  dialog.showModal();
}

/** @param {string} title @param {string} filter @param {number} count @param {boolean} [active] */
function borderCategory(title, filter, count, active = false) {
  return h("button", { type: "button", "data-border-filter": filter, "aria-pressed": active },
    h("span", {}, title), h("small", {}, String(count)));
}

/** @param {string} value @param {string} title @param {string} note @param {string | undefined} year @param {number | undefined} style @param {boolean} checked @param {"default" | "automatic" | "yearly"} category */
function borderChoice(value, title, note, year, style, checked, category) {
  return h("label", { class: "border-choice", "data-category": category },
    h("input", { type: "radio", name: "border_year", value, checked, "data-year": year, "data-style": style }),
    h("span", { class: `border-preview${category === "default" ? " default-border" : " ring yearly-winner"}`, "data-year": year, "data-style": style, "aria-hidden": "true" },
      h("span", { class: "border-preview-center" }, "1")),
    h("span", { class: "border-choice-copy" }, h("b", {}, title), h("small", {}, note)));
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
