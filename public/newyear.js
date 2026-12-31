import { h, icon, s } from "./dom.js";
import { NEW_YEAR, timeLeft } from "./shared.js";

/** The popup for the new year. app.js only loads this in the days around it. After that, this file and newyear.css can go. */

/** What the visitor has closed: "countdown", or "party" for the one after midnight. */
const KEY = "new-year";
/** People are in the middle of something there. */
const BUSY = /^\/(claim|subscribe|unsubscribe)/;
const COLORS = ["#ffd566", "#55cfff", "#ff8fb1", "#ffffff", "#b69cff", "#ff9a5c"];

export async function newYear() {
  const party = () => Date.now() >= NEW_YEAR.at;
  // Midnight comes for those who closed the countdown too, if the page is still open.
  if (!party()) setTimeout(() => !document.querySelector(".new-year[open]") && open(), NEW_YEAR.at - Date.now());
  await open();

  async function open() {
    const closed = recall();
    if (closed === "party" || (closed && !party())) return;
    await style();
    if (BUSY.test(location.pathname) || document.querySelector("dialog[open]") || document.activeElement?.matches("input, textarea")) return;
    show();
  }
}

function show() {
  /** @type {number | undefined} */
  let timer;
  let stop = () => {};
  const canvas = h("canvas", { "aria-hidden": "true" });
  const heading = h("h2", { id: "new-year-title" }, "Countdown to 2027");
  const said = h("p", { class: "said", role: "status" });
  const tiles = /** @type {const} */ (["days", "hours", "minutes", "seconds"]).map((unit) => {
    const value = h("b", {}, "00");
    return { unit, value, tile: h("div", {}, value, h("small", {}, unit)) };
  });
  // The last digit rolls over at midnight.
  const year = h("p", { class: "year", role: "img", "aria-label": "2026 to 2027" }, "202", h("span", {}, h("i", {}, "6"), h("i", {}, "7")));
  const clock = h("div", { class: "clock", role: "timer", "aria-label": "Time left" }, tiles.map(({ tile }) => tile));
  const button = h("button", { type: "button", class: "btn primary", onclick: () => (dialog.classList.contains("party") && !still() ? fire() : dialog.close()) }, "See you at midnight");
  const dialog = h("dialog", { class: "new-year", "aria-labelledby": "new-year-title", onclick: outside, onclose: closed },
    canvas,
    skyline(),
    h("button", { type: "button", class: "close", "aria-label": "Close", onclick: () => dialog.close() }, icon("close")),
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
      value.textContent = String(left[unit]).padStart(2, "0");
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
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close();
  }
  function closed() {
    clearTimeout(timer);
    stop();
    try {
      localStorage.setItem(KEY, dialog.classList.contains("party") ? "party" : "countdown");
    } catch {
      // Storage can be off. It then shows again on the next visit.
    }
    dialog.remove();
  }

  // For those elsewhere, when it is.
  const at = new Date(NEW_YEAR.at);
  if (at.getTimezoneOffset() !== -420) said.textContent = `Midnight there is ${at.toLocaleString("en-GB", { hour: "2-digit", minute: "2-digit", day: "numeric", month: "long" }).replace(/^(.*?),? (?:at )?(\d\d:\d\d)$/, "$2 on $1")} where you are.`;
  document.body.append(dialog);
  dialog.showModal();
  button.focus({ preventScroll: true });
  tick();
}

/** Angkor Wat at night: its five towers, over the galleries. */
function skyline() {
  /** @param {number} x @param {number} w @param {number} tall */
  const tower = (x, w, tall) => {
    const top = 90 - tall;
    const neck = 90 - tall * 0.5;
    return `M${x - w} 90V${neck}C${x - w} ${neck - tall * 0.25} ${x - w * 0.3} ${top + tall * 0.14} ${x} ${top}C${x + w * 0.3} ${top + tall * 0.14} ${x + w} ${neck - tall * 0.25} ${x + w} ${neck}V90Z`;
  };
  const wall = "M-60 90V80H70V74H110V68H290V74H330V80H460V90Z";
  return s("svg", { class: "skyline", viewBox: "0 0 400 90", preserveAspectRatio: "xMidYMax slice", "aria-hidden": "true" },
    s("path", { d: [wall, tower(200, 17, 82), tower(152, 13, 62), tower(248, 13, 62), tower(100, 11, 46), tower(300, 11, 46)].join("") }));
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
