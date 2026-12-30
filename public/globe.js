import land from "./land.js";

const RAD = Math.PI / 180;
const TILT = -18 * RAD; // Only the top half shows, so the north leans away and the tropics come into view.
const LIFT = 30 * RAD; // how far above the middle a chosen country is held
const SPEED = 5 * RAD; // per second
const still = matchMedia("(prefers-reduced-motion: reduce)");

/** @typedef {[x: number, y: number, z: number]} Point On a ball of radius 1. */

/** @param {number} lat @param {number} lon @returns {Point} */
const point = (lat, lon) => [Math.cos(lat * RAD) * Math.sin(lon * RAD), Math.sin(lat * RAD), Math.cos(lat * RAD) * Math.cos(lon * RAD)];
/** The dots of each country, and its middle. @type {Map<string, { dots: Point[], middle: Point }>} */
const countries = new Map(
  Object.entries(land).map(([code, flat]) => {
    /** @type {Point[]} */
    const dots = [];
    for (let i = 0; i < flat.length; i += 2) dots.push(point(flat[i], flat[i + 1]));
    const [x, y, z] = [0, 1, 2].map((axis) => dots.reduce((sum, dot) => sum + dot[axis], 0) / dots.length);
    const length = Math.hypot(x, y, z) || 1;
    return [code, { dots, middle: [x / length, y / length, z / length] }];
  }),
);

// One globe for as long as the page is open. The list redraws the hero around it, and it keeps turning.
const canvas = document.createElement("canvas");
const pen = /** @type {CanvasRenderingContext2D} */ (canvas.getContext("2d"));
let width = 0;
let height = 0;
let top = 0;
let radius = 0;
let turn = -100 * RAD;
let tilt = TILT;
/** @type {Point | null} */
let target = null; // the chosen country's middle
/** @type {Map<string, number>} */
let lit = new Map(); // country code: how bright, from 0 to 1
let frame = 0;
let last = 0;
let seen = false;
// The opening: the globe spins up and is drawn from its top edge down, then the countries light up.
const DRAWN = 1700;
const LIGHTING = 1000; // from the first country to the last
let opened = -Infinity;
/** @param {number} x */
const slowing = (x) => 1 - (1 - Math.min(1, Math.max(0, x))) ** 3;

new ResizeObserver(([{ contentRect }]) => {
  const scale = Math.min(devicePixelRatio, 2);
  ({ width, height } = contentRect);
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  pen.setTransform(scale, 0, 0, scale, 0, 0);
  if (!width) return;
  // Its edge passes above the text. Its top half shows, at least as wide as the page's container.
  const hero = /** @type {HTMLElement} */ (canvas.closest(".hero"));
  top = Math.max(16, /** @type {HTMLElement} */ (hero.querySelector(".badge, .letter")).offsetTop - 40);
  radius = Math.max(hero.clientWidth / 2, height - top);
  draw(last);
}).observe(canvas);
new IntersectionObserver((entries) => {
  seen = Boolean(entries.at(-1)?.isIntersecting);
  play();
}).observe(canvas);
still.addEventListener("change", play);

/**
 * Puts the globe in the hero.
 * @param {Element} box
 * @param {{ country: string, users: number }[]} groups The countries with users.
 * @param {string} chosen The one the list shows.
 * @param {boolean} opening Plays the opening.
 */
export function showGlobe(box, groups, chosen, opening) {
  const most = Math.max(1, ...groups.map((group) => group.users));
  lit = new Map(groups.map(({ country, users }) => [country, 0.55 + 0.45 * (Math.log1p(users) / Math.log1p(most))]));
  // It starts out facing the country with the most users.
  const first = !canvas.isConnected && !last && groups.length ? groups.reduce((a, b) => (b.users > a.users ? b : a)).country : null;
  const start = first && countries.get(first);
  if (start) turn = facing(start.middle).turn;
  target = (chosen && countries.get(chosen)?.middle) || null;
  if (target && still.matches) ({ turn, tilt } = facing(target));
  if (opening && !still.matches) opened = last = performance.now();
  if (canvas.parentNode !== box) box.append(canvas);
  draw(last);
  play();
}

/** @param {Point} middle */
const facing = ([x, y, z]) => ({ turn: -Math.atan2(x, z), tilt: Math.asin(y) - LIFT });

function play() {
  cancelAnimationFrame(frame);
  if (!seen || !canvas.isConnected) return;
  if (still.matches) return draw(last);
  frame = requestAnimationFrame((now) => ((last = now), step(now)));
}

/** @param {number} now */
function step(now) {
  if (!canvas.isConnected) return;
  const seconds = Math.min(0.1, (now - last) / 1000);
  last = now;
  const ease = 1 - Math.exp(-3 * seconds);
  if (target) {
    const goal = facing(target);
    // The short way round.
    turn += Math.atan2(Math.sin(goal.turn - turn), Math.cos(goal.turn - turn)) * ease;
    tilt += (goal.tilt - tilt) * ease;
  } else {
    turn += SPEED * seconds;
    tilt += (TILT - tilt) * ease;
  }
  draw(now);
  frame = requestAnimationFrame(step);
}

/** @param {number} now */
function draw(now) {
  if (!width) return;
  const cx = width / 2;
  const cy = top + radius;
  pen.clearRect(0, 0, width, height);

  // The air around it, the ball, and the light on its edge.
  const air = pen.createRadialGradient(cx, cy, radius * 0.92, cx, cy, radius * 1.16);
  air.addColorStop(0, "rgb(85 170 255 / 0.20)");
  air.addColorStop(0.35, "rgb(110 140 255 / 0.07)");
  air.addColorStop(1, "rgb(110 140 255 / 0)");
  pen.fillStyle = air;
  pen.fillRect(0, 0, width, height);
  const ball = pen.createRadialGradient(cx - radius * 0.4, cy - radius * 0.5, radius * 0.1, cx, cy, radius);
  ball.addColorStop(0, "#17212b");
  ball.addColorStop(0.7, "#12161c");
  ball.addColorStop(1, "#131a26");
  pen.fillStyle = ball;
  circle(cx, cy, radius);
  pen.fill();
  const edge = pen.createLinearGradient(cx - radius, cy - radius, cx + radius, cy + radius);
  edge.addColorStop(0, "rgb(85 207 255 / 0.75)");
  edge.addColorStop(0.45, "rgb(120 150 255 / 0.18)");
  edge.addColorStop(1, "rgb(183 156 255 / 0.6)");
  pen.strokeStyle = edge;
  pen.lineWidth = 1.2;
  pen.stroke();

  const age = still.matches ? Infinity : now - opened;
  const part = Math.min(1, age / DRAWN);
  const drawn = part * part * (3 - 2 * part);
  const boost = 1 + 1.6 * (1 - Math.min(1, age / 3600)); // brighter at first
  const front = age < DRAWN ? top + (height - top) * 1.1 * drawn : Infinity; // drawn down to here
  const spun = turn - (1 - slowing(age / (DRAWN + LIGHTING))) * 70 * RAD;
  /** How far a country has lit up, by its place in the list. @param {number} index */
  const lighting = (index) => slowing((age - DRAWN * 0.5 - (index / lit.size) * LIGHTING) / 500);

  const [sinTurn, cosTurn, sinTilt, cosTilt] = [Math.sin(spun), Math.cos(spun), Math.sin(tilt), Math.cos(tilt)];
  /** @param {Point} dot @returns {[x: number, y: number, near: number]} */
  const place = ([x, y, z]) => {
    const across = x * cosTurn + z * sinTurn;
    const away = z * cosTurn - x * sinTurn;
    return [cx + across * radius, cy - (y * cosTilt - away * sinTilt) * radius, y * sinTilt + away * cosTilt];
  };
  const size = Math.max(0.9, radius / 430);

  /** @type {[x: number, y: number, near: number][]} */
  const band = []; // the dots being drawn right now, which shine
  const order = [...lit.keys()];
  for (const [code, { dots }] of countries) {
    const full = lit.get(code);
    const glow = full === undefined ? 0 : lighting(order.indexOf(code));
    const bright = glow && 0.34 + ((full ?? 0) - 0.34) * glow;
    // Dots fade towards the edge, in four steps, so each step can be drawn at once.
    /** @type {(typeof band)[]} */
    const steps = [[], [], [], []];
    for (const dot of dots) {
      const at = place(dot);
      if (at[2] <= 0.02 || at[1] > front) continue;
      if (front - at[1] < 90) band.push(at);
      else steps[Math.min(3, Math.floor(at[2] * 4))].push(at);
    }
    const color = bright ? "85 207 255" : "150 170 205";
    steps.forEach((step, i) => {
      if (!step.length) return;
      pen.fillStyle = `rgb(${color} / ${Math.min(1, (bright || 0.34) * (0.4 + i * 0.2) * boost)})`;
      pen.beginPath();
      for (const [x, y] of step) pen.moveTo(x + size, y), pen.arc(x, y, bright ? size * 1.35 : size, 0, 7);
      pen.fill();
    });
  }

  if (front < Infinity) {
    for (const [x, y] of band) {
      pen.fillStyle = `rgb(150 226 255 / ${1 - (front - y) / 90})`;
      circle(x, y, size * 1.7);
      pen.fill();
    }
    // The line it is drawn along, as wide as the ball is there.
    const half = Math.sqrt(Math.max(0, radius ** 2 - (front - cy) ** 2));
    const line = pen.createLinearGradient(cx - half, 0, cx + half, 0);
    line.addColorStop(0, "rgb(85 207 255 / 0)");
    line.addColorStop(0.5, `rgb(160 230 255 / ${1 - drawn})`);
    line.addColorStop(1, "rgb(85 207 255 / 0)");
    pen.fillStyle = line;
    pen.fillRect(cx - half, front, half * 2, 1.5);
  }

  // A light on every country with users, with a ring that spreads and fades.
  let index = 0;
  for (const [code, bright] of lit) {
    index++;
    const country = countries.get(code);
    if (!country) continue;
    const [x, y, near] = place(country.middle);
    const glow = lighting(index - 1);
    if (near < 0.08 || !glow) continue;
    const shown = Math.min(1, near * 2.5) * Math.min(1, glow * 2);
    const chosen = target === country.middle;
    const beat = still.matches ? 0.4 : (now / 2600 + index * 0.37) % 1;
    pen.strokeStyle = `rgb(${chosen ? "255 255 255" : "125 215 255"} / ${(1 - beat) * 0.6 * shown})`;
    pen.lineWidth = 1.2;
    circle(x, y, size * (2 + beat * (chosen ? 16 : 5 + bright * 5)));
    pen.stroke();
    pen.fillStyle = `rgb(215 244 255 / ${shown})`;
    // It flares as it comes on.
    circle(x, y, size * ((chosen ? 2.6 : 1.8) + (1 - glow) * 3));
    pen.fill();
  }
}

/** @param {number} x @param {number} y @param {number} radius */
function circle(x, y, radius) {
  pen.beginPath();
  pen.arc(x, y, radius, 0, 2 * Math.PI);
}
