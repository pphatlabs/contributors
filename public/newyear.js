import { h, icon } from "./dom.js";
import { NEW_YEAR, timeLeft } from "./shared.js";

/** The popup for the new year. app.js only loads this in the days around it. After that, this file and newyear.css can go. */

/** What the visitor has closed: the "countdown", the "party" after midnight, or the dock too, so "all" of it. */
const KEY = "new-year";
/** People are in the middle of something there. */
const BUSY = /^\/(claim|subscribe|unsubscribe)/;
const COLORS = ["#ffd566", "#55cfff", "#ff8fb1", "#ffffff", "#b69cff", "#ff9a5c"];

const party = () => Date.now() >= NEW_YEAR.at;

export async function newYear() {
  if (recall() === "all") return;
  await style();
  // Midnight comes for those who closed the countdown too, if the page is still open.
  if (!party()) setTimeout(() => !document.querySelector(".new-year[open]") && open(), NEW_YEAR.at - Date.now());
  open();
}

function open() {
  const closed = recall();
  if (closed === "all") return;
  const seen = closed === "party" || (closed && !party());
  const busy = BUSY.test(location.pathname) || document.querySelector("dialog[open]") || document.activeElement?.matches("input, textarea");
  if (seen || busy) dock();
  else show();
}

/**
 * A number whose digits roll up as they change, each by itself. Two digits, or more.
 * @returns {{ node: HTMLElement, set: (value: number) => void }}
 */
function rolling() {
  const node = h("span", { class: "digits" });
  /** @param {number} value */
  function set(value) {
    const text = String(value).padStart(2, "0");
    while (node.children.length > text.length) node.lastElementChild?.remove();
    [...text].forEach((digit, i) => {
      const cell = node.children[i];
      if (!cell) return node.append(h("span", {}, h("i", {}, digit)));
      const old = /** @type {HTMLElement} */ (cell.lastElementChild);
      if (old.textContent === digit) return;
      const next = h("i", {}, digit);
      // Only the latest two, however late a browser is in the background.
      cell.replaceChildren(old, next);
      if (still() || !node.isConnected) return old.remove();
      const timing = { duration: 420, easing: "cubic-bezier(0.65, 0, 0.35, 1)" };
      next.animate({ translate: ["0 100%", "0 0"], opacity: [0, 1] }, timing);
      old.animate({ translate: ["0 0", "0 -100%"], opacity: [1, 0] }, timing).onfinish = () => old.remove();
    });
  }
  return { node, set };
}

/** What stays of the popup once it's closed: a small bar at the top of every page, which opens it again. */
function dock() {
  document.querySelector(".dock")?.remove();
  /** @type {number | undefined} */
  let timer;
  const words = h("span");
  const [days, hours, minutes, seconds] = [h("span"), rolling(), rolling(), rolling()];
  const time = h("b", {}, days, hours.node, ":", minutes.node, ":", seconds.node);
  const opens = h("button", { type: "button", class: "open", onclick: () => morph(bar, () => (leave(), show())) }, h("i", { "aria-hidden": "true" }, "2027"), words, time);
  const bar = h("aside", { class: "dock", "aria-label": "New year" },
    opens,
    h("button", { type: "button", class: "away", "aria-label": "Hide the countdown", title: "Hide", onclick: () => (leave(), keep("all")) }, icon("close")));
  function leave() {
    clearTimeout(timer);
    removeEventListener("scroll", place);
    bar.remove();
  }
  /** At the top, or under the leaderboard's menu once that has scrolled up to it. */
  function place() {
    const toolbar = document.querySelector(".toolbar");
    // On a phone only the periods stick, and the toolbar has no box.
    const menu = (toolbar?.getClientRects().length ? toolbar : toolbar?.querySelector(".pills"))?.getBoundingClientRect();
    bar.style.top = menu && menu.top < 60 ? `${Math.max(menu.bottom, 0) + 8}px` : "";
  }
  function tick() {
    // Midnight took its place with the popup, or with a new dock.
    if (timer !== undefined && !bar.isConnected) return leave();
    // The page also moves without a scroll, as when a board loads.
    place();
    const left = timeLeft(NEW_YEAR.at - Date.now());
    words.textContent = left ? "starts in" : "Happy New Year!";
    // Not the numbers, which change while they are read out. The popup has them.
    opens.setAttribute("aria-label", left ? "2027 starts soon. Open the countdown" : "Happy New Year 2027! Open the fireworks");
    time.hidden = !left;
    if (!left) return;
    days.textContent = left.days ? `${left.days}d ` : "";
    hours.set(left.hours);
    minutes.set(left.minutes);
    seconds.set(left.seconds);
    timer = setTimeout(tick, (NEW_YEAR.at - Date.now()) % 1000 || 1000);
  }
  tick();
  // First on the page, as it is for the eye.
  document.querySelector(".skip")?.after(bar);
  addEventListener("scroll", place, { passive: true });
  return bar;
}

/**
 * The popup shrinks to the dock, and grows out of it, where the browser can do that.
 * @param {HTMLElement} from @param {() => HTMLElement} change Puts the other one in its place.
 */
function morph(from, change) {
  if (still() || !document.startViewTransition) return void change();
  /** @type {HTMLElement | undefined} */
  let to;
  const root = document.documentElement;
  root.classList.toggle("docking", from.matches(".new-year"));
  from.style.setProperty("view-transition-name", "new-year");
  const run = document.startViewTransition(() => {
    to = change();
    from.style.removeProperty("view-transition-name");
    // For good, or it would still come in by itself afterwards.
    to.classList.add("morphed");
    to.style.setProperty("view-transition-name", "new-year");
  });
  // Skipped, as in a hidden tab. The change is still made.
  run.ready.catch(() => {});
  run.finished.finally(() => to?.style.removeProperty("view-transition-name"));
}

function show() {
  document.querySelector(".dock")?.remove();
  /** @type {number | undefined} */
  let timer;
  let stop = () => {};
  const canvas = h("canvas", { "aria-hidden": "true" });
  const heading = h("h2", { id: "new-year-title" }, "Countdown to 2027");
  const said = h("p", { class: "said", role: "status" });
  const tiles = /** @type {const} */ (["days", "hours", "minutes", "seconds"]).map((unit) => {
    const value = rolling();
    return { unit, value, tile: h("div", {}, h("b", {}, value.node), h("small", {}, unit)) };
  });
  // The last digit rolls over at midnight.
  const year = h("p", { class: "year", role: "img", "aria-label": "2026 to 2027" }, "202", h("span", {}, h("i", {}, "6"), h("i", {}, "7")));
  const clock = h("div", { class: "clock", role: "timer", "aria-label": "Time left" }, tiles.map(({ tile }) => tile));
  const button = h("button", { type: "button", class: "btn primary", onclick: () => (dialog.classList.contains("party") && !still() ? fire() : shrink()) }, "See you at midnight");
  const dialog = h("dialog", { class: "new-year", "aria-labelledby": "new-year-title", onclick: outside, oncancel: (/** @type {Event} */ event) => (event.preventDefault(), shrink()), onclose: () => void closed() },
    canvas,
    // By Gabriele Spalla, public domain: https://commons.wikimedia.org/wiki/File:DSC_1038_00001_-_Flickr_-_Gabriele_Spalla.jpg
    h("img", { class: "temple", src: "/angkor-wat.webp", alt: "Angkor Wat at sunrise", width: "1000", height: "790" }),
    // Not a cross: it shrinks to the dock.
    h("button", { type: "button", class: "close", "aria-label": "Minimize", title: "Minimize", onclick: shrink }, icon("minimize")),
    heading,
    year,
    clock,
    said,
    h("p", { class: "place" }, icon("pin"), h("span", {}, h("b", {}, NEW_YEAR.place), ` ${NEW_YEAR.coordinates}`), h("span", {}, "UTC+7")),
    button);

  function tick() {
    const left = timeLeft(NEW_YEAR.at - Date.now());
    if (!left) return celebrate();
    for (const { unit, value, tile } of tiles) {
      value.set(left[unit]);
      if (unit === "days") tile.hidden = !left.days;
    }
    clock.classList.toggle("last", left.total <= 10);
    // On the second, so that it doesn't drift.
    timer = setTimeout(tick, (NEW_YEAR.at - Date.now()) % 1000 || 1000);
  }
  function celebrate() {
    dialog.classList.add("party");
    heading.textContent = "Happy New Year!";
    clock.hidden = true;
    said.replaceChildren(h("span", { lang: "km" }, "សួស្តីឆ្នាំថ្មី ២០២៧"), " Thank you for building with us.");
    year.setAttribute("aria-label", "2027");
    button.textContent = still() ? "Close" : "More fireworks";
    fire();
  }
  function fire() {
    stop();
    if (!still()) stop = fireworks(canvas);
  }
  /** @param {MouseEvent} event */
  function outside(event) {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) shrink();
  }
  function shrink() {
    morph(dialog, closed);
  }
  /** Also when the browser closes it by itself. @returns {HTMLElement} */
  function closed() {
    const there = /** @type {HTMLElement | null} */ (document.querySelector(".dock"));
    if (!dialog.isConnected && there) return there;
    clearTimeout(timer);
    stop();
    keep(dialog.classList.contains("party") ? "party" : "countdown");
    dialog.close();
    dialog.remove();
    return dock();
  }

  // For those elsewhere, when it is.
  const at = new Date(NEW_YEAR.at);
  if (at.getTimezoneOffset() !== -420) said.textContent = `Midnight there is ${at.toLocaleString("en-GB", { hour: "2-digit", minute: "2-digit", day: "numeric", month: "long" }).replace(/^(.*?),? (?:at )?(\d\d:\d\d)$/, "$2 on $1")} where you are.`;
  document.body.append(dialog);
  dialog.showModal();
  button.focus({ preventScroll: true });
  tick();
  return dialog;
}

/** Rockets for a few seconds, over the whole window but behind the words. @param {HTMLCanvasElement} canvas @returns {() => void} Stops them. */
function fireworks(canvas) {
  const draw = /** @type {CanvasRenderingContext2D} */ (canvas.getContext("2d"));
  const scale = Math.min(devicePixelRatio, 2);
  canvas.width = innerWidth * scale;
  canvas.height = innerHeight * scale;
  draw.scale(scale, scale);
  /** @type {{ x: number, y: number, dx: number, dy: number, life: number, fade: number, color: string }[]} */
  let sparks = [];
  const start = performance.now();
  let [last, next, frame] = [start, start, 0];
  const burst = () => {
    const [x, y] = [innerWidth * (0.12 + Math.random() * 0.76), innerHeight * (0.1 + Math.random() * 0.4)];
    const color = COLORS[Math.floor(Math.random() * COLORS.length)];
    const speed = 110 + Math.random() * 130;
    for (let i = 0; i < 70; i++) {
      const angle = (i / 70) * Math.PI * 2;
      const push = speed * (0.35 + Math.random() * 0.65);
      sparks.push({ x, y, dx: Math.cos(angle) * push, dy: Math.sin(angle) * push, life: 1, fade: 0.5 + Math.random() * 0.4, color: Math.random() < 0.2 ? "#ffffff" : color });
    }
  };
  /** @param {number} now */
  function step(now) {
    const passed = Math.min((now - last) / 1000, 0.05);
    last = now;
    if (now >= next && now - start < 7000) {
      burst();
      next = now + 180 + Math.random() * 380;
    }
    draw.clearRect(0, 0, innerWidth, innerHeight);
    draw.lineCap = "round";
    draw.lineWidth = 2;
    sparks = sparks.filter((one) => (one.life -= one.fade * passed) > 0);
    for (const one of sparks) {
      one.dx *= 1 - 1.3 * passed;
      one.dy = one.dy * (1 - 1.3 * passed) + 70 * passed;
      one.x += one.dx * passed;
      one.y += one.dy * passed;
      draw.globalAlpha = one.life;
      draw.strokeStyle = one.color;
      draw.beginPath();
      draw.moveTo(one.x, one.y);
      draw.lineTo(one.x - one.dx * 0.06, one.y - one.dy * 0.06);
      draw.stroke();
    }
    if (sparks.length || now - start < 7000) frame = requestAnimationFrame(step);
  }
  frame = requestAnimationFrame(step);
  return () => {
    cancelAnimationFrame(frame);
    draw.clearRect(0, 0, innerWidth, innerHeight);
  };
}

const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** @param {"countdown" | "party" | "all"} closed */
function keep(closed) {
  try {
    localStorage.setItem(KEY, closed);
  } catch {
    // Storage can be off. It then shows again on the next visit.
  }
}

function recall() {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

/** Its own file, as nobody needs it for the rest of the year. */
function style() {
  if (document.querySelector('link[href="/newyear.css"]')) return;
  return new Promise((resolve, reject) => document.head.append(h("link", { rel: "stylesheet", href: "/newyear.css", onload: resolve, onerror: reject })));
}
