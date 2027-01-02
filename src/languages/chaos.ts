import { html } from "hono/html";
import { number } from "../../public/shared.js";
import { clip, FONT, MONO, SERIF } from "../draw";
import { box, f, H, type Style, text, W, wholeCard } from "./card";

/** Everything at once: letters cut from papers, a burst and stickers. */
export function chaos(dark: boolean): Style {
	const [ink, white, pink, lime, cyan, orange, violet, yellow] = ["#140a24", "#ffffff", "#ff3d9a", "#c8ff1a", "#27e0ff", "#ff8a1f", "#7a35ff", "#ffe81f"];
	const c = dark ? { bg: "#1a0b33", blobs: ["#a3126b", "#3d1bb8", "#066a80"], blob: 0.85, doodle: lime, text: white } : { bg: "#ffd1ea", blobs: ["#ff8ac6", "#ffe45c", "#7be9ff"], blob: 0.95, doodle: violet, text: ink };
	const papers: [string, string][] = [[pink, white], [white, ink], [lime, ink], [ink, yellow], [cyan, ink]];
	return {
		css: `.cut0 { font-family: Impact, "Arial Black", ${FONT}; } .cut1 { font-family: ${SERIF}; } .cut2 { font-family: "Comic Sans MS", "Marker Felt", ${FONT}; } .cut3 { font-family: ${MONO}; }`,
		defs: html`${c.blobs.map((color, i) => html`<radialGradient id="blob${i}"><stop stop-color="${color}" stop-opacity="${c.blob}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`)}<pattern id="dots" width="13" height="13" patternUnits="userSpaceOnUse"><circle cx="6" cy="6" r="1.5" fill="${c.doodle}" fill-opacity="0.22"/></pattern>${wholeCard(20)}`,
		back: html`<g clip-path="url(#card)">${box(0, 0, W, H, c.bg)}<circle cx="40" cy="180" r="170" fill="url(#blob0)"/><circle cx="330" cy="20" r="170" fill="url(#blob1)"/><circle cx="300" cy="210" r="130" fill="url(#blob2)"/>${box(0, 0, W, H, "url(#dots)")}</g><path d="M214 88q7 -12 14 0t14 0t14 0" fill="none" stroke="${orange}" stroke-width="4" stroke-linecap="round"/>`,
		ink: [c.text, c.text],
		body: (data) => {
			const { first, others, login } = data;
			const letters = [...clip(first.name, 16)];
			const step = Math.min(27, 234 / letters.length);
			const cuts = letters.map((letter, i) => {
				const [fill, on] = papers[i % papers.length]!;
				const [x, y] = [18 + i * step, 24 + (i % 2) * 5];
				if (letter === " ") return "";
				return html`<g transform="rotate(${[-6, 4, -3, 7, -5, 3][i % 6]} ${f(x + step / 2)} ${y + 17})">${box(x, y, step - 1, 34, fill, 2, `stroke="${ink}" stroke-width="1.5"`)}${text(f(x + step / 2 - 0.5), y + 25, letter, on, { size: f(step * 0.86), weight: 800, middle: true, kind: `cut${i % 4}` })}</g>`;
			});
			const burst = (x: number, y: number, r: number) => Array.from({ length: 32 }, (_, i) => { const [angle, far] = [(i * Math.PI) / 16, i % 2 ? r * 0.78 : r]; return `${f(x + Math.cos(angle) * far)},${f(y + Math.sin(angle) * far)}`; }).join(" ");
			const stickers = others.map((one, i) => {
				const [x, y] = [18 + (i % 2) * 182, 112 + Math.floor(i / 2) * 42];
				const [fill, on] = ([[cyan, ink], [orange, ink], [yellow, ink], [violet, white]] as const)[i]!;
				return html`<g transform="rotate(${[-3, 2, 2.5, -2][i]} ${x + 86} ${y + 16})">${box(x + 3, y + 4, 172, 32, ink, 9)}${box(x, y, 172, 32, fill, 9, `stroke="${ink}" stroke-width="2"`)}${text(x + 13, y + 21, clip(one.name, 13), on, { size: 13.5, weight: 700 })}${text(x + 160, y + 22, one.share, on, { size: 16, weight: 800, end: true })}</g>`;
			});
			return html`${cuts}${box(18, 74, 178, 22, ink, 11)}${text(30, 89, clip(`@${login}`, 24), white, { size: 11.5, weight: 600 })}<polygon points="${burst(326, 58, 54)}" transform="translate(4 5)" fill="${ink}"/><polygon points="${burst(326, 58, 54)}" fill="${pink}" stroke="${ink}" stroke-width="2"/><circle cx="326" cy="58" r="35" fill="${lime}" stroke="${ink}" stroke-width="2"/><g transform="rotate(-6 326 58)">${text(326, 63, first.share, ink, { size: 25, weight: 900, middle: true })}${text(326, 77, `${number(first.repos)} of ${number(data.all)}`, ink, { size: 10.5, weight: 700, middle: true })}</g>${stickers}`;
		},
	};
}
