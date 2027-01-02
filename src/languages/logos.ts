import { html, raw } from "hono/html";
import { languageSlug, number, plural, SMALL_CARD } from "../../public/shared.js";
import type { UserDetail } from "../api";
import { clip, COLORS, FONT, GAP, type Theme } from "../draw";
import { box, f, H, repositories, type Style, text, W } from "./card";
import { LOGOS } from "./logos-data";

/** Whether dark ink reads better on a color than white. */
const isPale = (color: string) => {
	const [r, g, b] = [1, 3, 5].map((at) => parseInt(color.slice(at, at + 2), 16));
	return r! * 0.299 + g! * 0.587 + b! * 0.114 > 165;
};

/** Logos that are a whole square, with the color of the letters cut out of it. */
const SQUARES: Record<string, string> = { JavaScript: "#000000", TypeScript: "#ffffff" };

const colorsOf = (dark: boolean) =>
	dark
		? { bg: "#131417", line: "#2a2c31", edge: "#ffffff", other: "#2b2e35", text: "#ffffff", muted: "#a3a7b0" }
		: { bg: "#ffffff", line: "#dfe2e7", edge: "#000000", other: "#e8ebef", text: "#15171b", muted: "#626873" };

/**
 * Only the logo, in the middle of its tile and `part` as wide, or else the first letter, and dots for the rest. Letters that
 * stand on a logo have the color `under` it.
 */
export function glyph(name: string, x: number, y: number, side: number, part: number, ink: string, under: string) {
	const [, path, large, letters] = LOGOS[name] ?? [];
	const middle = [x + side / 2, y + side / 2] as const;
	// Of the 48 about 26 are the logo, and the rest is the space around it.
	const [units, whole] = large ? [48, part * 1.86] : [24, part];
	if (path) return html`<g transform="translate(${f(x + (side * (1 - whole)) / 2)} ${f(y + (side * (1 - whole)) / 2)}) scale(${((side * whole) / units).toFixed(3)})" fill="${ink}"><path d="${path}"/>${letters && html`<path d="${letters}" fill="${under}"/>`}</g>`;
	if (name === "Other") return [-1, 0, 1].map((i) => html`<circle cx="${f(middle[0] + i * side * 0.2)}" cy="${f(middle[1])}" r="${f(side * 0.06)}" fill="${ink}"/>`);
	return text(f(middle[0]), f(middle[1] + side * 0.17), [...name].length < 4 ? name : [...name][0], ink, { size: f(side * 0.48), weight: 700, middle: true });
}

/** A language's logo on a tile of its color. */
function tile(name: string, x: number, y: number, side: number, c: ReturnType<typeof colorsOf>) {
	const [color, path] = LOGOS[name] ?? [name === "Other" ? c.other : (COLORS[name] ?? "#5b6475")];
	const r = f(side * 0.22);
	const square = SQUARES[name];
	const sign = square
		? html`<svg x="${f(x)}" y="${f(y)}" width="${f(side)}" height="${f(side)}" viewBox="0 0 24 24"><clipPath id="${name}"><rect width="24" height="24" rx="5.28"/></clipPath><path d="${path}" fill="${color}" clip-path="url(#${name})"/></svg>`
		: glyph(name, x, y, side, 0.6, name === "Other" ? c.muted : isPale(color) ? "#15171b" : "#ffffff", color);
	return html`${square ? box(x + 0.75, y + 0.75, side - 1.5, side - 1.5, square, r) : box(x, y, side, side, color, r)}${sign}${box(x + 0.5, y + 0.5, side - 1, side - 1, "none", r, `stroke="${c.edge}" stroke-opacity="0.14"`)}`;
}

/** The logo of each language on a tile, whose area is the language's share. Below 20 pixels a logo can't be told. */
export function logos(dark: boolean): Style {
	const c = colorsOf(dark);
	return {
		back: html`${box(0, 0, W, H, c.bg, 20)}${box(0.5, 0.5, W - 1, H - 1, "none", 19.5, `stroke="${c.line}"`)}`,
		ink: [c.text, c.muted],
		body: (data) => {
			const { list, first, others, all, login } = data;
			const [left, room, bottom] = [20, W - 40, 150];
			const title = html`${text(left, 34, "Top languages", c.text, { size: 15, weight: 600 })}${text(W - left, 34, `@${clip(login, 20)}`, c.muted, { size: 12, end: true })}`;
			if (!others.length) return html`${title}${tile(first.name, left, 66, 104, c)}${text(144, 106, clip(first.name, 16), c.text, { size: 24, weight: 600 })}${text(144, 130, repositories(data), c.muted)}${text(144, 156, first.share, c.text, { size: 18, weight: 700 })}`;
			// A column is as wide as its tile, but leaves room for the name. As large as they can be, at most 96.
			const column = (side: number) => Math.max(side, 58);
			let most = 96;
			const sides = () => list.map(({ size }) => Math.max(20, most * Math.sqrt(size)));
			const taken = () => sides().reduce((sum, side) => sum + column(side), 0);
			while (taken() + (list.length - 1) * 6 > room) most--;
			const gap = Math.min(28, (room - taken()) / (list.length - 1));
			let x = left;
			return html`${title}${list.map((one, i) => {
				const side = sides()[i]!;
				const at = x;
				x += column(side) + gap;
				return html`${tile(one.name, at, bottom - side, side, c)}${text(f(at), 168, clip(one.name, Math.floor(column(side) / 5.8)), c.muted, { size: 11 })}${text(f(at), 186, one.share, c.text, { size: 14, weight: 700 })}`;
			})}${list.length < 4 && text(W - left, 186, `In ${plural(all, "repository", "repositories")}`, c.muted, { size: 11, end: true })}`;
		},
	};
}

/** One language as a small card, by its name in the address. READMEs keep that, so there is also a picture if it isn't used any more. */
export function languageLogo(user: UserDetail, slug: string, theme: Theme): string {
	const c = colorsOf(theme === "dark");
	const all = user.languages.reduce((sum, { repos }) => sum + repos, 0);
	const used = user.languages.find(({ name }) => languageSlug(name) === slug);
	const name = used?.name ?? Object.keys(LOGOS).find((one) => languageSlug(one) === slug) ?? slug;
	const share = used ? `${Math.round((used.repos / all) * 100)}%` : "";
	const note = used ? `${number(used.repos)} of ${plural(all, "repository", "repositories")}` : all ? "In no repository at the moment" : "Languages will show here soon";
	const label = `${name} of @${user.login}: ${used ? `${share}, ${note}` : note}`;
	const { width, height } = SMALL_CARD;
	const [right, wide] = [width - 20, 84];
	return String(
		html`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${label}"><title>${label}</title><style>${raw(`text { font-family: ${FONT}; }`)}</style>${box(0.5, 0.5, width - 1, height - GAP - 1, c.bg, 17.5, `stroke="${c.line}"`)}${tile(name, 16, 16, 56, c)}${text(88, 40, clip(name, used ? 18 : 28), c.text, { size: 17, weight: 600 })}${text(88, 61, note, c.muted)}${used && html`${text(right, 41, share, c.text, { size: 19, weight: 700, end: true })}${box(right - wide, 54, wide, 5, c.other, 2.5)}${box(right - wide, 54, Math.max(5, (used.repos / all) * wide), 5, c.text, 2.5)}`}</svg>`,
	);
}
