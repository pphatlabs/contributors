import { html, raw } from "hono/html";
import { number, plural, TALL_CARD } from "../../public/shared.js";
import { GAP } from "../draw";

/** What the styles of the languages card are drawn with. */

export const [W, H] = [TALL_CARD.width, TALL_CARD.height - GAP];

export type Language = { name: string; repos: number; share: string; /** Of all, and of the top one, from 0 to 1. */ part: number; size: number };
export interface Data {
	login: string;
	all: number;
	first: Language;
	others: Language[];
	list: Language[];
}
export interface Style {
	css?: string;
	defs?: unknown;
	/** Also there when there is nothing to show yet. */
	back: unknown;
	/** The colors of that text. */
	ink: [text: string, muted: string];
	body: (data: Data) => unknown;
}

type TextOptions = { size?: number; weight?: number; end?: boolean; middle?: boolean; kind?: string; more?: string };
export const text = (x: number, y: number, what: unknown, fill: string, { size = 12.5, weight = 400, end, middle, kind, more = "" }: TextOptions = {}) =>
	html`<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" fill="${fill}"${end || middle ? raw(` text-anchor="${end ? "end" : "middle"}"`) : ""}${kind ? raw(` class="${kind}"`) : ""} ${raw(more)}>${what}</text>`;
export const box = (x: number, y: number, w: number, h: number, fill: string, r = 0, more = "") => html`<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" rx="${r}" fill="${fill}" ${raw(more)}/>`;
export const f = (value: number) => Number(value.toFixed(1));
/** A size at which a name fits: letters are about 0.6 as wide as high. */
export const fit = (name: string, room: number, most: number, wide = 0.6) => f(Math.min(most, room / (Math.max(1, [...name].length) * wide)));
/** Where each part of a line begins and how long it is, all together `room`. */
export const partsOf = (list: Language[], room: number) => {
	let at = 0;
	return list.map(({ part }) => {
		const from = at;
		at += part * room;
		return { from, long: part * room };
	});
};
export const repositories = ({ all, first }: Data) => `${number(first.repos)} of ${plural(all, "repository", "repositories")}`;
export const wholeCard = (r: number) => html`<clipPath id="card"><rect width="${W}" height="${H}" rx="${r}"/></clipPath>`;

/** The left, right and top of a block in space. */
export type Sides = [left: string, right: string, top: string];
export const ACROSS = Math.cos(Math.PI / 6);
/** A block from its lowest corner, the one in front: `w` goes back to the left, `d` back to the right. */
export const block = (x: number, y: number, w: number, d: number, h: number, [one, two, top]: Sides) =>
	html`<path d="M${f(x)} ${f(y)}l${f(-w * ACROSS)} ${f(-w / 2)}v${f(-h)}l${f(w * ACROSS)} ${f(w / 2)}z" fill="${one}"/><path d="M${f(x)} ${f(y)}l${f(d * ACROSS)} ${f(-d / 2)}v${f(-h)}l${f(-d * ACROSS)} ${f(d / 2)}z" fill="${two}"/><path d="M${f(x)} ${f(y - h)}l${f(-w * ACROSS)} ${f(-w / 2)}l${f(d * ACROSS)} ${f(-d / 2)}l${f(w * ACROSS)} ${f(w / 2)}z" fill="${top}"/>`;
