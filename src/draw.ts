import { html } from "hono/html";
import type { UserDetail } from "./api";

/** What src/readme.ts and src/languages.ts both draw their cards with. */

export const FONT = `-apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans", Helvetica, Arial, sans-serif`;

export const THEMES = {
	dark: {
		bg: "#121212", glow: "#1b4a78", glow2: "#135a63", line: "rgb(255 255 255 / 0.1)", tile: "rgb(255 255 255 / 0.04)",
		text: "#ffffff", body: "#ededed", muted: "#a0a0a0", accent: "#55cfff",
		levels: ["rgb(255 255 255 / 0.06)", "rgb(14 92 196 / 0.6)", "rgb(29 146 240 / 0.8)", "#55cfff", "#a6ecff"],
	},
	light: {
		bg: "#ffffff", glow: "#cfe9fb", glow2: "#d8f1ef", line: "rgb(0 0 0 / 0.1)", tile: "rgb(0 0 0 / 0.025)",
		text: "#0d0d0d", body: "#26272b", muted: "#686c74", accent: "#0a78bd",
		levels: ["#eef0f3", "#c3e9fb", "#79caf1", "#2c9be0", "#0b62b5"],
	},
};
export type Theme = keyof typeof THEMES;

export const clip = (text: string, most: number) => ([...text].length > most ? `${[...text].slice(0, most - 1).join("")}…` : text);

/** Empty below a small card, as a README has no other way to keep them apart. It is part of the picture. */
export const GAP = 8;

/** GitHub's colors for the most common languages. Others get the accent. */
export const COLORS: Record<string, string> = {
	JavaScript: "#f1e05a", TypeScript: "#3178c6", Python: "#3572a5", Java: "#b07219", Kotlin: "#a97bff", Go: "#00add8", Rust: "#dea584", PHP: "#4f5d95",
	Ruby: "#701516", C: "#555555", "C++": "#f34b7d", "C#": "#178600", Swift: "#f05138", Dart: "#00b4ab", Shell: "#89e051", HTML: "#e34c26", CSS: "#663399",
	Vue: "#41b883", Svelte: "#ff3e00", Lua: "#000080", "Jupyter Notebook": "#da5b0b", "Objective-C": "#438eff", Scala: "#c22d40", Elixir: "#6e4a7e",
	R: "#198ce7", Haskell: "#5e5086", Perl: "#0298c3", Clojure: "#db5855", OCaml: "#ef7a08", Julia: "#a270ba", Zig: "#ec915c", Nix: "#7e7eff", Astro: "#ff5a03",
	SCSS: "#c6538c", Blade: "#f7523f", Dockerfile: "#384d54", Makefile: "#427819", "Vim Script": "#199f4b", TeX: "#3d6117", HCL: "#844fba", Solidity: "#aa6746",
};

/** For languages without a color here, so that those next to each other differ. */
const SPARE = ["#55a5ff", "#b69cff", "#f0a873", "#ff8fb1", "#5fd0b5"];

/** For each style of the card, here and in src/languages.ts: five languages at most, where the last has the rest, and what to say if there are none. */
export function topLanguages(user: UserDetail, theme: Theme) {
	const t = THEMES[theme];
	const most = 5;
	const all = user.languages.reduce((sum, { repos }) => sum + repos, 0);
	const named = user.languages.slice(0, user.languages.length > most ? most - 1 : most);
	const rest = all - named.reduce((sum, { repos }) => sum + repos, 0);
	const list = [
		...named.map(({ name, repos }, i) => ({ name, repos, color: COLORS[name] ?? SPARE[i]! })),
		...(rest ? [{ name: "Other", repos: rest, color: t.muted }] : []),
	].map((one) => ({ ...one, share: `${Math.round((one.repos / all) * 100)}%` }));
	const none = user.repos > 0 ? "Languages will show here soon" : "No public repositories yet";
	const label = `Top languages of @${user.login}: ${list.length ? list.map(({ name, share }) => `${name} ${share}`).join(", ") : none}`;
	return { all, list, none, label };
}

export const MONO = `ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace`;
export const SERIF = `Georgia, "Times New Roman", "Noto Serif", serif`;

/** A box with its top right and bottom left corners cut off. */
export const cutBox = (x: number, y: number, w: number, h: number, cut: number) =>
	`${x},${y} ${x + w - cut},${y} ${x + w},${y + cut} ${x + w},${y + h} ${x + cut},${y + h} ${x},${y + h - cut}`;

/** Letters of 5 × 7 pixels: a digit in base 32 for each row, as a card can't bring a font. */
export const PIXEL_FONT: Record<string, string> = { "0": "ehjlphe", "1": "4c4444e", "2": "eh1248v", "3": "v2421he", "4": "26aiv22", "5": "vgu11he", "6": "68guhhe", "7": "v124888", "8": "ehhehhe", "9": "ehhf12c", "A": "ehhvhhh", "B": "uhhuhhu", "C": "ehggghe", "D": "uhhhhhu", "E": "vgguggv", "F": "vgguggg", "G": "ehgnhhf", "H": "hhhvhhh", "I": "e44444e", "J": "72222ic", "K": "hikokih", "L": "ggggggv", "M": "hrllhhh", "N": "hhpljhh", "O": "ehhhhhe", "P": "uhhuggg", "Q": "ehhhlid", "R": "uhhukih", "S": "fgge11u", "T": "v444444", "U": "hhhhhhe", "V": "hhhhha4", "W": "hhhllla", "X": "hha4ahh", "Y": "hhha444", "Z": "v1248gv", "#": "aavavaa", ",": "0000c48", ".": "00000cc", "-": "000v000", "_": "000000v", "'": "c480000", "…": "000000l", "&": "cik8lid", "(": "2488842", ")": "8422248", "!": "4444404", "/": "01248g0", "|": "4444444", "+": "044v440" };

/** Rows of pixels as one path, with those beside each other in one piece. */
export function pixelPath(rows: string[], on: string, x: number, y: number, size: number): string {
	return rows.flatMap((row, line) => {
		const parts: string[] = [];
		for (let from = 0; from < row.length; from++) {
			if (row[from] !== on) continue;
			let to = from;
			while (row[to] === on) to++;
			parts.push(`M${x + from * size} ${y + line * size}h${(to - from) * size}v${size}h-${(to - from) * size}z`);
			from = to;
		}
		return parts;
	}).join("");
}

/** Text in the pixel font. All its letters have to be in it. */
export const pixelText = (text: string, x: number, y: number, size: number, color: string) => {
	const rows = Array.from({ length: 7 }, (_, line) => [...text].map((letter) => `${parseInt(PIXEL_FONT[letter]?.[line] ?? "0", 32).toString(2).padStart(5, "0")}0`).join(""));
	return html`<path d="${pixelPath(rows, "1", x, y, size)}" fill="${color}"/>`;
};

/** The largest whole pixels with which `text` fits in `room`. */
export const pixelFit = (text: string, room: number, most: number) => Math.max(1, Math.min(most, Math.floor(room / ([...text].length * 6 - 1))));
