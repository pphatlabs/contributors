import { h, s } from "./dom.js";
import { bestRank, day, DEFAULT_PERIOD, number, PERIODS, rankNote } from "./shared.js";

/** @import { Period, RankDay } from "../src/api" */

const DAY = 86_400_000;
/** The chart covers at least this many ranks, so that moving by one doesn't look like a fall from top to bottom. */
const SPAN = 4;

/** The rank on each saved day, best at the top. Pointing at a day shows its rank; the table is for screen readers. @param {RankDay[]} history */
export function rankChart(history) {
  const readout = h("p", { class: "note" });
  const top = h("div", { class: "card-top" }, h("h2", {}, "Rank history"), readout);
  const card = h("section", { class: "card history" }, top);
  if (history.length < 2) {
    readout.append(rankNote(history));
    return card;
  }

  const dates = history.map((one) => Date.parse(one.day));
  const [first, last] = [dates[0], dates[dates.length - 1]];
  /** From the left, in percent. @param {number} i */
  const x = (i) => ((dates[i] - first) / (last - first)) * 100;

  const line = s("path", { "vector-effect": "non-scaling-stroke" });
  const dot = h("i", { class: "dot" });
  const guide = h("i", { class: "guide" });
  const scale = h("div", { class: "scale", "aria-hidden": "true" });
  const plot = h("div", { class: "plot" }, s("svg", { viewBox: "0 0 100 100", preserveAspectRatio: "none" }, line), guide, dot);
  const table = h("div", { class: "sr" });
  const names = /** @type {[Period, string][]} */ (Object.entries(PERIODS));
  const buttons = names.map(([key, name]) => h("button", { type: "button", onclick: () => draw(key) }, name));

  /** @param {Period} period */
  function draw(period) {
    buttons.forEach((button, i) => button.setAttribute("aria-pressed", String(names[i][0] === period)));
    const ranks = history.map((one) => one.ranks[period]);
    let [low, high] = [Math.min(...ranks), Math.max(...ranks)];
    if (high - low < SPAN) {
      low = Math.max(1, low - Math.floor((SPAN - high + low) / 2));
      high = low + SPAN;
    }
    // Even, so that the line in the middle is a whole rank.
    if ((high - low) % 2) high++;
    /** From the top, in percent. @param {number} rank */
    const y = (rank) => ((rank - low) / (high - low)) * 100;

    // A day that wasn't saved leaves a gap. A day with a gap on both sides is a line without length, which its round ends make a dot.
    line.setAttribute("d", ranks.map((rank, i) => (i && dates[i] - dates[i - 1] === DAY ? `L${x(i)} ${y(rank)}` : `M${x(i)} ${y(rank)}h0`)).join(""));
    scale.replaceChildren(
      ...[low, (low + high) / 2, high].map((rank) => {
        const mark = h("span", {}, number(rank));
        mark.style.top = `${y(rank)}%`;
        return mark;
      }),
    );
    /** @param {number} i @param {string} text */
    const show = (i, text) => {
      dot.style.left = guide.style.left = `${x(i)}%`;
      dot.style.top = `${y(ranks[i])}%`;
      readout.replaceChildren(`${text} `, h("b", {}, number(ranks[i])));
    };
    const rest = () => {
      const { index, text } = bestRank(history, period);
      plot.classList.remove("pointed");
      show(index, text);
    };
    rest();
    /** @param {PointerEvent} event */
    plot.onpointermove = plot.onpointerdown = (event) => {
      const box = plot.getBoundingClientRect();
      const at = ((event.clientX - box.left) / box.width) * 100;
      let near = 0;
      for (let i = 1; i < dates.length; i++) if (Math.abs(x(i) - at) < Math.abs(x(near) - at)) near = i;
      plot.classList.add("pointed");
      show(near, `Rank on ${day(dates[near])}`);
    };
    plot.onpointerleave = rest;
    table.replaceChildren(
      h("table", {},
        h("caption", {}, `Rank history (${PERIODS[period]})`),
        h("thead", {}, h("tr", {}, h("th", { scope: "col" }, "Day"), h("th", { scope: "col" }, "Rank"))),
        h("tbody", {}, history.map((one, i) => h("tr", {}, h("td", {}, day(one.day)), h("td", {}, number(ranks[i])))))));
  }

  draw(DEFAULT_PERIOD);
  card.append(
    h("div", { class: "pills", role: "group", "aria-label": "Rank by contributions over" }, buttons),
    h("div", { class: "ranks", "aria-hidden": "true" }, scale, plot, h("div", { class: "ends" }, h("span", {}, day(first)), h("span", {}, day(last)))),
    table);
  return card;
}
