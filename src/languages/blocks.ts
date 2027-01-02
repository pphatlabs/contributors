import { html } from "hono/html";
import { clip } from "../draw";
import { box, fit, H, partsOf, repositories, type Style, text, W, wholeCard } from "./card";

/** Flat tiles in bright colors that fill the card, and a strip with the exact shares. */
export function blocks(dark: boolean): Style {
	const [ink, white, coral, peach, yellow, blue, violet, green, pink] = ["#14102b", "#ffffff", "#ff5c42", "#ff8f6b", "#ffd21f", "#2743f5", "#6a2cf0", "#1fdc93", "#ff8ccf"];
	const tiles: [string, string][] = [[blue, white], [yellow, ink], [green, ink], [violet, white]];
	const c = dark ? { bg: "#1a1533", text: white, muted: "#c3bbe8" } : { bg: "#efeaff", text: ink, muted: "#544c7a" };
	return {
		defs: wholeCard(18),
		back: html`<g clip-path="url(#card)">${box(0, 0, W, H, c.bg)}</g>`,
		ink: [c.text, c.muted],
		body: (data) => {
			const { first, others, list, login } = data;
			const [wide, high, strips] = [others.length ? 196 : W, 180, 184];
			const name = clip(first.name, 16);
			const rows = Math.ceil(others.length / 2);
			const rest = others.map((one, i) => {
				const alone = others.length % 2 === 1 && i === others.length - 1;
				const [w, h] = [alone ? W - wide : (W - wide) / 2, high / rows];
				const [x, y] = [wide + (i % 2) * w, Math.floor(i / 2) * h];
				const [fill, on] = tiles[i]!;
				const label = clip(one.name, 12);
				return html`${box(x, y, w, h, fill)}${text(x + 11, y + h - 32, label, on, { size: fit(label, w - 18, 13), weight: 600 })}${text(x + 11, y + h - 11, one.share, on, { size: 21, weight: 800 })}`;
			});
			const strip = partsOf(list, W).map(({ from, long }, i) => box(from, strips, long + 0.5, H - strips, [coral, ...tiles.map(([fill]) => fill)][i]!));
			return html`<g clip-path="url(#card)">${box(0, 0, wide, high, coral)}<g fill="none" stroke-width="20"><circle cx="${wide}" cy="0" r="74" stroke="${peach}"/><circle cx="${wide}" cy="0" r="54" stroke="${yellow}"/><circle cx="${wide}" cy="0" r="34" stroke="${pink}"/></g>${rest}${box(0, high, W, H - high, c.bg)}${strip}</g>${text(16, 29, `@${clip(login, 12)}`, ink, { size: 12, weight: 600 })}${text(14, 112, first.share, ink, { size: 52, weight: 800, more: `letter-spacing="-2"` })}${text(16, 142, name, ink, { size: fit(name, wide - 30, 22), weight: 800 })}${text(16, 164, repositories(data), ink, { size: 12, weight: 600 })}`;
		},
	};
}
