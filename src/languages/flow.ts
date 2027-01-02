import { html } from "hono/html";
import { plural } from "../../public/shared.js";
import { clip } from "../draw";
import { box, f, H, partsOf, repositories, type Style, text, W, wholeCard } from "./card";

/** One stream that parts into a stream for each language, as wide as its share. */
export function flow(dark: boolean): Style {
	const c = dark
		? { bg: ["#0c1324", "#101a33"], text: "#ffffff", muted: "#a8b3cc", streams: [["#17b8a6", "#5fe0d0"], ["#2b9df0", "#5fd4f5"], ["#5b46c9", "#9d86ff"], ["#b35cf0", "#d79bff"], ["#d65a9c", "#f07ab8"]] }
		: { bg: ["#f4f9ff", "#fdf5fb"], text: "#141a2b", muted: "#56607a", streams: [["#6fd8cc", "#17a394"], ["#8fcdf7", "#2f8fe8"], ["#ac96f7", "#7a5cf0"], ["#d5a6f7", "#b055ea"], ["#f7a6cb", "#e2559b"]] };
	return {
		defs: html`<linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${c.bg[0]}"/><stop offset="1" stop-color="${c.bg[1]}"/></linearGradient>${c.streams.map(([from, to], i) => html`<linearGradient id="stream${i}"><stop stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient>`)}${wholeCard(20)}`,
		back: box(0, 0, W, H, "url(#bg)", 20),
		ink: [c.text, c.muted],
		body: (data) => {
			const { list, login } = data;
			const [high, top, end] = [84, 78, 236];
			const line = partsOf(list, high);
			const streams = list.map((one, i) => {
				const { from, long } = line[i]!;
				const wide = Math.max(3, long * 0.62);
				// The ends share the height, with room for a name each.
				const y = list.length === 1 ? top + high / 2 : 70 + (i * 112) / (list.length - 1);
				const [a, b] = [top + from, top + from + Math.max(1.5, long)];
				return {
					stream: html`<path d="M0 ${f(a)}C90 ${f(a)} 120 ${f(y - wide / 2)} ${end} ${f(y - wide / 2)}a${f(wide / 2)} ${f(wide / 2)} 0 0 1 0 ${f(wide)}C120 ${f(y + wide / 2)} 90 ${f(b)} 0 ${f(b)}Z" fill="url(#stream${i})" fill-opacity="0.94"/>`,
					name: html`${text(268, f(y + 4.5), clip(one.name, 10), c.text, { size: 13 })}${text(370, f(y + 4.5), one.share, c.text, { size: 13, weight: 700, end: true })}`,
				};
			});
			return html`<g clip-path="url(#card)">${streams.map(({ stream }) => stream).reverse()}</g>${streams.map(({ name }) => name)}${text(20, 34, "Top languages", c.text, { size: 17, weight: 700 })}${text(20, 52, `In ${plural(data.all, "repository", "repositories")}`, c.muted, { size: 12 })}${text(370, 34, `@${clip(login, 20)}`, c.muted, { size: 12, end: true })}`;
		},
	};
}
