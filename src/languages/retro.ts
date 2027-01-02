import { html } from "hono/html";
import { clip, FONT } from "../draw";
import { box, f, fit, H, repositories, type Style, text, W, wholeCard } from "./card";

/** The space age of the 1970s: stripes as long as the shares, under a sun with slats. */
export function retro(dark: boolean): Style {
	const [red, orange, mustard, teal] = ["#d8432e", "#ef7f2d", "#f6b83c", "#2b9c93"];
	const c = dark ? { sky: "#17213f", ink: "#fdf0d5", muted: "#c9bfa6", soft: "#7a7486" } : { sky: "#f8e9cb", ink: "#2a2145", muted: "#665a68", soft: "#a99db3" };
	const star = (x: number, y: number, r: number, color: string) => html`<path class="star" style="animation-delay:-${((x + y) % 40) / 10}s" d="M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}Z" fill="${color}"/>`;
	return {
		css: `.wide { font-family: Futura, "Century Gothic", "Avenir Next", ${FONT}; } .star { animation: star 4s ease-in-out infinite; } @keyframes star { 50% { opacity: 0.35; } }`,
		defs: html`<linearGradient id="sun" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${mustard}"/><stop offset="0.55" stop-color="${orange}"/><stop offset="1" stop-color="${red}"/></linearGradient>${wholeCard(20)}`,
		back: html`${box(0, 0, W, H, c.sky, 20)}${star(256, 30, 9, teal)}${star(372, 112, 7, red)}${star(264, 62, 5, c.ink)}${star(376, 22, 6, orange)}`,
		ink: [c.ink, c.muted],
		body: (data) => {
			const { first, list, login } = data;
			const name = clip(first.name, 16).toUpperCase();
			const colors = [red, orange, mustard, teal, c.soft];
			const bands = list.map((one, i) => {
				const y = 107 + i * 18;
				const long = 24 + one.size * 196;
				return html`<path d="M0 ${y}H${f(long - 7)}a7 7 0 0 1 0 14H0z" fill="${colors[i]}"/>${text(f(long + 10), y + 11.5, html`${clip(one.name, 15)} <tspan font-weight="700" fill="${c.ink}">${one.share}</tspan>`, c.muted, { size: 12 })}`;
			});
			const slats = [72, 80, 88].map((y, i) => box(278, y, 92, 1.6 + i, c.sky));
			return html`${text(22, 33, `@${clip(login, 24)}`, c.muted, { size: 12, weight: 600 })}${text(20, 64, name, c.ink, { size: fit(name, 226, 30, 0.7), weight: 800, kind: "wide", more: `font-style="italic"` })}${text(22, 86, `In ${repositories(data)}`, c.ink, { size: 12.5 })}<circle cx="324" cy="56" r="40" fill="url(#sun)"/>${slats}${text(324, 65, first.share, "#2a2145", { size: 25, weight: 800, middle: true, kind: "wide", more: `font-style="italic"` })}<g clip-path="url(#card)">${bands}</g>`;
		},
	};
}
