import { html } from "hono/html";
import { clip, MONO } from "../draw";
import { box, f, H, repositories, type Style, text, W } from "./card";

/** A small device: a screen with the top language, and a fader for each. */
export function tactile(dark: boolean): Style {
	const orange = "#ff6a33";
	const c = dark
		? { top: "#363940", low: "#26282d", well: "#1b1d21", lit: "#5a5f6a", shade: "#000000", dark: 0.55, text: "#f4f3ef", muted: "#a9abb2", screen: "#0c1a13", ink: "#7dffb3", dim: "#4fae7c" }
		: { top: "#f3f1eb", low: "#dedad1", well: "#cbc6bb", lit: "#ffffff", shade: "#6d6552", dark: 0.38, text: "#2a2b2f", muted: "#625f57", screen: "#b8c6a0", ink: "#1c2716", dim: "#3d4b31" };
	return {
		css: `.mono { font-family: ${MONO}; }`,
		defs: html`<linearGradient id="body" x1="0" y1="0" x2="0.4" y2="1"><stop stop-color="${c.top}"/><stop offset="1" stop-color="${c.low}"/></linearGradient><linearGradient id="cap" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${c.lit}"/><stop offset="1" stop-color="${c.low}"/></linearGradient><filter id="up" x="-40%" y="-40%" width="180%" height="200%"><feDropShadow dx="1" dy="3" stdDeviation="2.5" flood-color="${c.shade}" flood-opacity="${c.dark}"/></filter>`,
		back: html`${box(0, 0, W, H, "url(#body)", 22)}${box(1, 1, W - 2, H - 2, "none", 21, `stroke="${c.lit}" stroke-opacity="0.6" stroke-width="2"`)}${box(18, 16, 354, 56, c.well, 12)}${box(22, 20, 346, 48, c.screen, 9)}<path d="M240 20h60l-34 48h-60z" fill="#ffffff" fill-opacity="0.06"/>`,
		ink: [c.ink, c.ink],
		body: (data) => {
			const { first, list, login } = data;
			const step = 354 / list.length;
			const [top, low] = [88, 152];
			const faders = list.map((one, i) => {
				const x = 18 + (i + 0.5) * step;
				const y = low - one.size * (low - top);
				return html`${box(x - 4, top - 5, 8, low - top + 10, c.well, 4)}${box(x - 1.5, y, 3, low - y + 2, orange, 1.5)}<g filter="url(#up)">${box(x - 14, y - 7, 28, 14, i ? "url(#cap)" : orange, 4)}</g>${box(x - 8, y - 1, 16, 2, i ? c.muted : "#ffffff", 1)}${text(f(x), 175, clip(one.name, 11), c.muted, { size: 11, middle: true })}${text(f(x), 191, one.share, c.text, { size: 13, weight: 700, middle: true })}`;
			});
			return html`${text(34, 51, clip(first.name, 16), c.ink, { size: 21, kind: "mono" })}${text(356, 40, `@${clip(login, 16)}`, c.dim, { size: 10.5, end: true, kind: "mono" })}${text(356, 57, repositories(data).replace("repositories", "repos"), c.dim, { size: 10.5, end: true, kind: "mono" })}${faders}`;
		},
	};
}
