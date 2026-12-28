import { day, h, number, plural, s } from "./dom.js";

const DAY = 86_400_000;
const CELL = 11;
const STEP = 13;
const TOP = 18;
const LEFT = 30;

/** A year of daily counts: a column per week, starting on Sunday, darker for more. */
export function calendar({ start, counts }) {
  if (!counts.length) return { node: h("p", { class: "muted" }, "No activity to show."), ready() {} };
  const first = Date.parse(start);
  const offset = new Date(first).getUTCDay();
  const days = counts.map((count, i) => ({ count, date: first + i * DAY, column: Math.floor((i + offset) / 7), row: (i + offset) % 7 }));
  // The steps are the quarters of this person's active days, so one huge day doesn't wash out the rest.
  const active = counts.filter(Boolean).sort((a, b) => a - b);
  const cuts = [0.25, 0.5, 0.75].map((share) => active[Math.floor(share * active.length)]);
  const level = (count) => (count ? 1 + cuts.filter((cut) => count > cut).length : 0);

  const width = LEFT + (days.at(-1).column + 1) * STEP;
  const months = [];
  for (const { date, column, row } of days) {
    const starts = new Date(date).getUTCDate() === 1;
    if (starts) months.push({ column: row ? column + 1 : column, label: day(date, { month: "short" }) });
  }

  const svg = s("svg", { viewBox: `0 0 ${width} ${TOP + 7 * STEP}`, width, height: TOP + 7 * STEP, role: "img", "aria-label": `${plural(counts.reduce((a, b) => a + b, 0), "contribution")} on ${plural(active.length, "day")} of the past year. The table below has the count for each month.` },
    months.filter(({ column }) => LEFT + column * STEP + 24 <= width).map(({ column, label }) => s("text", { x: LEFT + column * STEP, y: 11 }, label)),
    ["Mon", "Wed", "Fri"].map((label, i) => s("text", { x: 0, y: TOP + (2 * i + 1) * STEP + 9.5 }, label)),
    days.map(({ count, date, column, row }, i) => s("rect", { class: `l${level(count)}`, x: LEFT + column * STEP, y: TOP + row * STEP, width: CELL, height: CELL, rx: 2, "data-i": i })));

  const tip = document.getElementById("tip");
  const hide = () => (tip.hidden = true);
  svg.addEventListener("pointermove", (event) => {
    // From the position rather than the target, so the gaps between days count too.
    const box = svg.getBoundingClientRect();
    const column = Math.floor((event.clientX - box.left - LEFT) / STEP);
    const row = Math.floor((event.clientY - box.top - TOP) / STEP);
    const found = row >= 0 && row < 7 && days[column * 7 + row - offset];
    if (!found) return hide();
    tip.textContent = `${plural(found.count, "contribution")} on ${day(found.date, { weekday: "short", day: "numeric", month: "short", year: "numeric" })}`;
    tip.hidden = false;
    const x = box.left + LEFT + column * STEP + CELL / 2;
    const half = tip.offsetWidth / 2;
    tip.style.left = `${Math.min(Math.max(x, half + 8), document.documentElement.clientWidth - half - 8)}px`;
    tip.style.top = `${box.top + TOP + row * STEP - 8}px`;
  });
  svg.addEventListener("pointerleave", hide);
  addEventListener("scroll", hide, { passive: true, once: true });

  const scroller = h("div", { class: "scroll", tabindex: 0, role: "group", "aria-label": "Daily contributions" }, svg);
  const byMonth = new Map();
  for (const { date, count } of days) {
    const month = day(date, { month: "long", year: "numeric" });
    byMonth.set(month, (byMonth.get(month) ?? 0) + count);
  }

  return {
    node: h("div", { class: "calendar" },
      scroller,
      h("p", { class: "legend", "aria-hidden": "true" }, "Less", [0, 1, 2, 3, 4].map((l) => s("svg", { width: CELL, height: CELL }, s("rect", { class: `l${l}`, width: CELL, height: CELL, rx: 2 }))), "More"),
      h("details", {},
        h("summary", {}, "Show counts by month"),
        h("table", { class: "years" },
          h("thead", {}, h("tr", {}, h("th", { scope: "col" }, "Month"), h("th", { scope: "col", class: "count" }, "Contributions"))),
          h("tbody", {}, [...byMonth].reverse().map(([month, count]) => h("tr", {}, h("td", {}, month), h("td", { class: "count" }, number(count)))))))),
    // On a narrow screen, start at today.
    ready: () => (hide(), (scroller.scrollLeft = scroller.scrollWidth)),
  };
}
