import { html } from "hono/html";
import { number } from "../../public/shared.js";
import { clip } from "../draw";
import { box, f, fit, H, repositories, type Style, text, W } from "./card";

/** Tiles with round corners, each with one thing on it. */
export function bento(dark: boolean): Style {
	const c = dark
		? { bg: "#0b0b0d", tile: "#1a1a1e", line: "#2b2b31", text: "#ffffff", muted: "#a5a5ae", soft: "#34343c", colors: ["#4fd68b", "#ff9f45", "#55cfff", "#b69cff"] }
		: { bg: "#eef0f4", tile: "#ffffff", line: "#e2e5eb", text: "#16171a", muted: "#63666f", soft: "#e3e6ec", colors: ["#148a4c", "#e8690b", "#0a78bd", "#7a5cf0"] };
	const tile = (x: number, y: number, w: number, h: number, fill = c.tile) => box(x, y, w, h, fill, 16, fill === c.tile ? `stroke="${c.line}"` : "");
	return {
		defs: html`<linearGradient id="sky" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#0a66c2"/><stop offset="1" stop-color="#5b3fd6"/></linearGradient>`,
		back: box(0, 0, W, H, c.bg, 24),
		ink: [c.text, c.muted],
		body: (data) => {
			const { first, others, all, login } = data;
			const name = clip(first.name, 16);
			const step = 346 / Math.max(1, others.length);
			const rest = others.map((one, i) => {
				const x = 24 + i * step;
				const label = clip(one.name, 11);
				return html`${text(f(x), 131, label, c.muted, { size: fit(label, step - 12, 12) })}${text(f(x), 156, one.share, c.text, { size: 20, weight: 700 })}${box(x, 170, step - 16, 7, c.soft, 3.5)}${box(x, 170, Math.max(7, (step - 16) * one.size), 7, c.colors[i]!, 3.5)}`;
			});
			return html`${tile(10, 10, 234, 88, "url(#sky)")}${text(24, 34, "Top language", "#ffffff", { size: 12, more: `fill-opacity="0.85"` })}${text(230, 34, first.share, "#ffffff", { size: 20, weight: 700, end: true })}${text(24, 63, name, "#ffffff", { size: fit(name, 200, 23), weight: 700 })}${box(24, 78, 206, 5, "#ffffff", 2.5, `fill-opacity="0.3"`)}${box(24, 78, 206 * first.part, 5, "#ffffff", 2.5)}<circle cx="${f(Math.min(225, 24 + 206 * first.part))}" cy="80.5" r="6.5" fill="#ffffff"/>${tile(252, 10, 128, 88)}${text(266, 34, `@${clip(login, 14)}`, c.muted, { size: 11.5 })}${text(266, 67, number(all), c.text, { size: 27, weight: 700 })}${text(266, 84, all === 1 ? "repository" : "repositories", c.muted, { size: 11.5 })}${tile(10, 106, 370, 88)}${others.length ? rest : text(W / 2, 155, `All of them in ${name}`, c.muted, { size: 13, middle: true })}`;
		},
	};
}
