import { html } from "hono/html";
import { clip, SERIF } from "../draw";
import { box, f, H, repositories, type Sides, type Style, text, W, wholeCard } from "./card";

/** On a wooden desk: a brass plate, a typed note, and a pencil for each language. */
export function desk(dark: boolean): Style {
	const c = dark ? { wood: ["#5b3a24", "#3a2314"], grain: "0.07 0.03 0.01", gap: "#160b05" } : { wood: ["#e3bd88", "#c99a60"], grain: "0.42 0.24 0.09", gap: "#7d5227" };
	const [red, green, blue] = c.grain.split(" ");
	const pencils: Sides[] = [["#2f6fb5", "#4b8fd6", "#1f5390"], ["#d9a31c", "#f3c64a", "#a87a0c"], ["#c33c2b", "#e2604e", "#93281b"], ["#2f8a55", "#4fae75", "#1f653c"], ["#6d6a66", "#918d87", "#4d4a47"]];
	return {
		css: `.serif { font-family: ${SERIF}; } .type { font-family: "Courier New", Courier, monospace; }`,
		defs: html`<linearGradient id="wood" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${c.wood[0]}"/><stop offset="1" stop-color="${c.wood[1]}"/></linearGradient><linearGradient id="brass" x1="0" y1="0" x2="1" y2="0.5"><stop stop-color="#f6e3a1"/><stop offset="0.3" stop-color="#d2a942"/><stop offset="0.52" stop-color="#f3dc8f"/><stop offset="0.75" stop-color="#b98a2b"/><stop offset="1" stop-color="#8f661a"/></linearGradient><linearGradient id="paper" x1="0" y1="0" x2="0.3" y2="1"><stop stop-color="#fffdf5"/><stop offset="1" stop-color="#efe6cf"/></linearGradient><filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.006 0.16" numOctaves="3" seed="7"/><feColorMatrix values="0 0 0 0 ${red} 0 0 0 0 ${green} 0 0 0 0 ${blue} 0 0 0 2.6 -0.95"/></filter><filter id="drop" x="-10%" y="-30%" width="120%" height="180%"><feDropShadow dx="1" dy="3" stdDeviation="2.5" flood-color="#000000" flood-opacity="0.45"/></filter>${wholeCard(16)}`,
		back: html`<g clip-path="url(#card)">${box(0, 0, W, H, "url(#wood)")}<rect width="${W}" height="${H}" filter="url(#grain)"/>${box(0, 69, W, 1.5, c.gap, 0, `fill-opacity="0.7"`)}${box(0, 137, W, 1.5, c.gap, 0, `fill-opacity="0.7"`)}</g>${box(16, 14, 358, 46, "url(#brass)", 5, `filter="url(#drop)"`)}${box(20, 18, 350, 38, "none", 3, `stroke="#6d5214" stroke-opacity="0.6"`)}`,
		ink: ["#3d2b06", dark ? "#e2c7a0" : "#4d2d12"],
		body: (data) => {
			const { first, list, login } = data;
			const engraved = (x: number, y: number, what: string, size: number, end = false) => html`${text(x, y + 1, what, "#fff3c4", { size, end, kind: "serif" })}${text(x, y, what, "#3d2b06", { size, end, kind: "serif" })}`;
			const [paper, step] = [76, 22];
			const rows = list.map((one, i) => {
				const y = paper + 18 + i * step;
				const [edge, body, low] = pencils[i]!;
				const [x, long] = [204, 24 + one.size * 118];
				return html`<rect x="18" y="${y + 6}" width="172" height="1" fill="#6f9ac4" fill-opacity="0.5"/>${text(40, y, clip(one.name, 11), "#4b4539", { size: 12.5, kind: "type" })}${text(182, y, one.share, "#211d16", { size: 12.5, weight: 700, end: true, kind: "type" })}<g filter="url(#drop)">${box(x - 8, y - 9, 9, 12, "#e79a94", 3)}${box(x, y - 9, 5, 12, "#c9ccd1")}${box(x + 5, y - 9, long, 4, body)}${box(x + 5, y - 5, long, 4, edge)}${box(x + 5, y - 1, long, 4, low)}<path d="M${f(x + 5 + long)} ${y - 9}l16 6l-16 6z" fill="#ecc998"/><path d="M${f(x + 16 + long)} ${y - 4.9}l5 1.9l-5 1.9z" fill="${low}"/></g>`;
			});
			return html`${engraved(34, 45, clip(first.name, 16), 22)}${engraved(356, 36, `@${clip(login, 16)}`, 11, true)}${engraved(356, 50, repositories(data), 11, true)}<rect x="18" y="${paper}" width="172" height="${list.length * step + 6}" fill="url(#paper)" filter="url(#drop)"/><path d="M34 ${paper}v${list.length * step + 6}" stroke="#d9534f" stroke-opacity="0.55"/>${rows}`;
		},
	};
}
