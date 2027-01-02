import { html } from "hono/html";
import { clip, MONO, PIXEL_FONT, pixelFit, pixelText } from "../draw";
import { box, H, repositories, type Style, text, W } from "./card";

/** The screen of an old game: the top language in its dialog, and energy bars for the others. */
export function pixel(dark: boolean): Style {
	const c = dark
		? { sky: ["#0f1030", "#1b1c4b", "#2d2a6b"], ink: "#05061a", panel: "#23244f", shine: "#4d50a0", text: "#ffffff", muted: "#b9bbe8", accent: "#ffd84a", off: "#3a3c78", grass: ["#3fae6a", "#267a4c"], dirt: "#6b4635", bars: ["#4fd1ff", "#ff6f91", "#ffb13d", "#8ee35a"] }
		: { sky: ["#4fb4f5", "#74c8fa", "#9bdbfc"], ink: "#2b1f3a", panel: "#fff4d9", shine: "#ffffff", text: "#2b1f3a", muted: "#6d5a55", accent: "#c8321f", off: "#dcc698", grass: ["#6fd14b", "#3f9a34"], dirt: "#b8763f", bars: ["#1c7fd6", "#d6336c", "#d9760a", "#2f8a3a"] };
	const panel = (x: number, y: number, w: number, h: number) => html`${box(x, y, w, h, c.ink)}${box(x + 4, y + 4, w - 8, h - 8, c.panel)}${box(x + 4, y + 4, w - 8, 3, c.shine)}`;
	const stars = [[24, 92], [368, 84], [352, 170], [12, 148], [376, 128]].map(([x, y]) => box(x!, y!, 4, 4, "#ffffff"));
	return {
		css: `text { font-family: ${MONO}; } rect, path { shape-rendering: crispEdges; }`,
		defs: html`<clipPath id="card"><path d="M8 0H${W - 8}V4H${W - 4}V8H${W}V${H - 8}H${W - 4}V${H - 4}H${W - 8}V${H}H8V${H - 4}H4V${H - 8}H0V8H4V4H8Z"/></clipPath>`,
		back: html`<g clip-path="url(#card)">${box(0, 0, W, 72, c.sky[0]!)}${box(0, 72, W, 60, c.sky[1]!)}${box(0, 132, W, 72, c.sky[2]!)}${stars}${box(0, 188, W, 16, c.dirt)}${box(0, 184, W, 8, c.grass[0]!)}${Array.from({ length: 25 }, (_, i) => box(i * 16, 192, 8, 4, c.grass[1]!))}</g>`,
		ink: [dark ? "#ffffff" : c.ink, dark ? c.muted : c.ink],
		body: (data) => {
			const { first, others, login } = data;
			// What the pixel font doesn't have is left out.
			const drawn = [...clip(first.name, 16).toUpperCase()].filter((letter) => letter === " " || letter in PIXEL_FONT).join("");
			const size = pixelFit(drawn, 236, 4);
			const shown = first.share.replace("%", "");
			const bars = others.map((one, i) => {
				const y = 108 + i * 18;
				const on = Math.max(1, Math.round(one.size * 14));
				return html`${text(30, y + 1, clip(one.name, 12), c.text, { size: 12 })}${Array.from({ length: 14 }, (_, cell) => box(138 + cell * 12, y - 8, 10, 9, cell < on ? c.bars[i]! : c.off))}${text(360, y + 1, one.share, c.text, { size: 12, weight: 700, end: true })}`;
			});
			return html`${panel(14, 12, 362, 66)}${pixelText(drawn, 30, 26 + (4 - size) * 3, size, c.accent)}${pixelText(shown, 360 - (shown.length * 6 - 1) * 4 - 16, 26, 4, c.text)}${text(360, 54, "%", c.text, { size: 17, weight: 700, end: true })}${text(30, 69, `${repositories(data)} · @${clip(login, 12)}`, c.muted, { size: 10 })}${others.length > 0 && panel(14, 86, 362, others.length * 18 + 18)}${bars}`;
		},
	};
}
