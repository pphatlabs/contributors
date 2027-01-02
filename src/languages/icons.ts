import { html } from "hono/html";
import { plural } from "../../public/shared.js";
import { clip, COLORS } from "../draw";
import { box, f, H, type Language, repositories, type Style, text, W } from "./card";
import { LOGOS } from "./logos-data";
import { glyph } from "./logos";

const channels = (color: string) => [1, 3, 5].map((at) => parseInt(color.slice(at, at + 2), 16));
/** `part` of the second color in the first. */
const mix = (one: string, two: string, part: number) => {
	const to = channels(two);
	return `#${channels(one).map((value, i) => Math.round(value + (to[i]! - value) * part).toString(16).padStart(2, "0")).join("")}`;
};
const light = (color: string) => {
	const [r, g, b] = channels(color).map((value) => (value / 255 <= 0.04045 ? value / 255 / 12.92 : ((value / 255 + 0.055) / 1.055) ** 2.4));
	return r! * 0.2126 + g! * 0.7152 + b! * 0.0722;
};
const contrast = (one: string, two: string) => {
	const [low, high] = [light(one), light(two)].sort((a, b) => a - b);
	return (high! + 0.05) / (low! + 0.05);
};

/** As the tiles of https://github.com/pphatdev/icons: a corner of 15 on a side of 44.6, a tenth of the icon's color, and an icon of 24. */
const [CORNER, TINT, ICON] = [0.336, 0.1, 0.538];

/** The languages as icons of pphatdev/icons. The line around each is its share. */
export function icons(dark: boolean): Style {
	const c = dark ? { bg: "#101114", line: "#26282d", far: "#ffffff", least: 4.5, text: "#ffffff", muted: "#a1a5ae" } : { bg: "#ffffff", line: "#e0e3e8", far: "#000000", least: 3, text: "#14161a", muted: "#616772" };
	/** The color of a language, but far enough from the card to be seen: Rust is black, and JavaScript is pale yellow. Yellow with black turns to olive, so it gets amber. */
	const inkOf = (name: string) => {
		const color = name === "Other" ? c.muted : (LOGOS[name]?.[0] ?? COLORS[name] ?? "#7a8496");
		const [red, green, blue] = channels(color);
		const far = !dark && red! > 200 && green! > 150 && blue! < 100 ? "#a34f00" : c.far;
		let part = 0;
		let ink = color;
		while (part < 1 && contrast(ink, mix(c.bg, ink, TINT)) < c.least) ink = mix(color, far, (part += 0.05));
		return ink;
	};
	/** The line is `wide`, and as far from the tile. It begins at the top in the middle. */
	const icon = ({ name, part }: Language, x: number, y: number, side: number, wide: number) => {
		const ink = inkOf(name);
		const tint = mix(c.bg, ink, TINT);
		const [out, r] = [wide * 1.5, side * CORNER + wide * 1.5];
		const [left, top, long] = [x - out, y - out, side + out * 2];
		const straight = f(long - r * 2);
		const around = `M${f(left + long / 2)} ${f(top)}h${f((long - r * 2) / 2)}a${f(r)} ${f(r)} 0 0 1 ${f(r)} ${f(r)}v${straight}a${f(r)} ${f(r)} 0 0 1 ${f(-r)} ${f(r)}h${-straight}a${f(r)} ${f(r)} 0 0 1 ${f(-r)} ${f(-r)}v${-straight}a${f(r)} ${f(r)} 0 0 1 ${f(r)} ${f(-r)}z`;
		const length = (long - r * 2) * 4 + Math.PI * 2 * r;
		return html`${box(x, y, side, side, tint, f(side * CORNER))}${glyph(name, x, y, side, ICON, ink, tint)}<path d="${around}" fill="none" stroke="${mix(c.bg, ink, 0.2)}" stroke-width="${wide}"/><path d="${around}" fill="none" stroke="${ink}" stroke-width="${wide}" stroke-dasharray="${f(part * length)} ${f(length + 1)}"/>`;
	};
	return {
		back: html`${box(0, 0, W, H, c.bg, 20)}${box(0.5, 0.5, W - 1, H - 1, "none", 19.5, `stroke="${c.line}"`)}`,
		ink: [c.text, c.muted],
		body: (data) => {
			const { first, others, login } = data;
			if (!others.length) return html`${icon(first, 32, 46, 112, 4)}${text(172, 84, `@${clip(login, 20)}`, c.muted, { size: 12 })}${text(172, 114, clip(first.name, 14), c.text, { size: 24, weight: 600 })}${text(172, 138, repositories(data), c.muted)}`;
			// Two in a row, or one if there are so few that they have the room.
			const [columns, small] = others.length > 2 ? [2, 40] : [1, 52];
			const rows = Math.ceil(others.length / columns);
			const row = 84;
			// One alone is beside the middle of the big one.
			const middle = others.length > 1 ? H / 2 : 76;
			return html`${icon(first, 26, 26, 100, 4)}${text(20, 160, clip(first.name, 13), c.text, { size: 16, weight: 600 })}${text(20, 180, `${first.share} of ${plural(data.all, "repository", "repositories")}`, c.muted, { size: 12 })}${others.map((one, i) => {
				const [x, y] = [columns > 1 ? 160 + (i % 2) * 112 : 172, middle - (rows * row) / 2 + Math.floor(i / columns) * row + (row - small) / 2];
				return html`${icon(one, x, y, small, 2.5)}${text(x + small + 11, f(y + small / 2 - 3), one.share, c.text, { size: 15, weight: 600 })}${text(x + small + 11, f(y + small / 2 + 14), clip(one.name, columns === 1 ? 22 : one.name.length > 10 ? 9 : 10), c.muted, { size: 11 })}`;
			})}`;
		},
	};
}
