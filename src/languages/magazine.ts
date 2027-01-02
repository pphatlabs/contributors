import { html } from "hono/html";
import { clip, SERIF } from "../draw";
import { box, fit, H, repositories, type Style, text, W } from "./card";

/** A page of a magazine: a masthead, a large headline and a table with fine lines. */
export function magazine(dark: boolean): Style {
	const c = dark ? { paper: "#151413", ink: "#f4efe6", muted: "#aea69a", rule: "#3d3935", red: "#ff6b52" } : { paper: "#f7f3ea", ink: "#191714", muted: "#6a6257", rule: "#cfc6b6", red: "#c42f1b" };
	const serif = { kind: "serif" };
	return {
		css: `.serif { font-family: ${SERIF}; }`,
		back: html`${box(0, 0, W, H, c.paper)}${box(0.5, 0.5, W - 1, H - 1, "none", 0, `stroke="${c.rule}"`)}${text(20, 30, "Languages", c.ink, { size: 17, ...serif })}${box(20, 39, 350, 2.5, c.ink)}${box(20, 44, 350, 0.8, c.ink)}`,
		ink: [c.ink, c.muted],
		body: (data) => {
			const { first, others, login } = data;
			const name = clip(first.name, 16);
			const wide = others.length ? 186 : 350;
			const rows = others.map((one, i) => {
				const y = 75 + i * 31;
				return html`${i > 0 && box(228, y - 20, 142, 0.8, c.rule)}${text(228, y, clip(one.name, 14), c.ink, { size: 14, ...serif })}${text(370, y, one.share, c.ink, { size: 14, end: true, ...serif })}`;
			});
			return html`${text(370, 30, `@${clip(login, 24)}`, c.muted, { size: 11.5, end: true, ...serif })}${text(20, 68, "No. 1", c.red, { size: 15, ...serif })}${text(18, 130, first.share.replace("%", ""), c.ink, { size: 76, more: `letter-spacing="-3"`, ...serif })}${text(21 + (first.share.length - 1) * 35, 106, "%", c.red, { size: 30, ...serif })}${text(20, 164, name, c.ink, { size: fit(name, wide, 27, 0.52), ...serif })}${text(20, 184, `in ${repositories(data)}`, c.muted, { size: 12, more: `font-style="italic"`, ...serif })}${others.length > 0 && box(214, 56, 0.8, 130, c.rule)}${rows}`;
		},
	};
}
