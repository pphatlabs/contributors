import { html } from "hono/html";
import { number } from "../../public/shared.js";
import { clip } from "../draw";
import { box, f, H, type Style, text, W } from "./card";

/** A diagram: the repositories, selected by their owner, with an arrow to each language. */
export function diagram(dark: boolean): Style {
	const c = dark
		? { bg: "#14161c", dot: "#343947", node: "#1f232d", line: "#3a4050", track: "#343a49", text: "#ffffff", muted: "#a7aebd", on: "#10131a", colors: ["#5b9dff", "#4cc987", "#f5a63d", "#a98bff", "#ff7eb0"] }
		: { bg: "#f6f7fa", dot: "#ccd2dd", node: "#ffffff", line: "#d5dae4", track: "#e6e9f0", text: "#171a21", muted: "#5d6575", on: "#ffffff", colors: ["#2468e5", "#17834b", "#b86200", "#6b45d8", "#c92f6e"] };
	const [blue, green] = [c.colors[0]!, c.colors[1]!];
	return {
		defs: html`<pattern id="dots" width="14" height="14" patternUnits="userSpaceOnUse"><circle cx="7" cy="7" r="1" fill="${c.dot}"/></pattern>`,
		back: html`${box(0, 0, W, H, c.bg, 18)}${box(0, 0, W, H, "url(#dots)", 18)}${box(0.5, 0.5, W - 1, H - 1, "none", 17.5, `stroke="${c.line}"`)}`,
		ink: [c.text, c.muted],
		body: ({ list, first, all, login }) => {
			// The selected box, where the arrows turn, and the languages.
			const [left, right, top, bottom] = [16, 136, 46, 146];
			const [turn, to, middle] = [170, 210, H / 2];
			const rows = list.map((one, i) => ({ one, y: middle + (i - (list.length - 1) / 2) * 37, color: c.colors[i]! }));
			const arrows = rows.map(({ y }) => {
				const way = Math.sign(y - middle);
				return `M${turn} ${middle}${way ? `V${f(y - way * 8)}Q${turn} ${f(y)} ${turn + 8} ${f(y)}` : ""}H${to - 3}M${to - 8} ${f(y - 5)}l5 5l-5 5`;
			});
			const nodes = rows.map(({ one, y, color }) => html`${box(to, y - 15.5, 164, 31, c.node, 8, `stroke="${c.line}"`)}${text(to + 12, f(y + 1), clip(one.name, 15), c.text, { size: 12.5 })}${text(to + 152, f(y + 1), one.share, color, { size: 12.5, weight: 700, end: true })}${box(to + 12, y + 6.5, 140, 4, c.track, 2)}${box(to + 12, y + 6.5, Math.max(4, one.part * 140), 4, color, 2)}`);
			const handles = [[left, top], [right, top], [left, bottom], [right, bottom]].map(([x, y]) => box(x! - 3, y! - 3, 6, 6, c.bg, 0, `stroke="${blue}" stroke-width="1.5"`));
			const owner = `@${clip(login, 13)}`;
			return html`${text(left, 30, "Top languages", c.text, { size: 14, weight: 700 })}${box(left, top, right - left, bottom - top, c.node, 0, `stroke="${blue}" stroke-width="1.5"`)}${handles}${text(left + 12, top + 22, all === 1 ? "Repository" : "Repositories", c.muted, { size: 12 })}${text(left + 12, top + 52, number(all), c.text, { size: 26, weight: 700 })}<path d="M${left + 1} ${top + 68}H${right - 1}" stroke="${c.line}"/>${text(left + 12, top + 88, clip(first.name, 10), c.muted, { size: 12 })}${text(right - 12, top + 88, number(first.repos), c.text, { size: 12, weight: 700, end: true })}
<path d="M${right} ${middle}H${turn}${arrows.join("")}" fill="none" stroke="${green}" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${right}" cy="${middle}" r="4" fill="${c.bg}" stroke="${green}" stroke-width="1.75"/>${box(turn - 14, middle - 9, 28, 18, c.bg, 9, `stroke="${green}" stroke-width="1.5"`)}${text(turn, middle + 4, "in", green, { size: 11.5, weight: 700, middle: true })}${nodes}
<path d="M28 155l11 4.5l-4.8 1.7l-2 4.8z" fill="${blue}"/>${box(40, 166, 18 + owner.length * 6.4, 20, blue, 10)}${text(49 + owner.length * 3.2, 180, owner, c.on, { size: 11, weight: 700, middle: true })}`;
		},
	};
}
