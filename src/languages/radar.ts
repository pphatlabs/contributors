import { html } from "hono/html";
import { number } from "../../public/shared.js";
import { clip, MONO } from "../draw";
import { ACROSS, box, f, H, type Style, text, W } from "./card";

/** A radar: the larger a language is, the nearer and the larger its dot. */
export function radar(dark: boolean): Style {
	const c = dark
		? { bg: ["#07101f", "#010204"], line: "#19b5f1", text: "#ffffff", muted: "#9aa7b4", panel: "#10161f", grid: 0.07, hot: "#ffb347" }
		: { bg: ["#ffffff", "#dcebf5"], line: "#0878ab", text: "#0b2230", muted: "#4c6373", panel: "#ffffff", grid: 0.1, hot: "#c65a00" };
	const [x, y, r] = [104, 102, 84];
	const corner = (px: number, py: number, dx: number, dy: number) => `M${px} ${py + dy * 12}V${py}H${px + dx * 12}`;
	const display = html`<g fill="none" stroke="${c.line}"><circle cx="${x}" cy="${y}" r="${r}" stroke-opacity="0.8"/><circle cx="${x}" cy="${y}" r="${r * 0.68}" stroke-opacity="0.4"/><circle cx="${x}" cy="${y}" r="${r * 0.36}" stroke-opacity="0.4"/><path d="M${x - r} ${y}H${x + r}M${x} ${y - r}V${y + r}" stroke-opacity="0.25"/></g><path class="sweep" d="M${x} ${y}V${y - r}A${r} ${r} 0 0 1 ${f(x + r * ACROSS)} ${y - r / 2}Z" fill="url(#beam)"/>${box(206, 16, 168, 172, c.panel, 0, `fill-opacity="0.85"`)}<path d="${corner(206, 16, 1, 1)}${corner(374, 16, -1, 1)}${corner(206, 188, 1, -1)}${corner(374, 188, -1, -1)}" fill="none" stroke="${c.line}" stroke-width="2"/>${text(218, 37, "LANGUAGES", c.line, { size: 12, weight: 700, more: `letter-spacing="1"` })}${box(206, 47, 168, 1, c.line, 0, `fill-opacity="0.35"`)}`;
	return {
		css: `.mono { font-family: ${MONO}; } .sweep { transform-origin: ${x}px ${y}px; animation: sweep 8s linear infinite; } @keyframes sweep { to { transform: rotate(360deg); } }`,
		defs: html`<radialGradient id="space"><stop stop-color="${c.bg[0]}"/><stop offset="1" stop-color="${c.bg[1]}"/></radialGradient><linearGradient id="beam" x1="0" y1="1" x2="1" y2="0"><stop stop-color="${c.line}" stop-opacity="0"/><stop offset="1" stop-color="${c.line}" stop-opacity="0.5"/></linearGradient><pattern id="grid" width="26" height="26" patternUnits="userSpaceOnUse"><path d="M26 0H0V26" fill="none" stroke="${c.line}" stroke-opacity="${c.grid}"/></pattern>`,
		back: html`${box(0, 0, W, H, "url(#space)", 12)}${box(0, 0, W, H, "url(#grid)", 12)}`,
		ink: [c.text, c.muted],
		body: (data) => {
			const { list, login } = data;
			const dots = list.map((one, i) => {
				const angle = ((i * 140 - 50) * Math.PI) / 180;
				const far = (1 - one.size * 0.72) * (r - 12);
				const [px, py, size] = [f(x + Math.cos(angle) * far), f(y + Math.sin(angle) * far), 9 + one.size * 9];
				const color = i ? c.line : c.hot;
				return html`<circle cx="${px}" cy="${py}" r="${f(size + 4)}" fill="${color}" fill-opacity="0.22"/><circle cx="${px}" cy="${py}" r="${f(size)}" fill="${color}"/>${text(px, py + 4, i + 1, dark ? "#03131c" : "#ffffff", { size: 11.5, weight: 800, middle: true })}`;
			});
			const rows = list.map((one, i) => html`${text(218, 89 + i * 22, i + 1, i ? c.line : c.hot, { size: 12, weight: 700, kind: "mono" })}${text(234, 89 + i * 22, clip(one.name, 13), c.text, { size: 12.5 })}${text(362, 89 + i * 22, one.share, i ? c.text : c.hot, { size: 12.5, weight: 700, end: true })}`);
			return html`${display}${dots}${text(218, 66, `> ${clip(login, 12)}: ${number(data.all)} repos`, c.muted, { size: 10.5, kind: "mono" })}${rows}`;
		},
	};
}
