import { html } from "hono/html";
import { clip } from "../draw";
import { box, f, fit, H, repositories, type Style, text, W } from "./card";

/** Loud, flat blocks with thick outlines and hard shadows. */
export function neubrutalism(dark: boolean): Style {
	const [ink, paper, yellow, pink, blue, green, orange] = ["#000000", "#fffdf5", "#ffd60a", "#ff7ac6", "#5cc8ff", "#7bed8d", "#ff9b54"];
	const c = dark ? { bg: "#2b2350", text: paper, muted: "#d5cdf5", shade: paper, dot: 0.1 } : { bg: "#fff1d6", text: ink, muted: "#4a4336", shade: ink, dot: 0.13 };
	const colors = [pink, blue, green, orange];
	const slab = (x: number, y: number, w: number, h: number, fill: string) => html`${box(x + 5, y + 5, w, h, c.shade, 0, `stroke="${c.shade}" stroke-width="2.5"`)}${box(x, y, w, h, fill, 0, `stroke="${ink}" stroke-width="2.5"`)}`;
	return {
		defs: html`<pattern id="dots" width="14" height="14" patternUnits="userSpaceOnUse"><circle cx="7" cy="7" r="1.3" fill="${c.text}" fill-opacity="${c.dot}"/></pattern>`,
		back: html`${box(7, 7, W - 7, H - 7, c.shade)}${box(1.5, 1.5, W - 10, H - 10, c.bg)}${box(1.5, 1.5, W - 10, H - 10, "url(#dots)", 0, `stroke="${ink}" stroke-width="3"`)}`,
		ink: [c.text, c.muted],
		body: (data) => {
			const { first, others, login } = data;
			const wide = others.length ? 150 : 346;
			const name = clip(first.name, 16);
			const room = 154 / Math.max(1, others.length);
			const bars = others.map((one, i) => {
				const y = 19 + (i + 0.5) * room;
				return html`${text(194, f(y - 4), clip(one.name, 15), ink, { size: 12.5, weight: 700 })}${text(352, f(y - 4), one.share, ink, { size: 12.5, weight: 800, end: true })}${box(194, y + 2, Math.max(6, one.size * 158), 10, colors[i]!, 0, `stroke="${ink}" stroke-width="2"`)}`;
			});
			return html`${slab(16, 16, wide, 160, yellow)}${text(28, 38, `@${clip(login, 16)}`, ink, { size: 11.5, weight: 600 })}${text(26, 104, first.share, ink, { size: 54, weight: 800, more: `letter-spacing="-2"` })}${text(28, 138, name, ink, { size: fit(name, wide - 24, 22), weight: 800 })}${text(28, 160, repositories(data).replace("repositories", "repos"), ink, { size: 12, weight: 600 })}${others.length > 0 && slab(182, 16, 182, 160, paper)}${bars}`;
		},
	};
}
