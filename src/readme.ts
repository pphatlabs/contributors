import { html, raw } from "hono/html";
import { ALL_PERIODS, avatarUrl, badgesOf, countryName, levelsOf, levelText, longestStreak, medalOf, number, PERIODS, plural, SMALL_CARD, statsOf, userView, WIDE_CARD } from "../public/shared.js";
import type { UserDetail } from "./api";
import { getUser } from "./users";

/**
 * The card for a GitHub profile README, as an SVG that updates by itself, in a dark and a light version.
 * GitHub shows it through its own proxy, so it can load nothing: the photo is inside it, and the fonts are the reader's own.
 */

export const WIDTH = 860;
export const HEIGHT = 368;
const PAD = 28;
const WEEKS = 30;
const FONT = `-apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans", Helvetica, Arial, sans-serif`;

const THEMES = {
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
export const isTheme = (value: string): value is Theme => value in THEMES;

/** As in public/style.css. */
const METALS: Record<string, [metal: string, deep: string, pale: string]> = {
	gold: ["#ffd566", "#b57a12", "#fff3c9"],
	silver: ["#cfd8e6", "#75839a", "#ffffff"],
	bronze: ["#f0a873", "#96532a", "#ffdfc6"],
	rose: ["#ff8fb1", "#b3305f", "#ffe1ea"],
	violet: ["#b69cff", "#6240c4", "#ece5ff"],
};
/** As in public/dom.js, which only runs in a browser. */
const ICONS: Record<string, string> = {
	crown: "M11.562 3.266a.5.5 0 0 1 .876 0L15.39 8.87a1 1 0 0 0 1.516.294L21.183 5.5a.5.5 0 0 1 .798.519l-2.834 10.246a1 1 0 0 1-.956.734H5.81a1 1 0 0 1-.957-.734L2.02 6.02a.5.5 0 0 1 .798-.519l4.276 3.664a1 1 0 0 0 1.516-.294zM5 21h14",
	pin: "M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11M12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5",
	flame: "M12 3q1 4 4 6.5t3 5.5a1 1 0 0 1-14 0 5 5 0 0 1 1-3 1 1 0 0 0 5 0c0-2-1.5-3-1.5-5q0-2 2.5-4",
	commit: "M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8M2 12h6M16 12h6",
	joined: "M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2",
	heart: "M12 20.5S3 15 3 8.7A4.7 4.7 0 0 1 12 6.8 4.7 4.7 0 0 1 21 8.7C21 15 12 20.5 12 20.5",
	star: "m12 3 2.7 5.7 6.3.8-4.6 4.3 1.2 6.2-5.6-3.1L6.4 20l1.2-6.2L3 9.5l6.3-.8z",
	globe: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20M2 12h20M12 2a15 15 0 0 1 0 20 15 15 0 0 1 0-20",
	code: "m8 9-3 3 3 3M16 9l3 3-3 3M13.5 7l-3 10",
};
const hexagon = (x: number, y: number, w: number, h: number) =>
	`${x + w / 2},${y} ${x + w},${y + h / 4} ${x + w},${y + (3 * h) / 4} ${x + w / 2},${y + h} ${x},${y + (3 * h) / 4} ${x},${y + h / 4}`;
const clip = (text: string, most: number) => ([...text].length > most ? `${[...text].slice(0, most - 1).join("")}…` : text);

/** The photo, inside the picture. Without it, the first letter. */
async function photoOf(url: string): Promise<string | null> {
	try {
		const response = await fetch(avatarUrl(url, 128), { signal: AbortSignal.timeout(2500) });
		const type = response.headers.get("Content-Type") ?? "";
		if (!response.ok || !type.startsWith("image/")) return null;
		const bytes = new Uint8Array(await response.arrayBuffer());
		let binary = "";
		for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
		return `data:${type};base64,${btoa(binary)}`;
	} catch {
		return null;
	}
}

/** The last weeks, a column each, starting on Sunday, as on the profile. */
function weeksOf({ start, counts }: UserDetail["days"]) {
	const levels = levelsOf(counts);
	const last = counts.length - 1;
	const weekday = new Date(Date.parse(start) + last * 86_400_000).getUTCDay();
	const from = Math.max(0, last - weekday - (WEEKS - 1) * 7);
	const shown = counts.slice(from).reduce((sum, count) => sum + count, 0);
	return { cells: levels.slice(from).map((level, i) => ({ column: Math.floor(i / 7), row: i % 7, level })), shown };
}

export async function readmeCard(db: D1Database, login: string, theme: Theme): Promise<string> {
	const user = await getUser(db, login);
	const t = THEMES[theme];
	// No animation: a viewer that shows only the first frame would show a card without its numbers.
	const style = `text { font-family: ${FONT}; }`;
	const frame = (inside: unknown, label: string) => html`<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}" role="img" aria-label="${label}"><title>${label}</title><style>${raw(style)}</style><defs><radialGradient id="glow" cx="1" cy="0" r="0.7"><stop stop-color="${t.glow}" stop-opacity="0.55"/><stop offset="1" stop-color="${t.glow}" stop-opacity="0"/></radialGradient><radialGradient id="glow2" cx="0" cy="0" r="0.6"><stop stop-color="${t.glow2}" stop-opacity="0.35"/><stop offset="1" stop-color="${t.glow2}" stop-opacity="0"/></radialGradient><clipPath id="card"><rect width="${WIDTH}" height="${HEIGHT}" rx="22"/></clipPath><clipPath id="face"><circle cx="${PAD + 32}" cy="${PAD + 32}" r="32"/></clipPath></defs><g clip-path="url(#card)"><rect width="${WIDTH}" height="${HEIGHT}" fill="${t.bg}"/><rect width="${WIDTH}" height="${HEIGHT}" fill="url(#glow)"/><rect width="${WIDTH}" height="${HEIGHT}" fill="url(#glow2)"/></g><rect x="0.5" y="0.5" width="${WIDTH - 1}" height="${HEIGHT - 1}" rx="21.5" fill="none" stroke="${t.line}"/>${brand}${inside}</svg>`;
	const brand = html`<g transform="translate(${WIDTH - PAD - 132} ${PAD + 4})"><path d="${ICONS.code}" transform="scale(0.75)" fill="none" stroke="${t.accent}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><text x="24" y="14" font-size="13" font-weight="600" fill="${t.muted}">TopContributor</text></g>`;

	if (!user) return String(await frame(html`<text x="${PAD}" y="${PAD + 40}" font-size="20" font-weight="600" fill="${t.text}">@${clip(login, 39)}</text><text x="${PAD}" y="${PAD + 68}" font-size="14" fill="${t.muted}">Not on the leaderboard yet. Add them at topcontributor.dev.</text>`, `TopContributor: ${login} is not on the list`));

	const { name, place, badges, crown, streak } = userView(user);
	const of = (period: string) => user.periods.find((one) => one.period === period) ?? { count: 0, rank: 0 };
	const [year, total] = [of("1y"), of("total")];
	const photo = await photoOf(user.avatar_url);
	const ring = crown ? METALS[crown]![0] : t.line;

	const tiles: [string, string, string?][] = [
		...(place && user.country_rank ? [[`Rank in ${clip(place, 16)}`, `#${number(user.country_rank)}`, ICONS.pin] as [string, string, string]] : []),
		["Rank worldwide", `#${number(year.rank)}`, `of ${number(user.tracked)}`],
		["Past year", number(year.count)],
		["Total", number(total.count)],
		["Current streak", plural(streak, "day"), ICONS.flame],
	];
	const gap = 12;
	const tileWidth = (WIDTH - 2 * PAD - gap * (tiles.length - 1)) / tiles.length;
	const tileY = PAD + 92;
	const tilesSvg = tiles.map(([label, value, extra], i) => {
		const x = PAD + i * (tileWidth + gap);
		const icon = extra?.startsWith("M") || extra?.startsWith("m") ? extra : undefined;
		const after = icon ? "" : (extra ?? "");
		return html`<g><rect x="${x}" y="${tileY}" width="${tileWidth}" height="78" rx="14" fill="${t.tile}" stroke="${t.line}"/><text x="${x + 16}" y="${tileY + 26}" font-size="12" font-weight="500" fill="${t.muted}">${label}</text><text x="${x + 16}" y="${tileY + 58}" font-size="25" font-weight="600" fill="${i === 0 ? t.accent : t.text}">${value}${after && html`<tspan font-size="13" font-weight="400" fill="${t.muted}" dx="6">${after}</tspan>`}</text>${icon && html`<path d="${icon}" transform="translate(${x + tileWidth - 32} ${tileY + 14}) scale(0.7)" fill="none" stroke="${t.muted}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`}</g>`;
	});

	const lowY = tileY + 78 + 26;
	const { cells, shown } = weeksOf(user.days);
	const step = 13;
	const calendar = html`<g><text x="${PAD}" y="${lowY + 12}" font-size="12" font-weight="500" fill="${t.muted}">Past ${WEEKS} weeks · ${plural(shown, "contribution")}</text>${cells.map(({ column, row, level }) => html`<rect x="${PAD + column * step}" y="${lowY + 24 + row * step}" width="10" height="10" rx="2.5" fill="${t.levels[level]}"/>`)}</g>`;

	// What the creator gave first, then the best metals.
	const ORDER = Object.keys(METALS);
	const rankOf = (metal: string) => (metal === "rose" || metal === "violet" ? -1 : ORDER.indexOf(metal));
	const shownBadges = [...badges].sort((a, b) => rankOf(a.metal) - rankOf(b.metal)).slice(0, 5);
	const listX = PAD + WEEKS * step + 32;
	// Two columns, 3 then 2, so the best read down the first.
	const columnGap = 16;
	const columnWidth = (WIDTH - PAD - listX - columnGap) / 2;
	const more = badges.length - shownBadges.length;
	const achievements = html`<g><text x="${listX}" y="${lowY + 12}" font-size="12" font-weight="500" fill="${t.muted}">${badges.length ? `${plural(badges.length, "achievement")}${more > 0 ? ` · showing the best ${shownBadges.length}` : ""}` : "Achievements"}</text>${
		shownBadges.length
			? shownBadges.map((badge, i) => {
					const [metal, deep, pale] = METALS[badge.metal] ?? METALS.bronze!;
					const x = listX + Math.floor(i / 3) * (columnWidth + columnGap);
					const y = lowY + 24 + (i % 3) * 32;
					return html`<defs><linearGradient id="m${i}" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${pale}"/><stop offset="0.45" stop-color="${metal}"/><stop offset="1" stop-color="${deep}"/></linearGradient></defs><polygon points="${hexagon(x, y, 24, 27)}" fill="url(#m${i})"/><polygon points="${hexagon(x + 2.5, y + 2.8, 19, 21.4)}" fill="${deep}"/><path d="${ICONS[badge.icon] ?? ICONS.star}" transform="translate(${x + 6} ${y + 7.5}) scale(0.5)" fill="none" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><text x="${x + 36}" y="${y + 12}" font-size="14" font-weight="600" fill="${t.body}">${clip(badge.name, 19)}</text><text x="${x + 36}" y="${y + 26}" font-size="11.5" fill="${t.muted}">${clip(badge.note, 23)}</text>`;
				})
			: html`<text x="${listX}" y="${lowY + 44}" font-size="14" fill="${t.body}">None yet.</text><text x="${listX}" y="${lowY + 64}" font-size="12" fill="${t.muted}">Longest streak so far: ${plural(longestStreak(user.days.counts), "day")}</text>`
	}</g>`;

	const handle = place ? `@${user.login} · ${place}` : `@${user.login}`;
	const header = html`<g><circle cx="${PAD + 32}" cy="${PAD + 32}" r="34.5" fill="none" stroke="${ring}" stroke-width="${crown ? 3 : 1}"/>${
		photo
			? html`<image href="${photo}" x="${PAD}" y="${PAD}" width="64" height="64" clip-path="url(#face)" preserveAspectRatio="xMidYMid slice"/>`
			: html`<circle cx="${PAD + 32}" cy="${PAD + 32}" r="32" fill="${t.tile}"/><text x="${PAD + 32}" y="${PAD + 41}" text-anchor="middle" font-size="26" font-weight="600" fill="${t.body}">${[...name][0]?.toUpperCase() ?? "?"}</text>`
	}<text x="${PAD + 84}" y="${PAD + 28}" font-size="24" font-weight="700" fill="${t.text}">${clip(name, 34)}</text><text x="${PAD + 84}" y="${PAD + 52}" font-size="14" fill="${t.muted}">${clip(handle, 60)}</text></g>`;

	const label = `${name} on TopContributor: rank ${number(year.rank)} of ${number(user.tracked)}${place && user.country_rank ? `, #${number(user.country_rank)} in ${countryName(user.country!)}` : ""}, ${plural(year.count, "contribution")} in the past year, ${number(streak)}-day streak, ${plural(badges.length, "achievement")}`;
	return String(await frame(html`${header}${tilesSvg}${calendar}${achievements}`, label));
}

/** What the cards for people to place themselves are drawn on, lit in their color from the left. */
async function smallFrame({ width, height }: { width: number; height: number }, t: (typeof THEMES)[Theme], [metal, deep, pale]: [string, string, string], label: string, inside: unknown): Promise<string> {
	return String(await html`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${label}"><title>${label}</title><style>${raw(`text { font-family: ${FONT}; }`)}</style><defs><radialGradient id="glow" cx="0" cy="0.5" r="0.75"><stop stop-color="${metal}" stop-opacity="0.2"/><stop offset="1" stop-color="${metal}" stop-opacity="0"/></radialGradient><linearGradient id="m" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${pale}"/><stop offset="0.45" stop-color="${metal}"/><stop offset="1" stop-color="${deep}"/></linearGradient></defs><rect width="${width}" height="${height}" rx="18" fill="${t.bg}"/><rect width="${width}" height="${height}" rx="18" fill="url(#glow)"/><rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="17.5" fill="none" stroke="${t.line}"/>${inside}</svg>`);
}

/** Contributions and rank in every period. */
function periodsCard(user: UserDetail, theme: Theme): Promise<string> {
	const t = THEMES[theme];
	const { width } = WIDE_CARD;
	const [left, count, rank, right] = [20, 262, 356, width - 20];
	const head = (x: number, text: string, end = true) => html`<text x="${x}" y="64" font-size="11" ${raw(end ? 'text-anchor="end"' : "")} fill="${t.muted}">${text}</text>`;
	const rows = user.periods.map((place, i) => {
		const y = 86 + i * 24;
		const medal = METALS[medalOf(place) ?? ""];
		// Everyone without contributions shares the last rank, which says nothing.
		const ranked = place.count > 0;
		return html`<rect x="${left}" y="${y - 16}" width="${width - 2 * left}" height="1" fill="${t.line}"/><text x="${left}" y="${y + 2}" font-size="13" fill="${t.body}">${PERIODS[place.period]}</text><g text-anchor="end"><text x="${count}" y="${y + 2}" font-size="14" font-weight="600" fill="${t.text}">${number(place.count)}</text><text x="${rank}" y="${y + 2}" font-size="14" font-weight="600" fill="${medal ? medal[theme === "light" ? 1 : 0] : ranked ? t.text : t.muted}">${ranked ? `#${number(place.rank)}` : "–"}</text><text x="${right}" y="${y + 2}" font-size="13" fill="${t.muted}">${ranked ? `Top ${Math.ceil((place.rank / user.tracked) * 100)}%` : "–"}</text></g>`;
	});
	const label = `Contribution stats of @${user.login}: ${user.periods.map(({ period, count, rank }) => `${PERIODS[period]} ${number(count)}${count > 0 ? `, rank ${number(rank)}` : ""}`).join("; ")}`;
	return smallFrame(WIDE_CARD, t, [t.accent, t.accent, t.accent], label, html`<path d="${ICONS.commit}" transform="translate(${left} 17) scale(0.75)" fill="none" stroke="${t.accent}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><text x="${left + 27}" y="31" font-size="15" font-weight="600" fill="${t.text}">Contribution stats</text><text x="${right}" y="31" font-size="12" text-anchor="end" fill="${t.muted}">@${user.login}</text>${head(left, "Period", false)}${head(count, "Contributions")}${head(rank, "Rank")}${head(right, `Of ${plural(user.tracked, "user")}`)}${rows}`);
}

/** One achievement or number, for people to put where they like. An achievement that they no longer have says so, as a README would show a broken image otherwise. */
export async function smallCard(db: D1Database, login: string, id: string, theme: Theme): Promise<string> {
	const { width } = SMALL_CARD;
	const user = await getUser(db, login);
	if (user && id === ALL_PERIODS) return periodsCard(user, theme);
	const t = THEMES[theme];
	const badge = user && badgesOf(user).find((one) => one.id === id);
	const stat = user && statsOf(user).find((one) => one.id === id);
	const [name, note] = badge || stat ? [(badge || stat)!.name, (badge || stat)!.note] : [`@${login}`, user ? "Not earned at the moment" : "Not on the leaderboard yet"];
	const [metal, deep, pale] = badge ? (METALS[badge.metal] ?? METALS.bronze!) : [t.accent, t.accent, t.accent];
	const sign = (path: string, x: number, y: number, scale: number, color: string) =>
		html`<path d="${path}" transform="translate(${x} ${y}) scale(${scale})" fill="none" stroke="${color}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`;
	const x = 74;
	const wide = width - x - 16;
	const inside = badge
		? html`<polygon points="${hexagon(16, 24, 43, 48)}" fill="url(#m)"/><polygon points="${hexagon(20, 28.5, 35, 39)}" fill="${deep}"/>${sign(ICONS[badge.icon] ?? ICONS.star!, 27.5, 38, 0.83, "#ffffff")}<text x="${x}" y="${badge.next ? 32 : 38}" font-size="14" font-weight="600" fill="${t.text}">${clip(name, 21)}</text><text x="${x}" y="${badge.next ? 49 : 55}" font-size="12" fill="${t.muted}">${clip(note, 25)}</text>${badge.next && html`<rect x="${x}" y="59" width="${wide}" height="4" rx="2" fill="${t.line}"/><rect x="${x}" y="59" width="${Math.max(4, Math.round(wide * badge.next.share))}" height="4" rx="2" fill="${theme === "light" ? deep : metal}"/>`}<text x="${x}" y="${badge.next ? 79 : 74}" font-size="11" fill="${badge.next ? t.muted : theme === "light" ? deep : metal}">${clip(levelText(badge), 27)}</text>`
		: html`<circle cx="37.5" cy="48" r="21.5" fill="${t.accent}" fill-opacity="0.14"/>${sign((stat && ICONS[stat.icon]) || ICONS.code!, 27.5, 38, 0.83, t.accent)}<text x="${x}" y="${stat ? 48 : 44}" font-size="${stat ? 24 : 14}" font-weight="600" fill="${t.text}">${clip(name, stat ? 12 : 20)}</text><text x="${x}" y="${stat ? 68 : 62}" font-size="12" fill="${t.muted}">${clip(note, 27)}</text>`;
	const label = `${name}: ${note}`;
	return smallFrame(SMALL_CARD, t, [metal, deep, pale], label, inside);
}
