import { html } from "hono/html";
import { plural } from "../../public/shared.js";
import { clip } from "../draw";
import { ACROSS, block, box, f, H, repositories, type Sides, type Style, text, W } from "./card";

/** A tower for each language, on a street. */
export function isometric(dark: boolean): Style {
	const c: { bg: [string, string]; text: string; muted: string; slab: Sides; window: string; towers: Sides[] } = dark
		? { bg: ["#1b2140", "#0e1122"], text: "#ffffff", muted: "#aab2d0", slab: ["#232a4d", "#2d3562", "#3a4478"], window: "#ffe39a", towers: [["#c77a08", "#f0a01f", "#ffcf5c"], ["#146a78", "#1b8b9c", "#33b8c9"], ["#2450a8", "#2f68d6", "#5b91f5"], ["#4b38a8", "#6249d4", "#8d76f5"], ["#8a2f7c", "#b23f9f", "#de6cca"]] }
		: { bg: ["#ffffff", "#dfe8f8"], text: "#171c33", muted: "#555f7e", slab: ["#b3c0dc", "#c8d3ea", "#eef3fc"], window: "#ffffff", towers: [["#d98207", "#f7a823", "#ffd97a"], ["#17899b", "#27acbf", "#7bdce8"], ["#2d62cf", "#4681f0", "#94b9ff"], ["#5d45cc", "#7a62ea", "#b7a7ff"], ["#a83a95", "#cf57ba", "#f4a4e4"]] };
	return {
		defs: html`<linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${c.bg[0]}"/><stop offset="1" stop-color="${c.bg[1]}"/></linearGradient>`,
		back: box(0, 0, W, H, "url(#bg)", 20),
		ink: [c.text, c.muted],
		body: (data) => {
			const { list, login } = data;
			const [cell, side] = [33, 24];
			// The street goes down to the right, with the top language at its back.
			const long = list.length * cell;
			const end = { x: 92 + (long * ACROSS) / 2 + 8, y: 148 + long / 4 };
			const street = block(end.x, end.y, long + 4, cell + 4, 9, c.slab);
			const towers = list.map((one, i) => {
				const back = (list.length - 1 - i) * cell + (cell - side) / 2 + 2;
				const [x, y] = [end.x - back * ACROSS + ((cell - side) / 2) * ACROSS, end.y - 9 - back / 2 - (cell - side) / 4 - 1];
				const high = 10 + one.size * 62;
				const windows = Array.from({ length: Math.floor((high - 8) / 10) }, (_, floor) => [0.3, 0.68].map((at, k) => html`<path d="M${f(x + side * ACROSS * at - 2)} ${f(y - (side * at) / 2 - 8 - floor * 10 + 1)}l4 -2v-4l-4 2z" fill="${c.window}" fill-opacity="${(floor * 2 + k + i) % 3 ? 0.9 : 0.3}"/>`));
				return html`${block(x, y, side, side, high, c.towers[i]!)}${windows}`;
			});
			const rows = list.map((one, i) => {
				const y = 88 + i * 24;
				return html`<g transform="translate(219 ${y + 2}) scale(0.9)">${block(0, 0, 8, 8, 8, c.towers[i]!)}</g>${text(234, y, clip(one.name, 13), c.text, { size: 13 })}${text(370, y, one.share, c.text, { size: 13, weight: 700, end: true })}`;
			});
			return html`${street}${towers}${text(212, 38, "Top languages", c.text, { size: 17, weight: 700 })}${text(212, 57, `${plural(data.all, "repository", "repositories")} · @${clip(login, 9)}`, c.muted, { size: 11.5 })}${rows}`;
		},
	};
}
