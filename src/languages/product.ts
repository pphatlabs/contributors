import { html } from "hono/html";
import { plural } from "../../public/shared.js";
import { clip } from "../draw";
import { ACROSS, block, box, f, fit, H, repositories, type Style, text, W } from "./card";

/** A product in its box, with its specifications beside it. */
export function product(dark: boolean): Style {
	const c = dark ? { wall: ["#2a3042", "#10121a"], text: "#ffffff", muted: "#a9afbf", line: "#343a4b", shade: 0.55, accent: "#6cb2ff" } : { wall: ["#ffffff", "#dbe2ee"], text: "#141821", muted: "#5a6272", line: "#ccd4e2", shade: 0.22, accent: "#1f66d6" };
	return {
		defs: html`<radialGradient id="wall" cx="0.27" cy="0.35" r="0.85"><stop stop-color="${c.wall[0]}"/><stop offset="1" stop-color="${c.wall[1]}"/></radialGradient><filter id="soft" x="-40%" y="-80%" width="180%" height="260%"><feGaussianBlur stdDeviation="6"/></filter>`,
		back: html`${box(0, 0, W, H, "url(#wall)", 20)}${box(0.5, 0.5, W - 1, H - 1, "none", 19.5, `stroke="${c.line}"`)}`,
		ink: [c.text, c.muted],
		body: (data) => {
			const { first, list, login } = data;
			// The lowest corner, and how wide, deep and high the box is.
			const [x, y, w, d, h] = [100, 184, 88, 50, 100];
			const name = clip(first.name, 16);
			// Flat on the side of the box that is to the left.
			const front = `matrix(${f(ACROSS * 100) / 100} 0.5 0 1 ${f(x - w * ACROSS)} ${f(y - w / 2 - h)})`;
			const rows = list.map((one, i) => {
				const at = 78 + i * 25;
				return html`${box(180, at - 17, 190, 1, c.line)}${text(180, at, clip(one.name, 15), i ? c.text : c.accent, { size: 13, weight: i ? 400 : 600 })}${text(370, at, one.share, c.text, { size: 13.5, weight: 700, end: true })}`;
			});
			return html`<ellipse cx="96" cy="176" rx="76" ry="16" fill="#000000" fill-opacity="${c.shade}" filter="url(#soft)"/>${block(x, y, w, d, h, ["#1c56c4", "#2f74ea", "#7db2ff"])}<g transform="${front}">${text(9, 21, "TOP LANGUAGE", "#ffffff", { size: 8, weight: 600 })}${text(8, 59, first.share, "#ffffff", { size: fit(first.share, 72, 34, 0.62), weight: 800 })}${box(9, 70, 70, 3, "#ffffff", 1.5, `fill-opacity="0.3"`)}${box(9, 70, 70 * first.part, 3, "#ffc46b", 1.5)}${text(9, 91, name, "#ffffff", { size: fit(name, 72, 15), weight: 700 })}</g>${text(180, 34, "Languages", c.text, { size: 17, weight: 700 })}${text(180, 51, `${plural(data.all, "repository", "repositories")} · @${clip(login, 12)}`, c.muted, { size: 11.5 })}${rows}`;
		},
	};
}
