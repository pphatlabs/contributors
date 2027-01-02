import { html } from "hono/html";
import { clip } from "../draw";
import { box, f, H, partsOf, repositories, type Style, text, W, wholeCard } from "./card";

/** A pane of frosted glass over circles of color. */
export function glass(dark: boolean): Style {
	const c = dark
		? { back: ["#0c1030", "#260f3d"], orbs: ["#3f6dff", "#c044ff", "#ff5a9d", "#12b8c4"], tint: "#0d0f2b", veil: 0.42, edge: [0.55, 0.08], text: "#ffffff", muted: "#d0d2ec", track: ["#ffffff", 0.14], colors: ["#6db3ff", "#ff7fc0", "#ffcb5c", "#6fe6d2", "#c9cbe6"] }
		: { back: ["#dfe9ff", "#ffe6f2"], orbs: ["#7fb0ff", "#c79bff", "#ff9ccb", "#7fe0d3"], tint: "#ffffff", veil: 0.58, edge: [1, 0.35], text: "#191b3a", muted: "#474a6b", track: ["#191b3a", 0.09], colors: ["#2f6fed", "#d6347f", "#c97a00", "#0d8a7c", "#6a6d90"] };
	const orbs = html`<circle cx="40" cy="20" r="70" fill="${c.orbs[0]}"/><circle cx="360" cy="40" r="72" fill="${c.orbs[1]}"/><circle cx="215" cy="130" r="52" fill="${c.orbs[2]}"/><circle cx="330" cy="200" r="48" fill="${c.orbs[3]}"/>`;
	return {
		defs: html`<linearGradient id="wall" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${c.back[0]}"/><stop offset="1" stop-color="${c.back[1]}"/></linearGradient><linearGradient id="edge" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#ffffff" stop-opacity="${c.edge[0]}"/><stop offset="1" stop-color="#ffffff" stop-opacity="${c.edge[1]}"/></linearGradient><filter id="frost" filterUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}"><feGaussianBlur stdDeviation="16"/></filter><clipPath id="pane"><rect x="16" y="16" width="${W - 32}" height="${H - 32}" rx="18"/></clipPath>${wholeCard(22)}`,
		back: html`<g clip-path="url(#card)">${box(0, 0, W, H, "url(#wall)")}${orbs}<g clip-path="url(#pane)">${box(0, 0, W, H, "url(#wall)")}<g filter="url(#frost)">${orbs}</g>${box(0, 0, W, H, c.tint, 0, `fill-opacity="${c.veil}"`)}</g></g>${box(16.5, 16.5, W - 33, H - 33, "none", 17.5, `stroke="url(#edge)"`)}`,
		ink: [c.text, c.muted],
		body: (data) => {
			const { first, others, list, login } = data;
			const line = partsOf(list, 322 - (list.length - 1) * 4);
			const names = others.map((one, i) => {
				const [x, y] = [34 + (i % 2) * 170, 144 + Math.floor(i / 2) * 24];
				return html`<circle cx="${x + 5}" cy="${y - 4.5}" r="5" fill="${c.colors[i + 1]}"/>${text(x + 17, y, clip(one.name, 15), c.text)}${text(x + 152, y, one.share, c.text, { weight: 600, end: true })}`;
			});
			return html`${text(34, 42, repositories(data), c.muted, { size: 12 })}${text(356, 42, `@${clip(login, 18)}`, c.muted, { size: 12, end: true })}${text(34, 74, clip(first.name, 16), c.text, { size: 27, weight: 700 })}${text(356, 74, first.share, c.text, { size: 27, weight: 700, end: true })}${box(34, 92, 322, 16, String(c.track[0]), 8, `fill-opacity="${c.track[1]}"`)}${line.map(({ from, long }, i) => box(34 + from + i * 4, 92, Math.max(4, long), 16, c.colors[i]!, Math.min(8, f(Math.max(4, long) / 2))))}${names}`;
		},
	};
}
