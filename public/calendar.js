import { h } from "./dom.js";
import { day, number } from "./shared.js";

/** @import { Days } from "../src/api" */

const DAY = 86_400_000;

/** A year of daily counts: a column per week, starting on Sunday, brighter for more. @param {Days} days */
export function calendar({ start, counts }) {
  if (!counts.length) return { node: h("p", { class: "note" }, "No activity to show."), ready() {} };
  const first = Date.parse(start);
  const offset = new Date(first).getUTCDay();
  const days = counts.map((count, i) => ({ count, date: first + i * DAY }));
  const weeks = Math.ceil((offset + days.length) / 7);
  // The steps are the quarters of this person's active days, so one huge day doesn't wash out the rest.
  const active = counts.filter(Boolean).sort((a, b) => a - b);
  const cuts = [0.25, 0.5, 0.75].map((share) => active[Math.floor(share * active.length)]);
  /** @param {number} count */
  const level = (count) => (count ? 1 + cuts.filter((cut) => count > cut).length : 0);

  /** @type {HTMLElement[]} */
  const labels = [];
  days.forEach(({ date }, i) => {
    const column = Math.ceil((i + offset) / 7) + 1;
    if (new Date(date).getUTCDate() === 1 && column < weeks - 1) {
      const label = h("span", {}, day(date, { month: "short" }));
      label.style.gridColumnStart = String(column);
      labels.push(label);
    }
  });

  const cells = days.map(({ count }, i) => h("i", { class: `cell l${level(count)}`, "data-i": i }));
  cells[0].style.gridRowStart = String(offset + 1);

  const readout = h("p", {});
  /** @param {{ count: number, date: number }} day */
  const show = ({ count, date }, hint = "") =>
    readout.replaceChildren(h("b", {}, number(count)), ` ${count === 1 ? "contribution" : "contributions"} on ${day(date, { weekday: "short", day: "numeric", month: "short", year: "numeric" })}${hint}`);
  const rest = () => show(days[days.length - 1], " · point at a day to inspect it");
  rest();

  const total = counts.reduce((a, b) => a + b, 0);
  const grid = h("div", {
    class: "weeks", role: "img", "aria-label": `${number(total)} contributions in the past year, on ${number(active.length)} days. The counts for each month are listed below.`,
    /** @param {PointerEvent} event */
    onpointerover: (event) => {
      const { i } = /** @type {HTMLElement} */ (event.target).dataset;
      if (i) show(days[Number(i)]);
    },
    onpointerleave: rest,
  }, cells);
  const chart = h("div", { class: "calendar" },
    h("div", { class: "months", "aria-hidden": "true" }, labels),
    h("div", { class: "weekdays", "aria-hidden": "true" }, h("span", {}, "Mon"), h("span", {}, "Wed"), h("span", {}, "Fri")),
    grid);
  chart.style.setProperty("--weeks", String(weeks));
  const scroller = h("div", { class: "scroll", tabindex: 0, role: "group", "aria-label": "Daily contributions" }, chart);

  return {
    node: h("div", {},
      h("h2", { class: "year" }, `${number(total)} ${total === 1 ? "contribution" : "contributions"} in the past year`),
      scroller,
      h("div", { class: "panel-foot" },
        readout,
        h("div", { class: "legend", "aria-hidden": "true" }, "Less", [0, 1, 2, 3, 4].map((l) => h("i", { class: `cell l${l}` })), "More"))),
    // On a narrow screen, start at today.
    ready: () => (scroller.scrollLeft = scroller.scrollWidth),
  };
}
