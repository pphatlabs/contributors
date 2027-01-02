import { html } from "hono/html";
import { number } from "../../public/shared.js";
import { clip, cutBox, MONO } from "../draw";
import { box, f, fit, H, partsOf, type Style, text, W } from "./card";

/** A file from a cyberpunk game, with the name out of line and a charge bar. */
export function cyberpunk(dark: boolean): Style {
	const [yellow, black, cyan, red, white, grey] = ["#fcee0a", "#0b0c10", "#02d7f2", "#ff003c", "#f6f6ee", "#8f8f80"];
	const c = dark ? { bg: black, ink: yellow, text: white, muted: "#a3a38f", panel: "#17191f" } : { bg: yellow, ink: black, text: black, muted: "#4d4900", panel: black };
	const colors = [yellow, cyan, red, white, grey];
	return {
		css: `.mono { font-family: ${MONO}; letter-spacing: 0.5px; }`,
		defs: html`<pattern id="hazard" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="12" fill="${c.ink}"/></pattern>`,
		back: html`<polygon points="${cutBox(0, 0, W, H, 24)}" fill="${c.bg}"/><polygon points="${cutBox(1.5, 1.5, W - 3, H - 3, 23.4)}" fill="none" stroke="${c.ink}" stroke-width="3"/>${text(20, 29, "LANGUAGE FILE", c.muted, { size: 11, kind: "mono" })}<rect x="250" y="20" width="96" height="10" fill="url(#hazard)"/>`,
		ink: [c.text, c.muted],
		body: (data) => {
			const { first, others, list, login } = data;
			const name = clip(first.name, 16).toUpperCase();
			const size = fit(name, 250, 30, 0.72);
			const loud = (shift: number, fill: string) => text(20 + shift, 65, name, fill, { size, weight: 800 });
			const bar = partsOf(list, 322).map(({ from, long }, i) => html`<path d="M${f(34 + from)} 110h${f(Math.max(1.5, long - 3))}v15h${f(-Math.max(1.5, long - 3))}z" fill="${colors[i]}"/>`);
			const names = others.map((one, i) => {
				const [x, y] = [34 + (i % 2) * 168, 149 + Math.floor(i / 2) * 20];
				return html`${box(x, y - 9, 4, 11, colors[i + 1]!)}${text(x + 11, y, clip(one.name, 14).toUpperCase(), white, { size: 11, kind: "mono" })}${text(x + 154, y, one.share, white, { size: 11, weight: 700, end: true, kind: "mono" })}`;
			});
			return html`${loud(-2, cyan)}${loud(2, red)}${loud(0, c.text)}${text(370, 65, first.share, c.ink, { size: 30, weight: 800, end: true })}${text(20, 86, `@${clip(login, 20)} // ${number(first.repos)} OF ${number(data.all)} REPOS`, dark ? cyan : c.text, { size: 11, kind: "mono" })}<polygon points="${cutBox(20, 98, 350, 86, 14)}" fill="${c.panel}"/>${bar}${names}`;
		},
	};
}
