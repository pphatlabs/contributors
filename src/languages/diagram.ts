import { html } from "hono/html";
import { number } from "../../public/shared.js";
import { clip } from "../draw";
import { box, f, H, repositories, type Style, text, W } from "./card";

/** A diagram: an arrow to each language, as thick as its share. */
export function diagram(dark: boolean): Style {
	const c = dark
		? { bg: "#14161c", dot: "#343947", node: "#1f232d", line: "#3a4050", text: "#ffffff", muted: "#a7aebd", colors: ["#5b9dff", "#4cc987", "#f5a63d", "#a98bff", "#ff7eb0"] }
		: { bg: "#f6f7fa", dot: "#ccd2dd", node: "#ffffff", line: "#d5dae4", text: "#171a21", muted: "#5d6575", colors: ["#2468e5", "#17834b", "#b86200", "#6b45d8", "#c92f6e"] };
	return {
		defs: html`<pattern id="dots" width="14" height="14" patternUnits="userSpaceOnUse"><circle cx="7" cy="7" r="1" fill="${c.dot}"/></pattern>`,
		back: html`${box(0, 0, W, H, c.bg, 18)}${box(0, 0, W, H, "url(#dots)", 18)}${box(0.5, 0.5, W - 1, H - 1, "none", 17.5, `stroke="${c.line}"`)}`,
		ink: [c.text, c.muted],
		body: (data) => {
			const { list, all, login } = data;
			const [from, to, middle] = [132, 210, H / 2];
			const step = 37;
			const nodes = list.map((one, i) => {
				const y = middle + (i - (list.length - 1) / 2) * step;
				const color = c.colors[i]!;
				return html`<path d="M${from} ${middle}C${from + 44} ${middle} ${to - 48} ${f(y)} ${to - 7} ${f(y)}" fill="none" stroke="${color}" stroke-width="${f(1.5 + one.part * 9)}"/><path d="M${to - 9} ${f(y - 6)}l9 6l-9 6z" fill="${color}"/>${box(to, y - 15, 164, 30, c.node, 9, `stroke="${c.line}"`)}${box(to, y - 7, 3, 14, color, 1.5)}${text(to + 14, f(y + 4.5), clip(one.name, 14), c.text, { size: 13 })}${text(to + 152, f(y + 4.5), one.share, color, { size: 13, weight: 700, end: true })}`;
			});
			return html`${nodes}${box(16, middle - 37, 116, 74, c.node, 12, `stroke="${c.colors[0]}" stroke-width="1.5"`)}${[[16, -37], [132, -37], [16, 37], [132, 37]].map(([px, dy]) => box(px! - 3, middle + dy! - 3, 6, 6, c.bg, 0, `stroke="${c.colors[0]}" stroke-width="1.5"`))}${text(28, middle - 15, `@${clip(login, 13)}`, c.muted, { size: 11.5 })}${text(28, middle + 10, number(all), c.text, { size: 22, weight: 700 })}${text(28, middle + 26, all === 1 ? "repository" : "repositories", c.muted, { size: 11.5 })}`;
		},
	};
}
