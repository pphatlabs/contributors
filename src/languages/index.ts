import { html, raw } from "hono/html";
import { LANGUAGE_CARDS, TALL_CARD } from "../../public/shared.js";
import type { UserDetail } from "../api";
import { FONT, type Theme, topLanguages } from "../draw";
import { type Style, text, W } from "./card";
import * as styles from "./styles";

/** The card with that id, or undefined if it isn't one of these. */
export function styledLanguages(user: UserDetail, id: string, theme: Theme): string | undefined {
	const style = LANGUAGE_CARDS.find((card) => card.id === id)?.style;
	const draw = style ? (styles as Record<string, (dark: boolean) => Style>)[style] : undefined;
	if (!draw) return undefined;
	const { all, list: found, none, label } = topLanguages(user, theme);
	const { css = "", defs, back, ink, body } = draw(theme === "dark");
	const most = Math.max(1, ...found.map(({ repos }) => repos));
	const list = found.map(({ name, repos, share }) => ({ name, repos, share, part: repos / all, size: repos / most }));
	const [first, ...others] = list;
	// Below the middle, as some have a frame or a title above.
	const inside = first ? body({ login: user.login, all, first, others, list }) : text(W / 2, 122, none, ink[1], { size: 13.5, middle: true });
	return String(
		html`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${TALL_CARD.height}" viewBox="0 0 ${W} ${TALL_CARD.height}" role="img" aria-label="${label}"><title>${label}</title><style>${raw(`text { font-family: ${FONT}; } ${css} @media (prefers-reduced-motion: reduce) { * { animation: none !important; } }`)}</style><defs>${defs}</defs>${back}${inside}</svg>`,
	);
}
