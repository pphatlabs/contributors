import { html, raw } from "hono/html";
import { ACTIVITY, ALL_PERIODS, avatarUrl, badgesOf, badgeTitle, BENTO, BLOCKS, CHAOS, countryName, CYBERPUNK, DESK, DIAGRAM, earnedBadges, FLOW, GLASS, ISOMETRIC, levelsOf, levelText, LANGUAGE_NEON, LANGUAGE_RINGS, LANGUAGES, longestStreak, MAGAZINE, medalOf, monthsOf, NEON, NEUBRUTALISM, number, PERIODS, PIXEL, plural, PRODUCT, PROJECTS, RADAR, RETRO, SMALL_CARD, statsOf, TACTILE, TALL_CARD, userView } from "../public/shared.js";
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
	ruby: ["#ff5468", "#a3142e", "#ffd6db"],
};
/** As in public/dom.js, which only runs in a browser. This one has no line under it, for on a photo. */
const CROWN = "M11.562 3.266a.5.5 0 0 1 .876 0L15.39 8.87a1 1 0 0 0 1.516.294L21.183 5.5a.5.5 0 0 1 .798.519l-2.834 10.246a1 1 0 0 1-.956.734H5.81a1 1 0 0 1-.957-.734L2.02 6.02a.5.5 0 0 1 .798-.519l4.276 3.664a1 1 0 0 0 1.516-.294z";
const ICONS: Record<string, string> = {
	crown: `${CROWN}M5 21h14`,
	pin: "M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11M12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5",
	award: "M12 14a6 6 0 1 0 0-12 6 6 0 0 0 0 12M15.5 12.9 17 22l-5-3-5 3 1.5-9.1",
	trophy: "M6 9H4.5a2.5 2.5 0 0 1 0-5H6M18 9h1.5a2.5 2.5 0 0 0 0-5H18M6 4h12v5a6 6 0 0 1-12 0zM12 15v5M8 20h8",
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

/** The crown of the top 3, on a photo with its ring around it, as on the profile (see .ring in public/style.css). */
function crownOn(x: number, y: number, radius: number, metal: string) {
	const [fill, deep] = METALS[metal]!;
	const edge = `#${[1, 3, 5].map((i) => Math.round(parseInt(deep.slice(i, i + 2), 16) * 0.45).toString(16).padStart(2, "0")).join("")}`;
	return html`<path d="${CROWN}" transform="translate(${(x + radius * 0.69).toFixed(1)} ${(y - radius * 1.01).toFixed(1)}) rotate(24) scale(${((radius * 0.66) / 24).toFixed(2)}) translate(-12 -12)" fill="${fill}" stroke="${edge}" stroke-width="1.5" stroke-linejoin="round"/>`;
}

/** The photo, inside the picture. Without it, the first letter. */
async function photoOf(url: string, size = 128): Promise<string | null> {
	try {
		const response = await fetch(avatarUrl(url, size), { signal: AbortSignal.timeout(2500) });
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
function weeksOf({ start, counts }: UserDetail["days"], weeks = WEEKS) {
	const levels = levelsOf(counts);
	const last = counts.length - 1;
	const weekday = new Date(Date.parse(start) + last * 86_400_000).getUTCDay();
	const from = Math.max(0, last - weekday - (weeks - 1) * 7);
	const shown = counts.slice(from).reduce((sum, count) => sum + count, 0);
	return { cells: levels.slice(from).map((level, i) => ({ column: Math.floor(i / 7), row: i % 7, level })), shown };
}

/**
 * How often a badge was earned, as a chip on the upper right corner of its medal, which ends at `right` and starts
 * at `top`. Nothing if it was earned once.
 */
function timesChip(badge: { times?: number }, right: number, top: number, height: number, [pale, deep]: [string, string], bg: string) {
	if (!badge.times) return "";
	const text = `×${number(badge.times)}`;
	const width = Math.round(height * 0.62 * text.length + height * 0.5);
	const x = right + height * 0.55 - width;
	return html`<rect x="${x}" y="${top - height * 0.45}" width="${width}" height="${height}" rx="${height / 2}" fill="${pale}" stroke="${bg}" stroke-width="2"/><text x="${x + width / 2}" y="${top - height * 0.45 + height * 0.73}" font-size="${Math.round(height * 0.68)}" font-weight="700" text-anchor="middle" fill="${deep}">${text}</text>`;
}

/** The ones to show: as their owner ordered them, or else project and creator badges first, then the best metals. */
function bestOf(badges: ReturnType<typeof badgesOf>, most = 5) {
	const order = Object.keys(METALS);
	const rankOf = (badge: (typeof badges)[number]) => (badge.id === "project-contributor" || badge.given || badge.metal === "rose" || badge.metal === "violet" ? -1 : order.indexOf(badge.metal));
	if (badges.some((badge) => badge.placed)) return badges.slice(0, most);
	return [...badges].sort((a, b) => rankOf(a) - rankOf(b)).slice(0, most);
}

export async function readmeCard(db: D1Database, login: string, theme: Theme): Promise<string> {
	const user = await getUser(db, login);
	const t = THEMES[theme];
	// A light runs over the calendar, then over the achievements. Both end where they began, and no number moves: a viewer that shows only the first frame shows all of it.
	const style = `text { font-family: ${FONT}; } .medal, .flame { transform-box: fill-box; transform-origin: center; } .flame { transform-origin: center bottom; }
.week { animation: week 7s ease-in-out infinite; } .medal { animation: medal 7s ease-in-out infinite; } .flame { animation: flame 1.8s ease-in-out infinite; }
@keyframes week { 5% { opacity: 0.35; } 12% { opacity: 1; } }
@keyframes medal { 4% { transform: scale(1.14); } 9% { transform: scale(1); } }
@keyframes flame { 30% { transform: scale(0.94, 1.1); } 60% { transform: scale(1.05, 0.94); } }
@media (prefers-reduced-motion: reduce) { * { animation: none !important; } }`;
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
		return html`<g><rect x="${x}" y="${tileY}" width="${tileWidth}" height="78" rx="14" fill="${t.tile}" stroke="${t.line}"/><text x="${x + 16}" y="${tileY + 26}" font-size="12" font-weight="500" fill="${t.muted}">${label}</text><text x="${x + 16}" y="${tileY + 58}" font-size="25" font-weight="600" fill="${i === 0 ? t.accent : t.text}">${value}${after && html`<tspan font-size="13" font-weight="400" fill="${t.muted}" dx="6">${after}</tspan>`}</text>${icon && html`<g${icon === ICONS.flame && streak > 0 && raw(' class="flame"')}><path d="${icon}" transform="translate(${x + tileWidth - 32} ${tileY + 14}) scale(0.7)" fill="none" stroke="${t.muted}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></g>`}</g>`;
	});

	const lowY = tileY + 78 + 26;
	const { cells, shown } = weeksOf(user.days);
	const step = 13;
	const calendar = html`<g><text x="${PAD}" y="${lowY + 12}" font-size="12" font-weight="500" fill="${t.muted}">Past ${WEEKS} weeks · ${plural(shown, "contribution")}</text>${Array.from({ length: WEEKS }, (_, week) => html`<g class="week" style="animation-delay:${(week * 0.08).toFixed(2)}s">${cells.filter(({ column }) => column === week).map(({ column, row, level }) => html`<rect x="${PAD + column * step}" y="${lowY + 24 + row * step}" width="10" height="10" rx="2.5" fill="${t.levels[level]}"/>`)}</g>`)}</g>`;

	const shownBadges = bestOf(badges);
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
					return html`<defs><linearGradient id="m${i}" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${pale}"/><stop offset="0.45" stop-color="${metal}"/><stop offset="1" stop-color="${deep}"/></linearGradient></defs><g class="medal" style="animation-delay:${(2 + i * 0.15).toFixed(2)}s"><polygon points="${hexagon(x, y, 24, 27)}" fill="url(#m${i})"/><polygon points="${hexagon(x + 2.5, y + 2.8, 19, 21.4)}" fill="${deep}"/><path d="${ICONS[badge.icon] ?? ICONS.star}" transform="translate(${x + 6} ${y + 7.5}) scale(0.5)" fill="none" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>${timesChip(badge, x + 24, y, 12, [pale, deep], t.bg)}</g><text x="${x + 36}" y="${y + 12}" font-size="14" font-weight="600" fill="${t.body}">${clip(badge.name, 19)}</text><text x="${x + 36}" y="${y + 26}" font-size="11.5" fill="${t.muted}">${clip(badge.note, 23)}</text>`;
				})
			: html`<text x="${listX}" y="${lowY + 44}" font-size="14" fill="${t.body}">None yet.</text><text x="${listX}" y="${lowY + 64}" font-size="12" fill="${t.muted}">Longest streak so far: ${plural(longestStreak(user.days.counts), "day")}</text>`
	}</g>`;

	const handle = place ? `@${user.login} · ${place}` : `@${user.login}`;
	const header = html`<g><circle cx="${PAD + 32}" cy="${PAD + 32}" r="34.5" fill="none" stroke="${ring}" stroke-width="${crown ? 3 : 1}"/>${
		photo
			? html`<image href="${photo}" x="${PAD}" y="${PAD}" width="64" height="64" clip-path="url(#face)" preserveAspectRatio="xMidYMid slice"/>`
			: html`<circle cx="${PAD + 32}" cy="${PAD + 32}" r="32" fill="${t.tile}"/><text x="${PAD + 32}" y="${PAD + 41}" text-anchor="middle" font-size="26" font-weight="600" fill="${t.body}">${[...name][0]?.toUpperCase() ?? "?"}</text>`
	}${crown && crownOn(PAD + 32, PAD + 32, 36, crown)}<text x="${PAD + 84}" y="${PAD + 28}" font-size="24" font-weight="700" fill="${t.text}">${clip(name, 34)}</text><text x="${PAD + 84}" y="${PAD + 52}" font-size="14" fill="${t.muted}">${clip(handle, 60)}</text></g>`;

	const label = `${name} on TopContributor: rank ${number(year.rank)} of ${number(user.tracked)}${place && user.country_rank ? `, #${number(user.country_rank)} in ${countryName(user.country!)}` : ""}, ${plural(year.count, "contribution")} in the past year, ${number(streak)}-day streak, ${plural(badges.length, "achievement")}`;
	return String(await frame(html`${header}${tilesSvg}${calendar}${achievements}`, label));
}

/** What the cards for people to place themselves are drawn on, lit in their color from the left. The gap below is part of the picture. */
const GAP = 8;
async function smallFrame(size: { width: number; height: number }, t: (typeof THEMES)[Theme], [metal, deep, pale]: [string, string, string], label: string, inside: unknown): Promise<string> {
	const { width } = size;
	const height = size.height - GAP;
	return String(await html`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${size.height}" viewBox="0 0 ${width} ${size.height}" role="img" aria-label="${label}"><title>${label}</title><style>${raw(`text { font-family: ${FONT}; }`)}</style><defs><radialGradient id="glow" gradientUnits="userSpaceOnUse" cx="30" cy="${Math.min(44, height / 2)}" r="210"><stop stop-color="${metal}" stop-opacity="0.18"/><stop offset="1" stop-color="${metal}" stop-opacity="0"/></radialGradient><linearGradient id="m" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${pale}"/><stop offset="0.45" stop-color="${metal}"/><stop offset="1" stop-color="${deep}"/></linearGradient></defs><rect width="${width}" height="${height}" rx="18" fill="${t.bg}"/><rect width="${width}" height="${height}" rx="18" fill="url(#glow)"/><rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="17.5" fill="none" stroke="${t.line}"/>${inside}</svg>`);
}
const sign = (path: string, x: number, y: number, scale: number, color: string) =>
	html`<path d="${path}" transform="translate(${x} ${y}) scale(${scale})" fill="none" stroke="${color}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`;
/** Small columns that end at `right`, the highest one in full color. */
function columns(counts: number[], right: number, color: string) {
	const [wide, most] = [6, Math.max(1, ...counts)];
	const best = counts.indexOf(most);
	return counts.map((count, i) => {
		const high = Math.max(2, Math.round((count / most) * 42));
		return html`<rect x="${right - (counts.length - i) * (wide + 3) + 3}" y="${65 - high}" width="${wide}" height="${high}" rx="2" fill="${color}" fill-opacity="${i === best ? 1 : 0.4}"/>`;
	});
}
const shareOf = (rank: number, all: number) => `Top ${Math.ceil((rank / Math.max(1, all)) * 100)}%`;

/** Contributions and rank in every period. */
function periodsCard(user: UserDetail, theme: Theme): Promise<string> {
	const t = THEMES[theme];
	const { width } = TALL_CARD;
	const [left, count, rank, right] = [20, 206, 268, width - 20];
	const head = (x: number, text: string, anchor: "start" | "middle" | "end") => html`<text x="${x}" y="59" font-size="11.5" text-anchor="${anchor}" fill="${t.muted}">${text}</text>`;
	const rows = user.periods.map((place, i) => {
		const y = 84 + i * 25;
		const metal = METALS[medalOf(place) ?? ""];
		const color = metal?.[theme === "light" ? 1 : 0];
		// Everyone without contributions shares the last rank, which says nothing.
		const ranked = place.count > 0;
		const text = ranked ? `#${number(place.rank)}` : "–";
		const pill = text.length * 8 + 14;
		return html`<rect x="${left}" y="${y - 17}" width="${width - 2 * left}" height="1" fill="${t.line}"/><text x="${left}" y="${y}" font-size="13.5" fill="${t.body}">${PERIODS[place.period]}</text><text x="${count}" y="${y}" font-size="14" font-weight="600" text-anchor="end" fill="${t.text}">${number(place.count)}</text>${color && html`<rect x="${rank - pill / 2}" y="${y - 14}" width="${pill}" height="19" rx="9.5" fill="${color}" fill-opacity="0.16"/>`}<text x="${rank}" y="${y}" font-size="13.5" font-weight="600" text-anchor="middle" fill="${color ?? (ranked ? t.text : t.muted)}">${text}</text><text x="${right}" y="${y}" font-size="13" text-anchor="end" fill="${t.muted}">${ranked ? shareOf(place.rank, user.tracked) : "–"}</text>`;
	});
	const label = `Contribution stats of @${user.login}: ${user.periods.map(({ period, count, rank }) => `${PERIODS[period]} ${number(count)}${count > 0 ? `, rank ${number(rank)}` : ""}`).join("; ")}`;
	return smallFrame(TALL_CARD, t, [t.accent, t.accent, t.accent], label, html`${sign(ICONS.commit!, left, 17, 0.75, t.accent)}<text x="${left + 27}" y="31" font-size="16" font-weight="600" fill="${t.text}">Contribution stats</text><text x="${right}" y="31" font-size="12" text-anchor="end" fill="${t.muted}">@${clip(user.login, 24)}</text>${head(left, "Period", "start")}${head(count, "Contributions", "end")}${head(rank, "Rank", "middle")}${head(right, `Of ${plural(user.tracked, "user")}`, "end")}${rows}`);
}

/** Up to 52 weeks that end today, so that the last one is as long as the others. `end` is the day after a week's last one. */
function weeksToNow({ counts }: UserDetail["days"]) {
	const length = Math.min(52, Math.floor(counts.length / 7));
	return Array.from({ length }, (_, i) => {
		const end = counts.length - (length - 1 - i) * 7;
		return { end, count: counts.slice(end - 7, end).reduce((sum, count) => sum + count, 0) };
	});
}

/** The photo or first letter, with its ring and crown. The card has a clipPath "face" for it. */
const faceOf = (name: string, photo: string | null, crown: string | undefined, x: number, y: number, r: number, t: (typeof THEMES)[Theme]) =>
	html`<circle cx="${x}" cy="${y}" r="${r + 3}" fill="none" stroke="${crown ? METALS[crown]![0] : t.line}" stroke-width="${crown ? 3 : 1}"/>${
		photo
			? html`<image href="${photo}" x="${x - r}" y="${y - r}" width="${r * 2}" height="${r * 2}" clip-path="url(#face)" preserveAspectRatio="xMidYMid slice"/>`
			: html`<circle cx="${x}" cy="${y}" r="${r}" fill="${t.tile}"/><text x="${x}" y="${y + 12}" text-anchor="middle" font-size="34" font-weight="600" fill="${t.body}">${[...name][0]?.toUpperCase() ?? "?"}</text>`
	}${crown && crownOn(x, y, r + 4.5, crown)}`;

/** GitHub's colors for the most common languages. Others get the accent. */
const COLORS: Record<string, string> = {
	JavaScript: "#f1e05a", TypeScript: "#3178c6", Python: "#3572a5", Java: "#b07219", Kotlin: "#a97bff", Go: "#00add8", Rust: "#dea584", PHP: "#4f5d95",
	Ruby: "#701516", C: "#555555", "C++": "#f34b7d", "C#": "#178600", Swift: "#f05138", Dart: "#00b4ab", Shell: "#89e051", HTML: "#e34c26", CSS: "#663399",
	Vue: "#41b883", Svelte: "#ff3e00", Lua: "#000080", "Jupyter Notebook": "#da5b0b", "Objective-C": "#438eff", Scala: "#c22d40", Elixir: "#6e4a7e",
	R: "#198ce7", Haskell: "#5e5086", Perl: "#0298c3", Clojure: "#db5855", OCaml: "#ef7a08", Julia: "#a270ba", Zig: "#ec915c", Nix: "#7e7eff", Astro: "#ff5a03",
	SCSS: "#c6538c", Blade: "#f7523f", Dockerfile: "#384d54", Makefile: "#427819", "Vim Script": "#199f4b", TeX: "#3d6117", HCL: "#844fba", Solidity: "#aa6746",
};
/** For languages without a color here, so that those next to each other differ. */
const SPARE = ["#55a5ff", "#b69cff", "#f0a873", "#ff8fb1", "#5fd0b5"];

/** Squares for `count` things, as large as fit in the room and at most 40 pixels, in columns from the left like the calendar. */
function squaresIn(count: number, width: number, height: number) {
	const gapOf = (size: number) => (size > 16 ? 5 : 3);
	const fit = (size: number, room: number) => Math.floor((room + gapOf(size)) / (size + gapOf(size)));
	let size = 40;
	while (size > 4 && fit(size, height) * fit(size, width) < count) size--;
	const step = size + gapOf(size);
	// No more rows than needed, so that a few stand beside each other. They stay in the middle of the room.
	const rows = Math.ceil(count / fit(size, width));
	const top = Math.round((height - (rows * step - gapOf(size))) / 2);
	return { size, spots: Array.from({ length: count }, (_, i) => [Math.floor(i / rows) * step, top + (i % rows) * step] as const) };
}

/** For each style of the card: five languages at most, where the last has the rest, and what to say if there are none. */
function topLanguages(user: UserDetail, t: (typeof THEMES)[Theme]) {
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

/** The same as rings around each other, the top language outside, each as long as its share. */
function languageRings(user: UserDetail, theme: Theme): Promise<string> {
	const t = THEMES[theme];
	const { all, list, none, label } = topLanguages(user, t);
	const [x, y, outer, inner, gap] = [104, 102, 84, 18, 4];
	// Fewer rings are wider, up to a point.
	const wide = Math.min(20, (outer - inner) / Math.max(1, list.length) - gap);
	const rings = (list.length ? list : [{ repos: 0, color: t.muted }]).map(({ repos, color }, i) => {
		const r = outer - wide / 2 - i * (wide + gap);
		const round = 2 * Math.PI * r;
		const part = all ? repos / all : 0;
		// The round ends are part of the length. In pixels, as not everything that draws an SVG knows pathLength.
		const dash = part === 1 ? round : Math.max(0.1, part * round - wide);
		const turn = -90 + (part === 1 ? 0 : (wide / 2 / round) * 360);
		// The thin edge keeps dark colors visible on the dark card.
		const arc = (stroke: string, width: number) => html`<circle cx="${x}" cy="${y}" r="${r.toFixed(1)}" fill="none" stroke="${stroke}" stroke-width="${width.toFixed(1)}" stroke-linecap="round" stroke-dasharray="${dash.toFixed(1)} ${(round * 2).toFixed(1)}" transform="rotate(${turn.toFixed(1)} ${x} ${y})"/>`;
		return html`<circle cx="${x}" cy="${y}" r="${r.toFixed(1)}" fill="none" stroke="${color}" stroke-opacity="0.16" stroke-width="${wide.toFixed(1)}"/>${part > 0 && html`${arc(t.muted, wide)}${arc(color, wide - 1)}`}`;
	});
	const [left, right] = [212, TALL_CARD.width - 20];
	const names = list.map(({ name, color, share }, i) => {
		const at = 90 + i * 24;
		return html`<circle cx="${left + 5}" cy="${at - 4.5}" r="5" fill="${color}" stroke="${t.line}"/><text x="${left + 18}" y="${at}" font-size="13" fill="${t.body}">${clip(name, 14)}</text><text x="${right}" y="${at}" font-size="13" font-weight="600" text-anchor="end" fill="${t.text}">${share}</text>`;
	});
	const light = list[0]?.color ?? t.accent;
	return smallFrame(TALL_CARD, t, [light, light, light], label, html`${rings}<text x="${left}" y="38" font-size="16" font-weight="600" fill="${t.text}">Top languages</text><text x="${left}" y="58" font-size="${list.length ? 12 : 11}" fill="${t.muted}">${list.length ? `In ${plural(all, "repository", "repositories")}` : none}</text>${names}`);
}

/** The same as the neon card: the top language as a sign, over an equalizer with a column for each. Dark in both themes, and in colors of its own, as GitHub's don't glow. */
async function languageNeon(user: UserDetail): Promise<string> {
	const t = THEMES.dark;
	const [cyan, pink, violet, lime, amber, bg] = ["#2ff3ff", "#ff3fd8", "#a56bff", "#5dffb4", "#ffc24b", "#0a0716"];
	const { width } = TALL_CARD;
	const height = TALL_CARD.height - GAP;
	const { all, list, none, label } = topLanguages(user, t);
	const [left, right] = [26, width - 26];
	const first = list[0];

	// Dark lines across the columns make them lights, on and off. The top language has them all on.
	const [high, low, light] = [76, 148, 8];
	const step = (right - left + 10) / Math.max(1, list.length);
	const columns = list.map(({ name, repos, share }, i) => {
		const color = [cyan, pink, violet, lime, amber][i]!;
		const [x, wide] = [left + i * step, step - 10];
		const on = Math.max(1, Math.round((repos / Math.max(...list.map((one) => one.repos))) * ((low - high) / light))) * light;
		return html`<rect x="${x.toFixed(1)}" y="${high}" width="${wide.toFixed(1)}" height="${low - high}" fill="#ffffff" fill-opacity="0.06"/><rect x="${x.toFixed(1)}" y="${low - on}" width="${wide.toFixed(1)}" height="${on}" fill="${color}" fill-opacity="0.5" filter="url(#glow)"/><rect class="level" style="animation-delay:-${(i * 1.3).toFixed(1)}s" x="${x.toFixed(1)}" y="${low - on}" width="${wide.toFixed(1)}" height="${on}" fill="${color}"/><g text-anchor="middle"><text x="${(x + wide / 2).toFixed(1)}" y="166" font-size="11" fill="${color}">${clip(name, 11)}</text><text x="${(x + wide / 2).toFixed(1)}" y="183" font-size="13" font-weight="700" fill="${t.text}">${share}</text></g>`;
	});
	const lines = list.length > 0 && Array.from({ length: (low - high) / light }, (_, i) => html`<rect x="${left}" y="${high + i * light}" width="${right - left}" height="2" fill="${bg}"/>`);
	// The light behind the sign flickers, not the sign, so that it can always be read.
	const lit = (text: string, size: number, y: number) => html`<text class="flicker" x="${left}" y="${y}" font-size="${size}" font-weight="700" fill="${pink}" filter="url(#glow)">${text}</text><text x="${left}" y="${y}" font-size="${size}" font-weight="700" fill="#fff4fd">${text}</text>`;
	const head = first
		? html`${lit(clip(first.name, 16), 25, 56)}<g text-anchor="end"><text x="${right}" y="40" font-size="12" fill="${cyan}">@${clip(user.login, 16)}</text><text x="${right}" y="57" font-size="12" fill="${t.muted}">${plural(all, "repository", "repositories")}</text></g>`
		: html`${lit("Top languages", 22, 56)}<text x="${width / 2}" y="118" font-size="13.5" text-anchor="middle" fill="${t.muted}">${none}</text>`;
	// As on the neon card, nothing with a glow moves but the light of the sign, which only fades.
	const motion = `.level { transform-origin: 0 ${low}px; animation: level 3.4s ease-in-out infinite; } .flicker { animation: flicker 7s linear infinite; }
@keyframes level { 20% { transform: scaleY(0.8); } 38% { transform: scaleY(0.97); } 60% { transform: scaleY(0.72); } 82% { transform: scaleY(1); } }
@keyframes flicker { 40% { opacity: 1; } 41% { opacity: 0.15; } 42% { opacity: 0.9; } 44% { opacity: 0.1; } 46% { opacity: 1; } 78% { opacity: 1; } 79% { opacity: 0.3; } 80% { opacity: 1; } }
@media (prefers-reduced-motion: reduce) { * { animation: none !important; } }`;
	return String(await html`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${TALL_CARD.height}" viewBox="0 0 ${width} ${TALL_CARD.height}" role="img" aria-label="${label}"><title>${label}</title><style>${raw(`text { font-family: ${FONT}; } ${motion}`)}</style><defs><filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="5" result="far"/><feGaussianBlur in="SourceGraphic" stdDeviation="1.5" result="near"/><feMerge><feMergeNode in="far"/><feMergeNode in="near"/><feMergeNode in="SourceGraphic"/></feMerge></filter><linearGradient id="tube" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${cyan}"/><stop offset="0.5" stop-color="${violet}"/><stop offset="1" stop-color="${pink}"/></linearGradient><radialGradient id="haze" gradientUnits="userSpaceOnUse" cx="90" cy="40" r="260"><stop stop-color="${violet}" stop-opacity="0.32"/><stop offset="1" stop-color="${violet}" stop-opacity="0"/></radialGradient></defs><rect width="${width}" height="${height}" rx="18" fill="${bg}"/><rect width="${width}" height="${height}" rx="18" fill="url(#haze)"/><rect x="9" y="9" width="${width - 18}" height="${height - 18}" rx="12" fill="none" stroke="url(#tube)" stroke-width="2" filter="url(#glow)"/>${head}${columns}${lines}</svg>`);
}

/** What someone's own public repositories are mainly written in: the top language, a square for each repository, and the other languages. */
function languagesCard(user: UserDetail, theme: Theme): Promise<string> {
	const t = THEMES[theme];
	const [left, right] = [20, TALL_CARD.width - 20];
	const { all, list, none, label } = topLanguages(user, t);
	const [first, ...others] = list;
	const head = (text: string) => html`<text x="${left}" y="31" font-size="13" fill="${t.muted}">${text}</text><text x="${right}" y="31" font-size="12" text-anchor="end" fill="${t.muted}">@${clip(user.login, 18)}</text>`;
	if (!first) return smallFrame(TALL_CARD, t, [t.accent, t.accent, t.accent], label, html`${head("Top languages")}<text x="${TALL_CARD.width / 2}" y="118" font-size="13.5" text-anchor="middle" fill="${t.muted}">${none}</text>`);

	// The squares get the room that the lines for the others leave.
	const lines = Math.ceil(others.length / 2);
	const { size, spots } = squaresIn(all, right - left, 108 - lines * 24);
	const colors = list.flatMap(({ repos, color }) => Array<string>(repos).fill(color));
	const squares = spots.map(([x, y], i) => html`<rect x="${left + x + 0.5}" y="${76.5 + y}" width="${size - 1}" height="${size - 1}" rx="${Math.min(8, size / 4)}" fill="${colors[i]}" stroke="${t.line}"/>`);
	const column = (right - left + 24) / 2;
	const legend = others.map(({ name, share, color }, i) => {
		const [x, y] = [left + (i % 2) * column, 188 - (lines - 1 - Math.floor(i / 2)) * 24];
		return html`<rect x="${x + 0.5}" y="${y - 9.5}" width="9" height="9" rx="2.5" fill="${color}" stroke="${t.line}"/><text x="${x + 17}" y="${y}" font-size="13" fill="${t.body}">${clip(name, 16)}</text><text x="${x + column - 24}" y="${y}" font-size="13" font-weight="600" text-anchor="end" fill="${t.text}">${share}</text>`;
	});
	return smallFrame(TALL_CARD, t, [first.color, first.color, first.color], label, html`${head(`Top language · ${number(first.repos)} of ${plural(all, "repository", "repositories")}`)}<text x="${left}" y="61" font-size="25" font-weight="700" fill="${t.text}">${clip(first.name, 18)}</text><text x="${right}" y="61" font-size="25" font-weight="700" text-anchor="end" fill="${t.text}">${first.share}</text>${squares}${legend}`);
}

/** The big card about what someone builds: a banner of their past year, who it is, and their top repositories. */
async function projectsCard(user: UserDetail, theme: Theme): Promise<string> {
	const t = THEMES[theme];
	const { width, height } = PROJECTS.size;
	const { name, place, crown, streak } = userView(user);
	const photo = await photoOf(user.avatar_url);
	const [left, right] = [PAD, width - PAD];

	const banner = 84;
	const weeks = weeksToNow(user.days);
	const most = Math.max(1, ...weeks.map(({ count }) => count));
	const wide = width / Math.max(1, weeks.length);
	const skyline = weeks.map(({ count }, i) => {
		const high = (count / most) * (banner - 42);
		return high > 0 && html`<rect class="bar" style="animation-delay:${(i * 0.05).toFixed(2)}s" x="${(i * wide + 1.5).toFixed(1)}" y="${(banner - high).toFixed(1)}" width="${(wide - 3).toFixed(1)}" height="${high.toFixed(1)}" fill="${t.accent}" fill-opacity="0.28"/>`;
	});
	const face = { x: left + 44, y: banner + 10, r: 40 };

	const rank = user.periods.find(({ period }) => period === "1y")?.rank ?? 0;
	const numbers: [string, string][] = [["Followers", number(user.followers)], ["Repositories", number(user.repos)], ["Worldwide", `#${number(rank)}`], ["Streak", plural(streak, "day")]];
	const facts = numbers.map(([label, value], i) => {
		const x = right - (numbers.length - 1 - i) * 100;
		return html`<text x="${x}" y="${banner + 33}" font-size="19" font-weight="700" fill="${label === "Worldwide" ? t.accent : t.text}">${value}</text><text x="${x}" y="${banner + 52}" font-size="12.5" fill="${t.muted}">${label}</text>`;
	});

	// Two in a row, and an odd one fills its row. With only two, each has a row of its own.
	const repos = user.top_repos.slice(0, 4);
	const [top, gap] = [banner + 78, 12];
	const inRow = repos.length > 2 ? 2 : 1;
	const rows = Math.max(1, Math.ceil(repos.length / inRow));
	const high = (height - PAD + 4 - top - gap * (rows - 1)) / rows;
	const tiles = repos.map((repo, i) => {
		const alone = inRow === 1 || (i === repos.length - 1 && i % 2 === 0);
		const w = alone ? right - left : (right - left - gap) / 2;
		const [x, y] = [left + (i % inRow) * (w + gap), top + Math.floor(i / inRow) * (high + gap)];
		const middle = y + high / 2;
		// GitHub draws ":rocket:" as a picture, which a card has no room for.
		const about = repo.description?.replace(/:[a-z0-9_+-]+:/g, "").replace(/\s+/g, " ").trim() || "No description";
		const stars = number(repo.stars);
		return html`<rect x="${x}" y="${y}" width="${w}" height="${high}" rx="14" fill="${t.tile}" stroke="${t.line}"/><rect class="busy" style="animation-delay:${(2.4 + i * 0.7).toFixed(1)}s" x="${x}" y="${y}" width="${w}" height="${high}" rx="14" pathLength="100" fill="none" stroke="${COLORS[repo.language ?? ""] ?? t.accent}" stroke-width="2" stroke-linecap="round" stroke-dasharray="14 86"/><text x="${x + 16}" y="${middle - 5}" font-size="15" font-weight="600" fill="${t.text}">${clip(repo.name, alone ? 70 : 28)}</text><text x="${x + 16}" y="${middle + 16}" font-size="12.5" fill="${t.muted}">${clip(about, alone ? 90 : 36)}</text><text x="${x + w - 16}" y="${middle - 5}" font-size="13.5" font-weight="600" text-anchor="end" fill="${t.body}">★ ${stars}</text>${repo.language && html`<text x="${x + w - 16}" y="${middle + 16}" font-size="12.5" text-anchor="end" fill="${t.muted}"><tspan class="dot" style="animation-delay:${(2.4 + i * 0.7).toFixed(1)}s" fill="${COLORS[repo.language] ?? t.accent}">●</tspan> ${clip(repo.language, 16)}</text>`}`;
	});
	const none = html`<rect x="${left}" y="${top}" width="${right - left}" height="${high}" rx="14" fill="${t.tile}" stroke="${t.line}"/><text x="${width / 2}" y="${top + high / 2 + 5}" font-size="14" text-anchor="middle" fill="${t.muted}">${user.repos > 0 ? "Top repositories will show here soon." : "No public repositories yet."}</text>`;

	const handle = place ? `@${user.login} · ${place}` : `@${user.login}`;
	// The past year ripples through the banner, then a light in the color of its language runs around each repository.
	const motion = `.busy { opacity: 0; } .bar { transform-box: fill-box; transform-origin: center bottom; }
.bar { animation: bar 7s ease-in-out infinite; } .busy { animation: busy 7s linear infinite; } .dot { animation: dot 7s ease-in-out infinite; }
@keyframes bar { 5% { transform: scaleY(1.3); } 12% { transform: scaleY(1); } }
@keyframes busy { 0% { opacity: 0; stroke-dashoffset: 0; } 3% { opacity: 1; } 21% { opacity: 1; } 24%, 100% { opacity: 0; stroke-dashoffset: -100; } }
@keyframes dot { 6% { fill-opacity: 0.25; } 12% { fill-opacity: 1; } 18% { fill-opacity: 0.25; } 24% { fill-opacity: 1; } }
@media (prefers-reduced-motion: reduce) { * { animation: none !important; } }`;

	const label = `${name} on TopContributor: ${plural(user.followers, "follower")}, rank ${number(rank)} of ${number(user.tracked)}, ${number(streak)}-day streak${repos.length ? `. Top repositories: ${repos.map((repo) => `${repo.name} (${plural(repo.stars, "star")})`).join(", ")}` : ""}`;
	return String(await html`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${label}"><title>${label}</title><style>${raw(`text { font-family: ${FONT}; } ${motion}`)}</style><defs><linearGradient id="banner" x1="0" y1="0" x2="1" y2="0"><stop stop-color="${t.glow2}"/><stop offset="1" stop-color="${t.glow}"/></linearGradient><clipPath id="card"><rect width="${width}" height="${height}" rx="22"/></clipPath><clipPath id="face"><circle cx="${face.x}" cy="${face.y}" r="${face.r}"/></clipPath></defs><g clip-path="url(#card)"><rect width="${width}" height="${height}" fill="${t.bg}"/><rect width="${width}" height="${banner}" fill="url(#banner)"/>${skyline}</g><rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="21.5" fill="none" stroke="${t.line}"/><g transform="translate(${right - 120} 18)">${sign(ICONS.code!, 0, 0, 0.75, t.accent)}<text x="24" y="14" font-size="13" font-weight="600" fill="${t.body}">TopContributor</text></g><circle cx="${face.x}" cy="${face.y}" r="${face.r + 7}" fill="${t.bg}"/>${faceOf(name, photo, crown, face.x, face.y, face.r, t)}<text x="${left + 104}" y="${banner + 33}" font-size="22" font-weight="700" fill="${t.text}">${clip(name, 22)}</text><text x="${left + 104}" y="${banner + 53}" font-size="13.5" fill="${t.muted}">${clip(handle, 40)}</text><g text-anchor="end">${facts}</g>${repos.length ? tiles : none}</svg>`);
}

/** The big card as a neon sign: the photo in the middle, numbers on both sides, and the past year as an equalizer. It has no light version, as nothing glows on white. */
async function neonCard(user: UserDetail): Promise<string> {
	const t = THEMES.dark;
	const [cyan, pink, violet, lime, bg] = ["#2ff3ff", "#ff3fd8", "#a56bff", "#5dffb4", "#0a0716"];
	const { width, height } = NEON.size;
	const { name, place, badges, crown, streak } = userView(user);
	const of = (period: string) => user.periods.find((one) => one.period === period) ?? { count: 0, rank: 0 };
	const [year, total] = [of("1y"), of("total")];
	const photo = await photoOf(user.avatar_url);
	const [left, right, middle] = [36, width - 36, width / 2];
	const face = { y: 92, r: 46 };

	const box = { width: 196, height: 70 };
	const signs: [string, string, string, number, number][] = [
		["Worldwide", `#${number(year.rank)}`, cyan, left, 36],
		place && user.country_rank ? [clip(place, 22), `#${number(user.country_rank)}`, pink, left, 122] : ["In total", number(total.count), pink, left, 122],
		["Past year", number(year.count), violet, right - box.width, 36],
		["Current streak", plural(streak, "day"), lime, right - box.width, 122],
	];
	// A tube leads from each sign to the photo, behind it.
	const tubes = signs.map(([, , color, x, y], i) => {
		const [from, bend] = x < middle ? [x + box.width, 38] : [x, -38];
		const at = y + box.height / 2;
		const line = `M${from} ${at}h${bend}L${middle} ${face.y}`;
		return html`<path d="${line}" fill="none" stroke="${color}" stroke-width="1.5" stroke-linejoin="round" stroke-opacity="0.45"/><path class="run" style="animation-delay:${(i * 0.6).toFixed(1)}s" d="${line}" pathLength="100" fill="none" stroke="${color}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="12 200" stroke-dashoffset="12"/>`;
	});
	const tiles = signs.map(([label, value, color, x, y]) => html`<rect x="${x}" y="${y}" width="${box.width}" height="${box.height}" rx="14" fill="${bg}"/><rect x="${x}" y="${y}" width="${box.width}" height="${box.height}" rx="14" fill="${color}" fill-opacity="0.07" stroke="${color}" stroke-width="2" filter="url(#glow)"/><text x="${x + 18}" y="${y + 26}" font-size="13" fill="${color}">${label}</text><text x="${x + 18}" y="${y + 55}" font-size="26" font-weight="700" fill="${t.text}">${value}</text>`);

	// Dark lines across the columns make them lights, on and off.
	const [high, low, light] = [222, 302, 8];
	const weeks = weeksToNow(user.days);
	const most = Math.max(1, ...weeks.map(({ count }) => count));
	const step = (right - left) / Math.max(1, weeks.length);
	const columns = weeks.map(({ count }, i) => {
		const x = (left + i * step + 2).toFixed(1);
		const on = Math.ceil(((count / most) * (low - high)) / light) * light;
		return html`<rect x="${x}" y="${high}" width="${(step - 4).toFixed(1)}" height="${low - high}" fill="#ffffff" fill-opacity="0.05"/>${on > 0 && html`<rect class="level" style="animation-delay:-${((i * 37) % 30) / 10}s" x="${x}" y="${low - on}" width="${(step - 4).toFixed(1)}" height="${on}" fill="url(#levels)"/>`}`;
	});
	const lines = Array.from({ length: (low - high) / light }, (_, i) => html`<rect x="${left}" y="${high + i * light}" width="${right - left}" height="2" fill="${bg}"/>`);

	const medals = bestOf(badges, badges.length).map((badge, i) => html`<g filter="url(#glow)">${sign(ICONS[badge.icon] ?? ICONS.star!, left + i * 30, 317, 0.8, (METALS[badge.metal] ?? METALS.bronze!)[0])}</g>`);
	const count = badges.length > 0 && html`<text x="${left + badges.length * 30 + 4}" y="331" font-size="12.5" fill="${t.muted}">${plural(badges.length, "achievement")}</text>`;

	// Lights run from the signs to the photo, the equalizer plays, and the light of the name flickers: only the one behind it, so that the name can always be read.
	// Nothing with a glow moves, as a blur for each frame is slow.
	const motion = `.run { opacity: 0; } .level { transform-origin: 0 ${low}px; }
.run { animation: run 4.8s linear infinite; } .level { animation: level 3s ease-in-out infinite; } .flicker { animation: flicker 7s linear infinite; }
@keyframes run { 0% { opacity: 1; stroke-dashoffset: 12; } 30% { opacity: 1; } 34%, 100% { opacity: 0; stroke-dashoffset: -100; } }
@keyframes level { 20% { transform: scaleY(0.62); } 38% { transform: scaleY(0.95); } 60% { transform: scaleY(0.5); } 82% { transform: scaleY(1); } }
@keyframes flicker { 40% { opacity: 1; } 41% { opacity: 0.15; } 42% { opacity: 0.9; } 44% { opacity: 0.1; } 46% { opacity: 1; } 78% { opacity: 1; } 79% { opacity: 0.3; } 80% { opacity: 1; } }
@media (prefers-reduced-motion: reduce) { * { animation: none !important; } }`;

	const label = `${name} on TopContributor: rank ${number(year.rank)} of ${number(user.tracked)}${place && user.country_rank ? `, #${number(user.country_rank)} in ${place}` : ""}, ${plural(year.count, "contribution")} in the past year, ${number(streak)}-day streak, ${plural(badges.length, "achievement")}`;
	return String(await html`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${label}"><title>${label}</title><style>${raw(`text { font-family: ${FONT}; } ${motion}`)}</style><defs><filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="5" result="far"/><feGaussianBlur in="SourceGraphic" stdDeviation="1.5" result="near"/><feMerge><feMergeNode in="far"/><feMergeNode in="near"/><feMergeNode in="SourceGraphic"/></feMerge></filter><linearGradient id="tube" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${cyan}"/><stop offset="0.5" stop-color="${violet}"/><stop offset="1" stop-color="${pink}"/></linearGradient><linearGradient id="levels" gradientUnits="userSpaceOnUse" x1="0" y1="${low}" x2="0" y2="${high}"><stop stop-color="${cyan}"/><stop offset="0.55" stop-color="${violet}"/><stop offset="1" stop-color="${pink}"/></linearGradient><radialGradient id="haze" gradientUnits="userSpaceOnUse" cx="${middle}" cy="${face.y}" r="330"><stop stop-color="${violet}" stop-opacity="0.3"/><stop offset="1" stop-color="${violet}" stop-opacity="0"/></radialGradient><clipPath id="face"><circle cx="${middle}" cy="${face.y}" r="${face.r}"/></clipPath></defs><rect width="${width}" height="${height}" rx="22" fill="${bg}"/><rect width="${width}" height="${height}" rx="22" fill="url(#haze)"/><rect x="11" y="11" width="${width - 22}" height="${height - 22}" rx="16" fill="none" stroke="url(#tube)" stroke-width="2.5" filter="url(#glow)"/>${tubes}${tiles}<circle cx="${middle}" cy="${face.y}" r="${face.r + 11}" fill="${bg}" stroke="url(#tube)" stroke-width="3" filter="url(#glow)"/>${faceOf(name, photo, crown, middle, face.y, face.r, t)}<g text-anchor="middle"><text class="flicker" x="${middle}" y="180" font-size="24" font-weight="700" fill="${pink}" filter="url(#glow)">${clip(name, 22)}</text><text x="${middle}" y="180" font-size="24" font-weight="700" fill="#fff4fd">${clip(name, 22)}</text><text x="${middle}" y="202" font-size="13.5" fill="${cyan}">@${clip(user.login, 39)}</text></g>${columns}${lines}${medals}${count}<g transform="translate(${right - 118} 317)">${sign(ICONS.code!, 0, 0, 0.75, cyan)}<text x="24" y="14" font-size="13" font-weight="600" fill="${t.body}">TopContributor</text></g></svg>`);
}

const MONO = `ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace`;
/** A box with its top right and bottom left corners cut off. */
const cutBox = (x: number, y: number, w: number, h: number, cut: number) =>
	`${x},${y} ${x + w - cut},${y} ${x + w},${y + cut} ${x + w},${y + h} ${x + cut},${y + h} ${x},${y + h - cut}`;

/** The big card as an ID from a cyberpunk game: flat and sharp, black with yellow, or yellow with black in light mode. */
async function cyberpunkCard(user: UserDetail, theme: Theme): Promise<string> {
	const [yellow, black, cyan, red] = ["#fcee0a", "#0b0c10", "#02d7f2", "#ff003c"];
	const c = theme === "dark" ? { bg: black, ink: yellow, text: "#f6f6ee", muted: "#a3a38f", panel: "#17191f" } : { bg: yellow, ink: black, text: black, muted: "#4d4900", panel: black };
	const { width, height } = CYBERPUNK.size;
	const { name, place, badges, crown, streak } = userView(user);
	const of = (period: string) => user.periods.find((one) => one.period === period) ?? { count: 0, rank: 0 };
	const [year, total] = [of("1y"), of("total")];
	const photo = await photoOf(user.avatar_url);
	const mono = (x: number, y: number, text: string, color: string, size = 12, anchor = "start") => html`<text class="mono" x="${x}" y="${y}" font-size="${size}" text-anchor="${anchor}" fill="${color}">${text}</text>`;

	const [left, right] = [30, width - 30];
	const side = { y: 58, size: 136 };
	const main = left + side.size + 26;
	const frame = (shift: number, color: string) => html`<polygon points="${cutBox(left + shift, side.y + shift, side.size, side.size, 20)}" fill="${color}"/>`;
	// Lines over the photo, as on an old screen.
	const portrait = html`${frame(-4, cyan)}${frame(4, red)}<g clip-path="url(#photo)"><rect x="${left}" y="${side.y}" width="${side.size}" height="${side.size}" fill="${c.panel}"/>${
		photo
			? html`<image href="${photo}" x="${left}" y="${side.y}" width="${side.size}" height="${side.size}" preserveAspectRatio="xMidYMid slice"/>`
			: html`<text x="${left + side.size / 2}" y="${side.y + side.size / 2 + 22}" text-anchor="middle" font-size="62" font-weight="800" fill="${yellow}">${[...name][0]?.toUpperCase() ?? "?"}</text>`
	}<rect x="${left}" y="${side.y}" width="${side.size}" height="${side.size}" fill="url(#scan)"/><rect class="beam" x="${left}" y="${side.y - 30}" width="${side.size}" height="30" fill="url(#beam)"/></g>${crown && crownOn(left + 94, side.y + 50, 50, crown)}`;

	// Not a real barcode, but always the same one for the same login.
	let at = left;
	const bars = [];
	for (let i = 0; at < left + side.size - 5; i++) {
		const code = user.login.charCodeAt(i % user.login.length) * (i + 7);
		const wide = 1 + (code % 4);
		bars.push(html`<rect x="${at}" y="222" width="${wide}" height="38" fill="${c.ink}"/>`);
		at += wide + 1 + ((code >> 2) % 3);
	}

	const loud = clip(name, 24).toUpperCase();
	const size = [...loud].length > 16 ? 27 : 36;
	const title = (shift: number, color: string) => html`<text x="${main + shift}" y="90" font-size="${size}" font-weight="800" letter-spacing="1" fill="${color}">${loud}</text>`;
	// One slice of the name jumped to the side. More, and nobody can read it.
	const glitch = html`<g class="one">${title(-size / 18, cyan)}</g><g class="two">${title(size / 18, red)}</g>${title(0, c.text)}<g clip-path="url(#slice)"><rect x="${main - 4}" y="60" width="${right - main}" height="34" fill="${c.bg}"/><g class="jump">${title(size / 6, c.text)}</g></g>`;

	const signs: [string, string][] = [
		["WORLDWIDE", `#${number(year.rank)}`],
		place && user.country_rank ? [clip(place, 16).toUpperCase(), `#${number(user.country_rank)}`] : ["IN TOTAL", number(total.count)],
		["PAST YEAR", number(year.count)],
		["STREAK", plural(streak, "day").toUpperCase()],
	];
	const wide = (right - main - 3 * 10) / 4;
	const tiles = signs.map(([label, value], i) => {
		const x = main + i * (wide + 10);
		return html`<polygon points="${cutBox(x, 132, wide, 66, 12)}" fill="${c.panel}"/><rect x="${x}" y="132" width="4" height="54" fill="${i % 2 ? cyan : red}"/>${mono(x + 16, 153, label, "#a3a38f", 11.5)}<text x="${x + 16}" y="183" font-size="24" font-weight="800" fill="${yellow}">${value}</text>`;
	});

	// Steps, not a curve.
	const [high, low] = [232, 290];
	const weeks = weeksToNow(user.days);
	const most = Math.max(0, ...weeks.map(({ count }) => count));
	const step = (right - main) / Math.max(1, weeks.length);
	const tops = weeks.map(({ count }) => low - Math.round((count / Math.max(1, most)) * (low - high)));
	const line = tops.map((y, i) => `${i ? "V" : `M${main} `}${y}H${(main + (i + 1) * step).toFixed(1)}`).join("");
	const peak = most > 0 ? weeks.findLastIndex(({ count }) => count === most) : -1;
	const signal = html`${mono(main, 222, "SIGNAL // 52 WEEKS", c.muted, 11.5)}${peak >= 0 && mono(right, 222, `PEAK ${number(most)}/WEEK`, c.text, 11.5, "end")}${[0, 1, 2].map((i) => html`<rect x="${main}" y="${high + (i * (low - high)) / 3}" width="${right - main}" height="1" fill="${c.ink}" fill-opacity="0.14"/>`)}${line && html`<path d="${line}V${low}H${main}Z" fill="${c.ink}" fill-opacity="0.18"/><path d="${line}" fill="none" stroke="${c.ink}" stroke-width="2"/>`}${peak >= 0 && html`<path class="run" d="${line}" pathLength="100" fill="none" stroke="${theme === "dark" ? cyan : red}" stroke-width="3" stroke-dasharray="6 200" stroke-dashoffset="6"/><rect class="peak" x="${(main + peak * step).toFixed(1)}" y="${high}" width="${step.toFixed(1)}" height="${low - high}" fill="${red}"/>`}<rect x="${main}" y="${low}" width="${right - main}" height="2" fill="${c.ink}"/>`;

	const chips = bestOf(badges, badges.length).map((badge, i) => html`<polygon points="${cutBox(main + i * 34, 305, 28, 28, 7)}" fill="${c.panel}"/>${sign(ICONS[badge.icon] ?? ICONS.star!, main + i * 34 + 6, 311, 0.67, (METALS[badge.metal] ?? METALS.bronze!)[0])}`);
	const foot = html`${chips}${badges.length > 0 && mono(main + badges.length * 34 + 6, 323, `${badges.length} UNLOCKED`, c.muted, 11.5)}<g transform="translate(${right - 118} 309)">${sign(ICONS.code!, 0, 0, 0.75, theme === "dark" ? cyan : black)}<text x="24" y="14" font-size="13" font-weight="700" fill="${c.text}">TopContributor</text></g>`;

	// The name glitches, a beam scans the photo, the stripes roll on and a light runs along the signal. The name itself and the numbers stand still.
	const motion = `.beam, .run { opacity: 0; }
.beam { animation: beam 5s linear infinite; } .run { animation: run 5s linear infinite; } .peak { animation: peak 5s step-end infinite; } .roll { animation: roll 1.6s linear infinite; }
.one { animation: one 5s step-end infinite; } .two { animation: two 5s step-end infinite; } .jump { animation: jump 5s step-end infinite; }
@keyframes beam { 0% { opacity: 1; transform: translateY(0); } 45% { opacity: 1; } 46%, 100% { opacity: 0; transform: translateY(${side.size + 30}px); } }
@keyframes run { 0% { opacity: 1; stroke-dashoffset: 6; } 60% { opacity: 1; } 62%, 100% { opacity: 0; stroke-dashoffset: -100; } }
@keyframes peak { 0% { opacity: 1; } 62% { opacity: 0.2; } 65% { opacity: 1; } 68% { opacity: 0.2; } 71%, 100% { opacity: 1; } }
@keyframes roll { from { transform: translateX(0); } to { transform: translateX(${(16 * Math.SQRT2).toFixed(2)}px); } }
@keyframes one { 0% { transform: translate(0, 0); } 70% { transform: translate(-7px, 2px); } 72% { transform: translate(5px, -2px); } 74% { transform: translate(-3px, 0); } 76%, 100% { transform: translate(0, 0); } }
@keyframes two { 0% { transform: translate(0, 0); } 70% { transform: translate(7px, -2px); } 72% { transform: translate(-5px, 2px); } 74% { transform: translate(3px, 0); } 76%, 100% { transform: translate(0, 0); } }
@keyframes jump { 0% { transform: translateX(0); } 70% { transform: translateX(-14px); } 72% { transform: translateX(10px); } 74% { transform: translateX(-4px); } 76%, 100% { transform: translateX(0); } }
@media (prefers-reduced-motion: reduce) { * { animation: none !important; } }`;

	const label = `${name} on TopContributor: rank ${number(year.rank)} of ${number(user.tracked)}${place && user.country_rank ? `, #${number(user.country_rank)} in ${place}` : ""}, ${plural(year.count, "contribution")} in the past year, ${number(streak)}-day streak, ${plural(badges.length, "achievement")}`;
	return String(await html`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${label}"><title>${label}</title><style>${raw(`text { font-family: ${FONT}; } .mono { font-family: ${MONO}; letter-spacing: 0.5px; } ${motion}`)}</style><defs><pattern id="hazard" width="16" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="8" height="16" fill="${c.ink}"/></pattern><pattern id="scan" width="4" height="4" patternUnits="userSpaceOnUse"><rect width="4" height="1.2" fill="#000000" fill-opacity="0.28"/></pattern><clipPath id="photo"><polygon points="${cutBox(left, side.y, side.size, side.size, 20)}"/></clipPath><linearGradient id="beam" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${cyan}" stop-opacity="0"/><stop offset="1" stop-color="${cyan}" stop-opacity="0.6"/></linearGradient><clipPath id="stripes"><rect x="${right - 210}" y="25" width="170" height="12"/></clipPath><clipPath id="slice"><rect x="${main - 4}" y="${(90 - size * 0.24).toFixed(1)}" width="${right - main}" height="${(size / 10).toFixed(1)}"/></clipPath></defs><polygon points="${cutBox(0, 0, width, height, 34)}" fill="${c.bg}"/><polygon points="${cutBox(1.5, 1.5, width - 3, height - 3, 33.4)}" fill="none" stroke="${c.ink}" stroke-width="3"/>${mono(left, 36, `RANK ${number(year.rank)}/${number(user.tracked)}`, c.muted)}${mono(main, 36, "CONTRIBUTOR FILE", c.muted)}<g clip-path="url(#stripes)"><rect class="roll" x="${right - 250}" y="25" width="210" height="12" fill="url(#hazard)"/></g>${portrait}${bars}${mono(left, 278, clip(user.login, 17).toUpperCase(), c.muted, 11.5)}${glitch}${mono(main, 116, `@${clip(user.login, 39)}${place ? ` // ${clip(place, 24).toUpperCase()}` : ""}`, theme === "dark" ? cyan : c.text, 13)}${tiles}${signal}${foot}</svg>`);
}

/** The big card as a small device: knobs for the ranks, a slider for each month, a screen, and a button for each achievement. The light comes from the top left. */
async function tactileCard(user: UserDetail, theme: Theme): Promise<string> {
	const orange = "#ff6b35";
	const c = theme === "dark"
		? { top: "#363940", low: "#26282d", well: "#1b1d21", lit: "#5a5f6a", shade: "#000000", dark: 0.55, bright: 0.09, text: "#f4f3ef", muted: "#a9abb2", screen: "#0c1a13", ink: "#7dffb3", dim: "#4fae7c" }
		: { top: "#f3f1eb", low: "#dedad1", well: "#cbc6bb", lit: "#ffffff", shade: "#6d6552", dark: 0.38, bright: 0.95, text: "#2a2b2f", muted: "#625f57", screen: "#b8c6a0", ink: "#1c2716", dim: "#4c5b3f" };
	const { width, height } = TACTILE.size;
	const { name, place, badges, crown, streak } = userView(user);
	const of = (period: string) => user.periods.find((one) => one.period === period) ?? { count: 0, rank: 0 };
	const [year, total] = [of("1y"), of("total")];
	const longest = longestStreak(user.days.counts);
	const photo = await photoOf(user.avatar_url);
	const [left, right] = [38, width - 38];

	// Pressed into the plastic: dark above, a light edge below.
	const press = (x: number, y: number, w: number, h: number, r: number, fill = c.well) => html`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="url(#edge)" stroke-width="2"/>`;
	const face = { x: left + 44, y: 82, r: 38 };
	const person = html`<circle cx="${face.x}" cy="${face.y}" r="${face.r + 9}" fill="${c.well}" stroke="url(#edge)" stroke-width="2"/>${faceOf(name, photo, crown, face.x, face.y, face.r, THEMES[theme])}<text x="${left + 108}" y="80" font-size="25" font-weight="700" fill="${c.lit}" transform="translate(0 1.2)">${clip(name, 22)}</text><text x="${left + 108}" y="80" font-size="25" font-weight="700" fill="${c.text}">${clip(name, 22)}</text><text x="${left + 108}" y="104" font-size="14" fill="${c.muted}">@${clip(user.login, 39)}</text>`;

	const lcd = { x: 536, y: 36, width: right - 536, height: 92 };
	const screen = html`${press(lcd.x - 6, lcd.y - 6, lcd.width + 12, lcd.height + 12, 16)}<rect x="${lcd.x}" y="${lcd.y}" width="${lcd.width}" height="${lcd.height}" rx="10" fill="${c.screen}"/><g class="mono"><text x="${lcd.x + 16}" y="${lcd.y + 24}" font-size="12" fill="${c.dim}">PAST YEAR</text><text x="${lcd.x + 16}" y="${lcd.y + 60}" font-size="34" font-weight="700" fill="${c.ink}">${number(year.count)}</text><text x="${lcd.x + 16}" y="${lcd.y + 80}" font-size="12" fill="${c.dim}">TOTAL ${number(total.count)}</text><g text-anchor="end"><text x="${right - 16}" y="${lcd.y + 24}" font-size="12" fill="${c.dim}">STREAK</text><text x="${right - 16}" y="${lcd.y + 60}" font-size="34" font-weight="700" fill="${c.ink}">${number(streak)}</text><text x="${right - 16}" y="${lcd.y + 80}" font-size="12" fill="${c.dim}">${streak === 1 ? "DAY" : "DAYS"}</text></g></g><path d="M${lcd.x} ${lcd.y + 10}a10 10 0 0 1 10-10h${lcd.width * 0.42}l-46 ${lcd.height}h-${lcd.width * 0.42 - 46}a10 10 0 0 1-10-10z" fill="#ffffff" fill-opacity="0.06"/><g clip-path="url(#lcd)"><path class="sweep" d="M${lcd.x - 60} ${lcd.y}h34l-46 ${lcd.height}h-34z" fill="#ffffff" fill-opacity="${theme === "dark" ? 0.12 : 0.3}"/></g>`;

	// All the way to the right is the best there is.
	const standing = (rank: number, all: number) => (year.count > 0 ? (all > 1 ? 1 - (rank - 1) / (all - 1) : 1) : 0);
	const knobs: [string, string, number][] = [
		[`#${number(year.rank)}`, "Worldwide", standing(year.rank, user.tracked)],
		place && user.country_rank ? [`#${number(user.country_rank)}`, clip(place, 18), standing(user.country_rank, user.country_tracked)] : [`${Math.round((streak / Math.max(1, longest)) * 100)}%`, "Of the best streak", streak / Math.max(1, longest)],
	];
	const dials = knobs.map(([value, label, share], i) => {
		const [x, y, r] = [left + 58 + i * 148, 202, 33];
		const lit = (n: number) => share > 0 && n / 10 <= share + 0.001;
		const ticks = Array.from({ length: 11 }, (_, n) => html`<rect${lit(n) && raw(` class="tick" style="animation-delay:${(0.5 + i * 0.4 + n * 0.08).toFixed(2)}s"`)} x="${x - 1.25}" y="${y - r - 13}" width="2.5" height="7" rx="1.25" transform="rotate(${-135 + n * 27} ${x} ${y})" fill="${lit(n) ? orange : c.well}"/>`);
		return html`${ticks}<circle cx="${x}" cy="${y}" r="${r}" fill="url(#cap)" filter="url(#up)"/><circle cx="${x}" cy="${y}" r="${r - 7}" fill="url(#dish)"/><g class="turn" style="transform-origin:${x}px ${y}px;animation-delay:${(0.5 + i * 0.4).toFixed(1)}s"><rect x="${x - 2.5}" y="${y - r + 4}" width="5" height="15" rx="2.5" transform="rotate(${(-135 + Math.max(0, Math.min(1, share)) * 270).toFixed(1)} ${x} ${y})" fill="${orange}"/></g><g text-anchor="middle"><text x="${x}" y="264" font-size="20" font-weight="700" fill="${c.text}">${value}</text><text x="${x}" y="282" font-size="12.5" fill="${c.muted}">${label}</text></g>`;
	});

	const months = monthsOf(user.days).slice(-12);
	const most = Math.max(1, ...months.map(({ count }) => count));
	const track = { left: left + 318, high: 160, low: 262 };
	const step = (right - track.left) / Math.max(1, months.length);
	const at = months.map(({ label, count }, i) => ({ label, count, x: track.left + step * (i + 0.5), y: track.low - 8 - (count / most) * (track.low - track.high - 16) }));
	// The parts of a slider move together.
	const slide = (i: number, count: number) => count > 0 && raw(` class="slide" style="animation-delay:${(1.6 + i * 0.12).toFixed(2)}s"`);
	const slots = at.map(({ x, y, count, label }, i) => html`<rect x="${(x - 5).toFixed(1)}" y="${track.high}" width="10" height="${track.low - track.high}" rx="5" fill="${c.well}" stroke="${c.shade}" stroke-opacity="${c.dark}"/>${count > 0 && html`<rect${slide(i, count)} x="${(x - 2.5).toFixed(1)}" y="${y.toFixed(1)}" width="5" height="${(track.low - 3 - y).toFixed(1)}" rx="2.5" fill="${orange}"/>`}<text x="${x}" y="282" font-size="12" text-anchor="middle" fill="${c.muted}">${label}</text>`);
	const caps = at.map(({ x, y, count }, i) => html`<rect${slide(i, count)} x="${(x - 14).toFixed(1)}" y="${(y - 8).toFixed(1)}" width="28" height="16" rx="5" fill="${count === most ? orange : "url(#cap)"}"/>`);
	const grips = at.map(({ x, y, count }, i) => html`<rect${slide(i, count)} x="${(x - 8).toFixed(1)}" y="${(y - 1).toFixed(1)}" width="16" height="2" rx="1" fill="${count === most ? "#ffffff" : c.muted}"/>`);

	const best = bestOf(badges, badges.length);
	const key = (i: number) => left + i * 42;
	const keys = html`<g filter="url(#up)">${best.map((badge, i) => {
		const [metal, , pale] = METALS[badge.metal] ?? METALS.bronze!;
		return html`<linearGradient id="k${i}" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${pale}"/><stop offset="0.6" stop-color="${metal}"/></linearGradient><rect class="key" style="animation-delay:${(3.8 + i * 0.16).toFixed(2)}s" x="${key(i)}" y="298" width="34" height="34" rx="10" fill="url(#k${i})"/>`;
	})}</g>${best.map((badge, i) => html`<g class="key" style="animation-delay:${(3.8 + i * 0.16).toFixed(2)}s">${sign(ICONS[badge.icon] ?? ICONS.star!, key(i) + 7.4, 305.4, 0.8, (METALS[badge.metal] ?? METALS.bronze!)[1])}</g>`)}${badges.length > 0 && html`<text x="${key(best.length) + 6}" y="320" font-size="12.5" fill="${c.muted}">${plural(badges.length, "achievement")}</text>`}`;

	// As if someone tried it out: the knobs, the sliders, then the buttons. Each part comes back to where it was.
	const motion = `.sweep { opacity: 0; }
.sweep { animation: sweep 7s ease-in-out infinite; } .tick { animation: tick 7s ease-in-out infinite; } .turn { animation: turn 7s ease-in-out infinite; } .slide { animation: slide 7s ease-in-out infinite; } .key { animation: key 7s ease-in-out infinite; }
@keyframes sweep { 0% { opacity: 1; transform: translateX(0); } 22% { opacity: 1; transform: translateX(${lcd.width + 140}px); } 23%, 100% { opacity: 0; transform: translateX(${lcd.width + 140}px); } }
@keyframes tick { 3% { opacity: 0.25; } 9% { opacity: 1; } }
@keyframes turn { 5% { transform: rotate(-14deg); } 11% { transform: rotate(5deg); } 16% { transform: rotate(0deg); } }
@keyframes slide { 5% { transform: translateY(-5px); } 11% { transform: translateY(0); } }
@keyframes key { 3% { transform: translateY(3px); } 7% { transform: translateY(0); } }
@media (prefers-reduced-motion: reduce) { * { animation: none !important; } }`;

	const label = `${name} on TopContributor: rank ${number(year.rank)} of ${number(user.tracked)}${place && user.country_rank ? `, #${number(user.country_rank)} in ${place}` : ""}, ${plural(year.count, "contribution")} in the past year, ${number(streak)}-day streak, ${plural(badges.length, "achievement")}`;
	return String(await html`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${label}"><title>${label}</title><style>${raw(`text { font-family: ${FONT}; } .mono text { font-family: ${MONO}; } ${motion}`)}</style><defs><linearGradient id="body" x1="0" y1="0" x2="0.4" y2="1"><stop stop-color="${c.top}"/><stop offset="1" stop-color="${c.low}"/></linearGradient><linearGradient id="cap" x1="0" y1="0" x2="0.6" y2="1"><stop stop-color="${c.lit}"/><stop offset="1" stop-color="${c.low}"/></linearGradient><linearGradient id="dish" x1="0" y1="0" x2="0.6" y2="1"><stop stop-color="${c.low}"/><stop offset="1" stop-color="${c.top}"/></linearGradient><linearGradient id="edge" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${c.shade}" stop-opacity="${c.dark}"/><stop offset="1" stop-color="${c.lit}"/></linearGradient><linearGradient id="rim" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#ffffff" stop-opacity="${c.bright}"/><stop offset="1" stop-color="${c.shade}" stop-opacity="${c.dark}"/></linearGradient><filter id="up" x="-30%" y="-30%" width="160%" height="170%"><feDropShadow in="SourceGraphic" dx="3" dy="5" stdDeviation="4" flood-color="${c.shade}" flood-opacity="${c.dark}" result="low"/><feDropShadow in="SourceGraphic" dx="-2" dy="-2" stdDeviation="2.5" flood-color="#ffffff" flood-opacity="${c.bright}" result="high"/><feMerge><feMergeNode in="low"/><feMergeNode in="high"/></feMerge></filter><clipPath id="lcd"><rect x="${lcd.x}" y="${lcd.y}" width="${lcd.width}" height="${lcd.height}" rx="10"/></clipPath><clipPath id="face"><circle cx="${face.x}" cy="${face.y}" r="${face.r}"/></clipPath></defs><rect width="${width}" height="${height}" rx="30" fill="url(#body)"/><rect x="1.5" y="1.5" width="${width - 3}" height="${height - 3}" rx="28.5" fill="none" stroke="url(#rim)" stroke-width="3"/>${person}${screen}${dials}${slots}<g filter="url(#up)">${caps}</g>${grips}${keys}<g transform="translate(${right - 118} 306)">${sign(ICONS.code!, 0, 0, 0.75, orange)}<text x="24" y="14" font-size="13" font-weight="600" fill="${c.text}">TopContributor</text></g></svg>`);
}

const SERIF = `Georgia, "Times New Roman", "Noto Serif", serif`;
const HAND = `"Segoe Print", "Bradley Hand", "Marker Felt", "Comic Sans MS", cursive`;

/** The big card as things on a desk: a photo, a name plate, a note, a gauge and a counter. The light comes from above. */
async function deskCard(user: UserDetail, theme: Theme): Promise<string> {
	const c = theme === "dark"
		? { wood: ["#5b3a24", "#3a2314"], grain: "0.07 0.03 0.01", gap: "#160b05", burnt: "#e2c7a0", leather: ["#33211a", "#1d120d"] }
		: { wood: ["#e3bd88", "#c99a60"], grain: "0.42 0.24 0.09", gap: "#7d5227", burnt: "#4d2d12", leather: ["#8a4b2c", "#64321a"] };
	const { width, height } = DESK.size;
	const { name, place, badges, crown, streak } = userView(user);
	const of = (period: string) => user.periods.find((one) => one.period === period) ?? { count: 0, rank: 0 };
	const [year, total] = [of("1y"), of("total")];
	const photo = await photoOf(user.avatar_url);
	const screw = (x: number, y: number, turn: number) => html`<circle cx="${x}" cy="${y}" r="4.5" fill="url(#steel)" stroke="#4a3a14" stroke-width="0.8"/><path d="M${x - 3} ${y}h6" transform="rotate(${turn} ${x} ${y})" stroke="#3c2f10" stroke-width="1.4"/>`;

	const planks = html`<rect width="${width}" height="${height}" fill="url(#wood)"/><rect width="${width}" height="${height}" filter="url(#grain)"/>${[120, 240].map((y) => html`<rect y="${y - 1}" width="${width}" height="2" fill="${c.gap}" fill-opacity="0.75"/><rect y="${y + 1}" width="${width}" height="1" fill="#ffffff" fill-opacity="0.16"/>`)}`;

	const card = { x: 38, y: 34, w: 164, h: 200, pad: 12 };
	const side = card.w - 2 * card.pad;
	const polaroid = html`<g class="sway"><g transform="rotate(-4 120 134)"><rect x="${card.x}" y="${card.y}" width="${card.w}" height="${card.h}" rx="3" fill="url(#paper)" filter="url(#drop)"/><rect x="${card.x + card.pad}" y="${card.y + card.pad}" width="${side}" height="${side}" fill="#2b2622"/>${
		photo
			? html`<image href="${photo}" x="${card.x + card.pad}" y="${card.y + card.pad}" width="${side}" height="${side}" preserveAspectRatio="xMidYMid slice"/>`
			: html`<text class="serif" x="${card.x + card.w / 2}" y="${card.y + card.pad + side / 2 + 22}" font-size="64" text-anchor="middle" fill="#efe6d2">${[...name][0]?.toUpperCase() ?? "?"}</text>`
	}<path d="M${card.x + card.pad} ${card.y + card.pad}h${side}l-${side} ${side * 0.8}z" fill="#ffffff" fill-opacity="0.1"/><rect x="${card.x + card.pad}" y="${card.y + card.pad}" width="${side}" height="${side}" fill="none" stroke="#000000" stroke-opacity="0.35"/><text class="hand" x="${card.x + card.w / 2}" y="${card.y + card.h - 16}" font-size="15" text-anchor="middle" fill="#2c3a6b">@${clip(user.login, 15)}</text>${crown && crownOn(card.x + card.w - 46, card.y + 46, 48, crown)}</g></g><ellipse cx="121" cy="43" rx="9" ry="4" fill="#000000" fill-opacity="0.35"/><circle cx="117" cy="36" r="8.5" fill="url(#pin)"/>`;

	const plate = { x: 232, y: 34, w: 326, h: 72 };
	const middle = plate.x + plate.w / 2;
	const engraved = (y: number, size: number, text: string, extra = "") => html`<g text-anchor="middle" font-size="${size}" ${raw(extra)}><text class="serif" x="${middle}" y="${y + 1.2}" fill="#fff3c4" fill-opacity="0.85">${text}</text><text class="serif" x="${middle}" y="${y}" fill="#3d2b06">${text}</text></g>`;
	const plaque = html`<rect x="${plate.x}" y="${plate.y}" width="${plate.w}" height="${plate.h}" rx="6" fill="url(#brass)" filter="url(#drop)"/><rect x="${plate.x + 5}" y="${plate.y + 5}" width="${plate.w - 10}" height="${plate.h - 10}" rx="3" fill="none" stroke="#6d5214" stroke-opacity="0.6"/><g clip-path="url(#plate)"><path class="glint" d="M${plate.x - 30} ${plate.y}h26l-24 ${plate.h}h-26z" fill="#ffffff" fill-opacity="0.5"/></g>${screw(plate.x + 14, plate.y + 14, 30)}${screw(plate.x + plate.w - 14, plate.y + 14, -50)}${screw(plate.x + 14, plate.y + plate.h - 14, 80)}${screw(plate.x + plate.w - 14, plate.y + plate.h - 14, 10)}${engraved(place ? 67 : 78, [...name].length > 16 ? 20 : 25, clip(name, 24), 'font-weight="700"')}${place && engraved(89, 12.5, clip(place, 26).toUpperCase(), 'letter-spacing="2"')}`;

	const note = { x: 236, y: 124, w: 318, h: 128 };
	const lines: [string, string][] = [
		["Worldwide", `#${number(year.rank)} of ${number(user.tracked)}`],
		place && user.country_rank ? [clip(place, 18), `#${number(user.country_rank)} of ${number(user.country_tracked)}`] : ["Followers", number(user.followers)],
		["Past year", number(year.count)],
		["Streak", plural(streak, "day")],
	];
	const paper = html`<g transform="rotate(1 ${middle} 188)"><rect x="${note.x}" y="${note.y}" width="${note.w}" height="${note.h}" fill="url(#paper)" filter="url(#drop)"/><path d="M${note.x + 30} ${note.y}v${note.h}" stroke="#d9534f" stroke-opacity="0.55"/>${lines.map(([label, value], i) => {
		const y = note.y + 29 + i * 27;
		return html`<rect x="${note.x}" y="${y + 6}" width="${note.w}" height="1" fill="#6f9ac4" fill-opacity="0.5"/><text class="type" x="${note.x + 42}" y="${y}" font-size="14.5" fill="#4b4539">${label}</text><text class="type" x="${note.x + note.w - 16}" y="${y}" font-size="16" font-weight="700" text-anchor="end" fill="#211d16">${value}</text>`;
	})}</g>`;

	const panel = { x: 586, y: 34, w: 238, h: 292 };
	const dial = { x: panel.x + panel.w / 2, y: 131, r: 67 };
	const weeks = weeksToNow(user.days);
	const most = Math.max(0, ...weeks.map(({ count }) => count));
	const now = weeks.at(-1)?.count ?? 0;
	// From 0 on the left to the best week of the year on the right.
	const turn = (share: number) => -120 + share * 240;
	const point = (share: number, r: number) => {
		const angle = ((turn(share) - 90) * Math.PI) / 180;
		return `${(dial.x + r * Math.cos(angle)).toFixed(1)} ${(dial.y + r * Math.sin(angle)).toFixed(1)}`;
	};
	const gauge = html`<circle cx="${dial.x}" cy="${dial.y}" r="${dial.r + 8}" fill="url(#brass)" filter="url(#drop)"/><circle cx="${dial.x}" cy="${dial.y}" r="${dial.r}" fill="url(#face)" stroke="#3d2b06" stroke-opacity="0.7" stroke-width="1.5"/><path d="M${point(0.8, 53)}A53 53 0 0 1 ${point(1, 53)}" fill="none" stroke="#c8322b" stroke-width="7"/>${Array.from({ length: 21 }, (_, i) => html`<rect x="${dial.x - (i % 5 ? 0.6 : 1.2)}" y="${dial.y - 61}" width="${i % 5 ? 1.2 : 2.4}" height="${i % 5 ? 6 : 11}" fill="#2c2418" transform="rotate(${turn(i / 20)} ${dial.x} ${dial.y})"/>`)}<g text-anchor="middle"><text class="serif" x="${dial.x}" y="${dial.y - 22}" font-size="11.5" fill="#5b4f3a">Past 7 days</text><text class="serif" x="${dial.x}" y="${dial.y + 35}" font-size="21" font-weight="700" fill="#211a10">${number(now)}</text><text class="serif" x="${dial.x}" y="${dial.y + 54}" font-size="11" fill="#5b4f3a">${most > 0 ? `best ${number(most)}` : ""}</text></g><g class="needle"><path d="M${dial.x - 3} ${dial.y + 12}L${dial.x} ${dial.y - 51}L${dial.x + 3} ${dial.y + 12}z" fill="#c8322b" transform="rotate(${turn(now / Math.max(1, most)).toFixed(1)} ${dial.x} ${dial.y})"/></g><circle cx="${dial.x}" cy="${dial.y}" r="7" fill="url(#steel)" stroke="#3d2b06" stroke-width="0.8"/><path d="M${dial.x - 60} ${dial.y - 14}a62 62 0 0 1 120 0q-60 -30 -120 0z" fill="#ffffff" fill-opacity="0.2"/>`;

	const digits = [...String(total.count).padStart(6, "0")];
	const wheel = 27;
	const first = dial.x - (digits.length * wheel) / 2;
	const counter = html`<rect x="${first - 7}" y="216" width="${digits.length * wheel + 14}" height="46" rx="5" fill="url(#brass)" filter="url(#drop)"/><rect x="${first - 1}" y="222" width="${digits.length * wheel + 2}" height="34" fill="#000000"/>${digits.map((digit, i) => html`<rect x="${first + i * wheel + 0.75}" y="222" width="${wheel - 1.5}" height="34" fill="url(#wheel)"/><text class="wheel" x="${first + (i + 0.5) * wheel}" y="247" font-size="23" font-weight="700" text-anchor="middle" fill="#f7f1e1">${digit}</text>`)}`;
	const gold = html`<g text-anchor="middle"><text class="serif" x="${dial.x}" y="279" font-size="11.5" fill="#e6c878">Contributions in total</text></g><g transform="translate(${dial.x - 59} 289)">${sign(ICONS.code!, 0, 0, 0.75, "#e6c878")}<text x="24" y="14" font-size="13" font-weight="600" fill="#f3dfa9">TopContributor</text></g>`;
	const leather = html`<rect x="${panel.x}" y="${panel.y}" width="${panel.w}" height="${panel.h}" rx="16" fill="url(#leather)" filter="url(#drop)"/><rect x="${panel.x}" y="${panel.y}" width="${panel.w}" height="${panel.h}" rx="16" filter="url(#hide)" clip-path="url(#panel)"/><rect x="${panel.x + 7}" y="${panel.y + 7}" width="${panel.w - 14}" height="${panel.h - 14}" rx="10" fill="none" stroke="#e9c890" stroke-opacity="0.75" stroke-width="1.6" stroke-dasharray="7 5" stroke-linecap="round"/>`;

	const best = bestOf(badges, badges.length);
	const coins = html`${best.map((badge, i) => {
		const [metal, deep, pale] = METALS[badge.metal] ?? METALS.bronze!;
		const x = 58 + i * 38;
		return html`<g class="coin" style="animation-delay:${(3.2 + i * 0.14).toFixed(2)}s"><radialGradient id="c${i}" cx="0.35" cy="0.28" r="0.85"><stop stop-color="${pale}"/><stop offset="0.5" stop-color="${metal}"/><stop offset="1" stop-color="${deep}"/></radialGradient><g filter="url(#drop)"><circle cx="${x}" cy="300" r="17" fill="url(#c${i})"/></g><circle cx="${x}" cy="300" r="13.5" fill="none" stroke="${deep}" stroke-opacity="0.7" stroke-width="1.2" stroke-dasharray="1.6 1.6"/>${sign(ICONS[badge.icon] ?? ICONS.star!, x - 7.2, 293.6, 0.6, "#ffffff")}${sign(ICONS[badge.icon] ?? ICONS.star!, x - 7.2, 292.8, 0.6, deep)}</g>`;
	})}${badges.length > 0 && html`<text class="serif" x="${58 + best.length * 38 - 10}" y="305" font-size="14" fill="${c.burnt}">${plural(badges.length, "achievement")}</text>`}`;

	// The photo sways on its pin, the needle trembles, a glint crosses the name plate, and the coins hop.
	const motion = `.glint { opacity: 0; } .sway { transform-origin: 117px 36px; } .needle { transform-origin: ${dial.x}px ${dial.y}px; }
.sway { animation: sway 8s ease-in-out infinite; } .needle { animation: needle 2.6s ease-in-out infinite; } .glint { animation: glint 8s ease-in-out infinite; } .coin { animation: coin 8s ease-in-out infinite; }
@keyframes sway { 25% { transform: rotate(1.4deg); } 75% { transform: rotate(-1.4deg); } }
@keyframes needle { 18% { transform: rotate(3deg); } 34% { transform: rotate(-2deg); } 55% { transform: rotate(4deg); } 78% { transform: rotate(-1deg); } }
@keyframes glint { 8% { opacity: 0; transform: translateX(0); } 9% { opacity: 1; } 33% { opacity: 1; transform: translateX(${plate.w + 64}px); } 34%, 100% { opacity: 0; transform: translateX(${plate.w + 64}px); } }
@keyframes coin { 3% { transform: translateY(-5px); } 6% { transform: translateY(0); } 8% { transform: translateY(-1.5px); } 10% { transform: translateY(0); } }
@media (prefers-reduced-motion: reduce) { * { animation: none !important; } }`;

	const label = `${name} on TopContributor: rank ${number(year.rank)} of ${number(user.tracked)}${place && user.country_rank ? `, #${number(user.country_rank)} in ${place}` : ""}, ${plural(year.count, "contribution")} in the past year, ${number(streak)}-day streak, ${plural(badges.length, "achievement")}`;
	const noise = (id: string, frequency: string, color: string, slope: number, start: number) => {
		const [r, g, b] = color.split(" ");
		return html`<filter id="${id}" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="${frequency}" numOctaves="3" seed="7"/><feColorMatrix values="0 0 0 0 ${r} 0 0 0 0 ${g} 0 0 0 0 ${b} ${slope} 0 0 0 ${start}"/></filter>`;
	};
	const shade = (id: string, stops: [number, string][], x2 = 0, y2 = 1) => html`<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${stops.map(([offset, color]) => html`<stop offset="${offset}" stop-color="${color}"/>`)}</linearGradient>`;
	return String(await html`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${label}"><title>${label}</title><style>${raw(`text { font-family: ${FONT}; } .serif { font-family: ${SERIF}; } .hand { font-family: ${HAND}; } .type { font-family: "Courier New", Courier, monospace; } .wheel { font-family: ${MONO}; } ${motion}`)}</style><defs>${shade("wood", [[0, c.wood[0]!], [1, c.wood[1]!]])}${shade("leather", [[0, c.leather[0]!], [1, c.leather[1]!]])}${shade("brass", [[0, "#f6e3a1"], [0.3, "#d2a942"], [0.52, "#f3dc8f"], [0.75, "#b98a2b"], [1, "#8f661a"]], 0.5)}${shade("steel", [[0, "#fdfaf0"], [1, "#8d8468"]], 1)}${shade("paper", [[0, "#fffdf5"], [1, "#efe6cf"]], 0.3)}${shade("wheel", [[0, "#050505"], [0.45, "#4a4742"], [1, "#050505"]])}<radialGradient id="face" cx="0.5" cy="0.4" r="0.7"><stop stop-color="#fffaf0"/><stop offset="1" stop-color="#d9caa4"/></radialGradient><radialGradient id="pin" cx="0.35" cy="0.3" r="0.8"><stop stop-color="#ffb3a8"/><stop offset="0.4" stop-color="#dd3a2b"/><stop offset="1" stop-color="#7e130b"/></radialGradient>${noise("grain", "0.006 0.16", c.grain, 2.6, -0.95)}${noise("hide", "0.55", "0 0 0", 1.5, -0.55)}<filter id="drop" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="1" dy="4" stdDeviation="4" flood-color="#000000" flood-opacity="0.45"/></filter><clipPath id="card"><rect width="${width}" height="${height}" rx="22"/></clipPath><clipPath id="plate"><rect x="${plate.x}" y="${plate.y}" width="${plate.w}" height="${plate.h}" rx="6"/></clipPath><clipPath id="panel"><rect x="${panel.x}" y="${panel.y}" width="${panel.w}" height="${panel.h}" rx="16"/></clipPath></defs><g clip-path="url(#card)">${planks}${leather}${gauge}${counter}${gold}${plaque}${paper}${polaroid}${coins}</g><rect x="0.75" y="0.75" width="${width - 1.5}" height="${height - 1.5}" rx="21.3" fill="none" stroke="${c.gap}" stroke-opacity="0.7" stroke-width="1.5"/></svg>`);
}

/** Words on up to `most` lines of about `wide` letters. The last one ends in "…" if there are more. */
function linesOf(text: string, wide: number, most: number) {
	const lines: string[] = [""];
	for (const word of text.replace(/\s+/g, " ").trim().split(" ")) {
		const line = lines.at(-1)!;
		if (line && [...line, ...word].length >= wide) lines.push(word);
		else lines[lines.length - 1] = line ? `${line} ${word}` : word;
	}
	const shown = lines.slice(0, most).map((line) => clip(line, wide));
	if (lines.length > most) shown[most - 1] = `${clip(shown[most - 1]!, wide - 1).replace(/[\s.,;…]+$/, "")}…`;
	return shown;
}

/** The big card as frosted glass over colors. An image can't blur what is behind it, so each pane has a blurred copy of the background. */
async function glassCard(user: UserDetail, theme: Theme): Promise<string> {
	const dark = theme === "dark";
	const c = dark
		? { back: ["#0c1030", "#260f3d"], orbs: ["#3f6dff", "#c044ff", "#ff5a9d", "#12b8c4"], tint: "#0d0f2b", veil: 0.42, edge: [0.55, 0.08], text: "#ffffff", muted: "#d0d2ec", track: ["#ffffff", 0.14], rings: ["#6db3ff", "#ff7fc0", "#ffcb5c"] }
		: { back: ["#dfe9ff", "#ffe6f2"], orbs: ["#7fb0ff", "#c79bff", "#ff9ccb", "#7fe0d3"], tint: "#ffffff", veil: 0.58, edge: [1, 0.35], text: "#191b3a", muted: "#474a6b", track: ["#191b3a", 0.09], rings: ["#2f6fed", "#d6347f", "#c97a00"] };
	const { width, height } = GLASS.size;
	const { name, place, badges, crown, streak } = userView(user);
	const of = (period: string) => user.periods.find((one) => one.period === period) ?? { count: 0, rank: 0 };
	const [year, total] = [of("1y"), of("total")];
	const { counts } = user.days;
	const longest = longestStreak(counts);
	const photo = await photoOf(user.avatar_url);

	// Sharp edges, so that the glass has something to blur.
	const [blue, violet, pink, teal] = c.orbs;
	const back = html`<g id="back"><rect width="${width}" height="${height}" fill="url(#wall)"/><circle cx="70" cy="40" r="120" fill="${blue}"/><circle cx="430" cy="215" r="105" fill="${pink}"/><circle cx="800" cy="70" r="125" fill="${violet}"/><circle cx="235" cy="345" r="75" fill="${violet}"/><circle cx="690" cy="330" r="95" fill="${teal}"/></g>`;
	const panes = [{ x: 30, y: 30, w: 384, h: 190 }, { x: 434, y: 30, w: 396, h: 190 }, { x: 30, y: 240, w: 800, h: 92 }];
	const glass = panes.map(({ x, y, w, h }, i) => html`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="24" fill="${c.tint}" filter="url(#lift)"/><clipPath id="p${i}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="24"/></clipPath><g clip-path="url(#p${i})"><use href="#back" filter="url(#frost)"/><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c.tint}" fill-opacity="${c.veil}"/><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#shine)"/><path class="sweep" style="animation-delay:${(i * 0.7).toFixed(1)}s" d="M${x - 130} ${y}h70l-50 ${h}h-70z" fill="url(#light)"/></g><rect x="${x + 0.75}" y="${y + 0.75}" width="${w - 1.5}" height="${h - 1.5}" rx="23.3" fill="none" stroke="url(#edge)" stroke-width="1.5"/>`);

	const face = { x: 98, y: 94, r: 38 };
	const about = user.bio?.trim() || `On GitHub since ${new Date(user.joined_at).getUTCFullYear()}`;
	const person = html`${faceOf(name, photo, crown, face.x, face.y, face.r, THEMES[theme])}<text x="156" y="88" font-size="24" font-weight="700" fill="${c.text}">${clip(name, 18)}</text><text x="156" y="111" font-size="13.5" fill="${c.muted}">${clip(place ? `@${user.login} · ${place}` : `@${user.login}`, 33)}</text>${linesOf(about, 48, 2).map((line, i) => html`<text x="56" y="${157 + i * 18}" font-size="13.5" fill="${c.text}">${line}</text>`)}<text x="388" y="204" font-size="12.5" text-anchor="end" fill="${c.muted}">${plural(user.followers, "follower")}</text><g transform="translate(56 190)">${sign(ICONS.code!, 0, 0, 0.75, c.rings[0]!)}<text x="24" y="14" font-size="13" font-weight="600" fill="${c.text}">TopContributor</text></g>`;

	// A full ring is the first place, or the best streak of the year.
	const standing = (rank: number, all: number) => (year.count > 0 ? (all > 1 ? 1 - (rank - 1) / all : 1) : 0);
	const active = counts.filter(Boolean).length;
	const rings: [string, string, string, number][] = [
		["Worldwide", `#${number(year.rank)}`, `of ${number(user.tracked)}`, standing(year.rank, user.tracked)],
		place && user.country_rank ? [clip(place, 20), `#${number(user.country_rank)}`, `of ${number(user.country_tracked)}`, standing(user.country_rank, user.country_tracked)] : ["Active days", number(active), "in the past year", active / Math.max(1, counts.length)],
		["Current streak", plural(streak, "day"), `best ${number(longest)}`, streak / Math.max(1, longest)],
	];
	const hub = { x: 532, y: 125 };
	const circles = rings.map(([label, value, note, share], i) => {
		const r = 70 - i * 19;
		const around = 2 * Math.PI * r;
		// The round ends add to a line, so it is shorter by them: otherwise the second place would close the ring, too.
		const line = share >= 1 ? around : Math.max(0.1, share * around - 13);
		const start = share >= 1 ? -90 : -90 + (6.5 / around) * 360;
		const y = 66 + i * 50;
		const color = c.rings[i]!;
		return html`<circle cx="${hub.x}" cy="${hub.y}" r="${r}" fill="none" stroke="${c.track[0]}" stroke-opacity="${c.track[1]}" stroke-width="13"/>${share > 0 && html`<circle cx="${hub.x}" cy="${hub.y}" r="${r}" fill="none" stroke="${color}" stroke-width="13" stroke-linecap="round" stroke-dasharray="${line.toFixed(1)} ${(around * 2).toFixed(1)}" transform="rotate(${start.toFixed(1)} ${hub.x} ${hub.y})"/><circle class="run" style="--far:-${(line * 0.86).toFixed(1)}px;animation-delay:${(2.2 + i * 0.25).toFixed(2)}s" cx="${hub.x}" cy="${hub.y}" r="${r}" fill="none" stroke="#ffffff" stroke-opacity="0.75" stroke-width="4" stroke-linecap="round" stroke-dasharray="${(line * 0.14).toFixed(1)} ${(around * 2).toFixed(1)}" transform="rotate(${start.toFixed(1)} ${hub.x} ${hub.y})"/>`}<circle class="dot" style="animation-delay:${(2.2 + i * 0.25).toFixed(2)}s" cx="636" cy="${y - 4.5}" r="5" fill="${color}"/><text x="650" y="${y}" font-size="12.5" fill="${c.muted}">${label}</text><text x="650" y="${y + 23}" font-size="20" font-weight="700" fill="${c.text}">${value}<tspan font-size="12.5" font-weight="400" fill="${c.muted}" dx="7">${note}</tspan></text>`;
	});

	const months = monthsOf(user.days).slice(-12);
	const most = Math.max(1, ...months.map(({ count }) => count));
	const pills = months.map(({ count }, i) => {
		const x = 304 + i * 16.5;
		const high = count > 0 ? Math.max(9, (count / most) * 52) : 0;
		return html`<rect x="${x}" y="260" width="9" height="52" rx="4.5" fill="${c.track[0]}" fill-opacity="${c.track[1]}"/>${high > 0 && html`<rect class="pill" style="animation-delay:${(3.6 + i * 0.08).toFixed(2)}s" x="${x}" y="${(312 - high).toFixed(1)}" width="9" height="${high.toFixed(1)}" rx="4.5" fill="${c.rings[count === most ? 1 : 0]}"/>`}`;
	});
	const best = bestOf(badges, badges.length);
	const chips = best.map((badge, i) => {
		const x = 806 - 13 - (best.length - 1 - i) * 29;
		const [metal, deep] = METALS[badge.metal] ?? METALS.bronze!;
		return html`<g class="chip" style="animation-delay:${(4.6 + i * 0.12).toFixed(2)}s"><circle cx="${x}" cy="277" r="13" fill="#ffffff" fill-opacity="${dark ? 0.14 : 0.7}" stroke="#ffffff" stroke-opacity="${dark ? 0.3 : 0.9}"/>${sign(ICONS[badge.icon] ?? ICONS.star!, x - 7.2, 269.8, 0.6, dark ? metal : deep)}</g>`;
	});
	const foot = html`<text x="56" y="287" font-size="26" font-weight="700" fill="${c.text}">${number(year.count)}</text><text x="56" y="309" font-size="12.5" fill="${c.muted}">Past year</text><text x="176" y="287" font-size="26" font-weight="700" fill="${c.text}">${number(total.count)}</text><text x="176" y="309" font-size="12.5" fill="${c.muted}">In total</text>${pills}${chips}${best.length > 0 && html`<text x="806" y="312" font-size="12.5" text-anchor="end" fill="${c.muted}">${plural(badges.length, "achievement")}</text>`}`;

	// A light crosses the panes, then runs along the rings. The colors behind stand still, as the glass would have to blur them again for each frame.
	const motion = `.sweep, .run { opacity: 0; } .pill, .chip, .dot { transform-box: fill-box; transform-origin: center; } .pill { transform-origin: center bottom; }
.sweep { animation: sweep 8s ease-in-out infinite; } .run { animation: run 8s ease-in-out infinite; } .dot { animation: pop 8s ease-in-out infinite; } .pill { animation: pill 8s ease-in-out infinite; } .chip { animation: pop 8s ease-in-out infinite; }
@keyframes sweep { 0% { opacity: 1; transform: translateX(0); } 28% { opacity: 1; transform: translateX(980px); } 29%, 100% { opacity: 0; transform: translateX(980px); } }
@keyframes run { 0% { opacity: 0; stroke-dashoffset: 0; } 2% { opacity: 1; } 17% { opacity: 1; } 20%, 100% { opacity: 0; stroke-dashoffset: var(--far); } }
@keyframes pill { 4% { transform: scaleY(0.75); } 9% { transform: scaleY(1); } }
@keyframes pop { 4% { transform: scale(1.18); } 9% { transform: scale(1); } }
@media (prefers-reduced-motion: reduce) { * { animation: none !important; } }`;

	const label = `${name} on TopContributor: rank ${number(year.rank)} of ${number(user.tracked)}${place && user.country_rank ? `, #${number(user.country_rank)} in ${place}` : ""}, ${plural(year.count, "contribution")} in the past year, ${number(streak)}-day streak, ${plural(badges.length, "achievement")}`;
	return String(await html`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${label}"><title>${label}</title><style>${raw(`text { font-family: ${FONT}; } ${motion}`)}</style><defs><linearGradient id="wall" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${c.back[0]}"/><stop offset="1" stop-color="${c.back[1]}"/></linearGradient><linearGradient id="shine" x1="0" y1="0" x2="0.5" y2="1"><stop stop-color="#ffffff" stop-opacity="${dark ? 0.16 : 0.45}"/><stop offset="0.6" stop-color="#ffffff" stop-opacity="0"/></linearGradient><linearGradient id="edge" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#ffffff" stop-opacity="${c.edge[0]}"/><stop offset="1" stop-color="#ffffff" stop-opacity="${c.edge[1]}"/></linearGradient><filter id="frost" filterUnits="userSpaceOnUse" x="0" y="0" width="${width}" height="${height}"><feGaussianBlur stdDeviation="20"/></filter><filter id="lift" x="-10%" y="-20%" width="120%" height="160%"><feDropShadow dx="0" dy="8" stdDeviation="10" flood-color="${dark ? "#000000" : "#3a3f7a"}" flood-opacity="${dark ? 0.4 : 0.22}"/></filter><clipPath id="card"><rect width="${width}" height="${height}" rx="26"/></clipPath><linearGradient id="light" x1="0" y1="0" x2="1" y2="0"><stop stop-color="#ffffff" stop-opacity="0"/><stop offset="0.5" stop-color="#ffffff" stop-opacity="${dark ? 0.22 : 0.7}"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></linearGradient><clipPath id="face"><circle cx="${face.x}" cy="${face.y}" r="${face.r}"/></clipPath></defs><g clip-path="url(#card)">${back}${glass}${person}${circles}${foot}</g></svg>`);
}

/** The big card in loud, flat blocks with thick outlines and hard shadows. The blocks have the same colors in both modes, always with black on them. */
async function neubrutalismCard(user: UserDetail, theme: Theme): Promise<string> {
	const [ink, paper, yellow, pink, blue, green, orange] = ["#000000", "#fffdf5", "#ffd60a", "#ff7ac6", "#5cc8ff", "#7bed8d", "#ff9b54"];
	const c = theme === "dark" ? { bg: "#2b2350", text: "#fffdf5", muted: "#d5cdf5", shade: "#fffdf5", dot: 0.1 } : { bg: "#fff1d6", text: ink, muted: "#4a4336", shade: ink, dot: 0.13 };
	const { width, height } = NEUBRUTALISM.size;
	const { name, place, badges, crown, streak } = userView(user);
	const of = (period: string) => user.periods.find((one) => one.period === period) ?? { count: 0, rank: 0 };
	const [year, total] = [of("1y"), of("total")];
	const { counts } = user.days;
	const photo = await photoOf(user.avatar_url);
	const [left, right] = [28, 818];

	const shadowOf = (x: number, y: number, w: number, h: number, shadow: number) => html`<rect x="${x + shadow}" y="${y + shadow}" width="${w}" height="${h}" fill="${c.shade}" stroke="${c.shade}" stroke-width="3"/>`;
	const topOf = (x: number, y: number, w: number, h: number, fill: string) => html`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" stroke="${ink}" stroke-width="3"/>`;
	const block = (x: number, y: number, w: number, h: number, fill: string) => html`${shadowOf(x, y, w, h, 6)}${topOf(x, y, w, h, fill)}`;
	/** A small block that is pressed onto its shadow after some seconds, with what is on it. */
	const button = (x: number, y: number, w: number, h: number, fill: string, after: number, inside: unknown) => html`${shadowOf(x, y, w, h, 4)}<g class="press" style="animation-delay:${after.toFixed(2)}s">${topOf(x, y, w, h, fill)}${inside}</g>`;
	/** The value gets smaller if it is too long for the narrowest block. */
	const fact = (x: number, y: number, label: string, value: string, note: string, size: number) => html`<g fill="${ink}"><text x="${x + 14}" y="${y + 25}" font-size="13" font-weight="700">${label}</text><text x="${x + 14}" y="${y + 33 + size}" font-size="${Math.min(size, Math.floor(230 / value.length))}" font-weight="900" letter-spacing="-0.5">${value}</text><text x="${x + 14}" y="${y + 54 + size}" font-size="13" font-weight="600">${note}</text></g>`;

	const side = 116;
	const portrait = html`${block(left, 28, side, side, pink)}${
		photo
			? html`<image href="${photo}" x="${left + 1.5}" y="29.5" width="${side - 3}" height="${side - 3}" preserveAspectRatio="xMidYMid slice"/>`
			: html`<text x="${left + side / 2}" y="107" text-anchor="middle" font-size="60" font-weight="900" fill="${ink}">${[...name][0]?.toUpperCase() ?? "?"}</text>`
	}${crown && crownOn(left + 78, 80, 50, crown)}`;
	const about = user.bio?.trim() || `On GitHub since ${new Date(user.joined_at).getUTCFullYear()}`;
	const loud = clip(name, 20);
	const person = html`<text x="168" y="60" font-size="${[...loud].length > 13 ? 23 : 34}" font-weight="900" letter-spacing="-0.5" fill="${c.text}">${loud}</text><text x="168" y="84" font-size="13.5" font-weight="600" fill="${c.muted}">${clip(place ? `@${user.login} · ${place}` : `@${user.login}`, 36)}</text>${linesOf(about, 45, 2).map((line, i) => html`<text x="168" y="${115 + i * 19}" font-size="13" font-weight="500" fill="${c.text}">${line}</text>`)}`;

	const active = counts.filter(Boolean).length;
	const [first, second] = [470, 652];
	const burst = Array.from({ length: 28 }, (_, i) => {
		const [r, angle] = [i % 2 ? 23 : 30, (i / 28) * 2 * Math.PI];
		return `${(618 + r * Math.cos(angle)).toFixed(1)},${(42 + r * Math.sin(angle)).toFixed(1)}`;
	}).join(" ");
	// A rank without contributions is the last one, which says nothing.
	const sticker = year.count > 0 && html`<g transform="rotate(10 618 42)" text-anchor="middle" fill="${ink}"><polygon class="spin" points="${burst}" fill="${paper}" stroke="${ink}" stroke-width="2.5" stroke-linejoin="round"/><text x="618" y="39" font-size="9.5" font-weight="800">TOP</text><text x="618" y="53" font-size="14" font-weight="900">${shareOf(year.rank, user.tracked).slice(4)}</text></g>`;
	const ranks = html`${block(first, 28, 166, side, yellow)}${fact(first, 28, "Worldwide", `#${number(year.rank)}`, `of ${number(user.tracked)}`, 42)}${block(second, 28, 166, side, blue)}${
		place && user.country_rank ? fact(second, 28, clip(place, 18), `#${number(user.country_rank)}`, `of ${number(user.country_tracked)}`, 42) : fact(second, 28, "Active days", number(active), "in the past year", 42)
	}${sticker}`;

	const months = monthsOf(user.days).slice(-12);
	const most = Math.max(0, ...months.map(({ count }) => count));
	const top = most > 0 ? months.findLastIndex(({ count }) => count === most) : -1;
	const chart = { x: 234, y: 168, w: 402, low: 246 };
	const step = (chart.w - 28) / Math.max(1, months.length);
	const bars = months.map(({ label, count }, i) => {
		const x = chart.x + 14 + i * step;
		const high = count > 0 ? Math.max(4, (count / most) * 44) : 0;
		return html`${high > 0 && html`<rect class="bar" style="animation-delay:${(0.4 + i * 0.1).toFixed(1)}s" x="${(x + 3).toFixed(1)}" y="${(chart.low - high).toFixed(1)}" width="${(step - 6).toFixed(1)}" height="${high.toFixed(1)}" fill="${i === top ? pink : blue}" stroke="${ink}" stroke-width="2"/>`}<text x="${(x + step / 2).toFixed(1)}" y="262" font-size="11.5" font-weight="600" text-anchor="middle">${label}</text>`;
	});
	const middle = html`${block(left, chart.y, 190, 102, green)}${fact(left, chart.y, "Past year", number(year.count), `${number(total.count)} in total`, 34)}${block(chart.x, chart.y, chart.w, 102, paper)}<g fill="${ink}"><text x="${chart.x + 14}" y="193" font-size="13" font-weight="700">By month</text>${top >= 0 && html`<text x="${chart.x + chart.w - 14}" y="193" font-size="13" font-weight="600" text-anchor="end">Best: ${number(most)}</text>`}${bars}<rect x="${chart.x + 14}" y="${chart.low - 1}" width="${chart.w - 28}" height="3"/></g>${block(second, chart.y, 166, 102, orange)}${fact(second, chart.y, "Current streak", plural(streak, "day"), `Best: ${number(longestStreak(counts))}`, 34)}`;

	const best = bestOf(badges, badges.length);
	const chips = best.map((badge, i) => button(left + i * 43, 294, 32, 32, (METALS[badge.metal] ?? METALS.bronze!)[0], 2.6 + i * 0.16, sign(ICONS[badge.icon] ?? ICONS.star!, left + i * 43 + 7, 301, 0.75, ink)));
	const foot = html`${chips}<text x="${left + (best.length && best.length * 43 + 6)}" y="315" font-size="13" font-weight="700" fill="${c.text}">${[best.length > 0 && plural(best.length, "achievement"), best.length < 8 && plural(user.followers, "follower")].filter(Boolean).join(" · ")}</text>${button(second, 294, 166, 32, paper, 4.6, html`${sign(ICONS.code!, second + 17, 301, 0.75, ink)}<text x="${second + 42}" y="315" font-size="13.5" font-weight="800" fill="${ink}">TopContributor</text>`)}`;

	// The sticker turns behind its text, the months jump, and the buttons are pressed one after another.
	const motion = `.spin { transform-origin: 618px 42px; } .bar { transform-box: fill-box; transform-origin: center bottom; }
.spin { animation: spin 14s linear infinite; } .bar { animation: bar 7s ease-in-out infinite; } .press { animation: press 7s ease-out infinite; }
@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
@keyframes bar { 3% { transform: scaleY(0.6); } 6% { transform: scaleY(1.1); } 9% { transform: scaleY(1); } }
@keyframes press { 2% { transform: translate(4px, 4px); } 4% { transform: translate(4px, 4px); } 7% { transform: translate(0, 0); } }
@media (prefers-reduced-motion: reduce) { * { animation: none !important; } }`;

	const label = `${name} on TopContributor: rank ${number(year.rank)} of ${number(user.tracked)}${place && user.country_rank ? `, #${number(user.country_rank)} in ${place}` : ""}, ${plural(year.count, "contribution")} in the past year, ${number(streak)}-day streak, ${plural(badges.length, "achievement")}`;
	return String(await html`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${label}"><title>${label}</title><style>${raw(`text { font-family: ${FONT}; } ${motion}`)}</style><defs><pattern id="dots" width="16" height="16" patternUnits="userSpaceOnUse"><circle cx="8" cy="8" r="1.4" fill="${c.text}" fill-opacity="${c.dot}"/></pattern></defs><rect x="10" y="10" width="850" height="350" fill="${c.shade}"/><rect x="2" y="2" width="846" height="346" fill="${c.bg}"/><rect x="2" y="2" width="846" height="346" fill="url(#dots)" stroke="${ink}" stroke-width="4"/>${portrait}${person}${ranks}${middle}${foot}</svg>`);
}

/** The big card as a mosaic of bright blocks, edge to edge. Only the blocks with the name and the bio change with the theme. */
async function blocksCard(user: UserDetail, theme: Theme): Promise<string> {
	const [ink, white, coral, peach, yellow, blue, violet, green, pink] = ["#14102b", "#ffffff", "#ff5c42", "#ff8f6b", "#ffd21f", "#2743f5", "#6a2cf0", "#1fdc93", "#ff8ccf"];
	const c = theme === "dark" ? { name: "#1a1533", bio: "#262047", text: white, muted: "#c3bbe8" } : { name: "#efeaff", bio: "#e0d7ff", text: ink, muted: "#544c7a" };
	const { width, height } = BLOCKS.size;
	const { name, place, badges, crown, streak } = userView(user);
	const of = (period: string) => user.periods.find((one) => one.period === period) ?? { count: 0, rank: 0 };
	const [year, total] = [of("1y"), of("total")];
	const { counts } = user.days;
	const photo = await photoOf(user.avatar_url);

	// Their edges are crisp: smooth ones would leave a thin line between two blocks when the card is scaled.
	const block = (x: number, y: number, w: number, h: number, fill: string) => html`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/>`;
	/** A label, a number that gets smaller if it is too long for the block, and a note. */
	const fact = (x: number, w: number, fill: string, color: string, label: string, value: string, note: string, unit = "") => html`${block(x, 180, w, 110, fill)}<g fill="${color}"><text x="${x + 20}" y="207" font-size="13" font-weight="600">${label}</text><text x="${x + 20}" y="251" font-size="${Math.min(44, Math.floor((w - 40 - unit.length * 10) / value.length / 0.6))}" font-weight="800" letter-spacing="-1">${value}${unit && html`<tspan font-size="18" letter-spacing="0" dx="6">${unit}</tspan>`}</text><text x="${x + 20}" y="274" font-size="13" font-weight="500">${note}</text></g>`;

	const portrait = html`${block(0, 0, 180, 180, pink)}${
		photo
			? html`<image href="${photo}" width="180" height="180" preserveAspectRatio="xMidYMid slice"/>`
			: html`<circle cx="180" cy="180" r="180" fill="${yellow}"/><text x="90" y="126" text-anchor="middle" font-size="100" font-weight="800" fill="${ink}">${[...name][0]?.toUpperCase() ?? "?"}</text>`
	}${crown && html`${block(0, 136, 44, 44, METALS[crown]![0])}<path d="${CROWN}" transform="translate(9 145.5) scale(1.08)" fill="${ink}"/>`}`;
	const loud = clip(name, 21);
	const about = user.bio?.trim() || `On GitHub since ${new Date(user.joined_at).getUTCFullYear()}`;
	const lines = linesOf(about, 50, 2);
	const person = html`${block(180, 0, 380, 120, c.name)}<text x="204" y="62" font-size="${[...loud].length > 14 ? 27 : 38}" font-weight="800" letter-spacing="-0.5" fill="${c.text}">${loud}</text><text x="204" y="90" font-size="14" font-weight="500" fill="${c.muted}">${clip(place ? `@${user.login} · ${place}` : `@${user.login}`, 42)}</text>${block(180, 120, 380, 60, c.bio)}${lines.map((line, i) => html`<text x="204" y="${(lines.length > 1 ? 145 : 154) + i * 19}" font-size="13" font-weight="500" fill="${c.text}">${line}</text>`)}`;

	const rank = `#${number(year.rank)}`;
	// A rank without contributions is the last one, which says nothing.
	const world = html`${block(560, 0, 300, 180, coral)}<g clip-path="url(#world)">${[[126, peach], [84, yellow], [42, white]].map(([r, color], i) => html`<circle class="ring" style="animation-delay:${(0.5 - i * 0.25).toFixed(2)}s" cx="860" cy="180" r="${r}" fill="${color}"/>`)}</g><g fill="${ink}"><text x="584" y="36" font-size="14" font-weight="600">Worldwide</text><text x="580" y="122" font-size="${Math.min(92, Math.floor(420 / rank.length))}" font-weight="800" letter-spacing="-2">${rank}</text><text x="584" y="156" font-size="14" font-weight="600">of ${number(user.tracked)}${year.count > 0 && ` · ${shareOf(year.rank, user.tracked)}`}</text></g>`;

	const facts = html`${fact(0, 210, blue, white, "Past year", number(year.count), `${number(total.count)} in total`)}${
		place && user.country_rank
			? fact(210, 175, yellow, ink, clip(place, 18), `#${number(user.country_rank)}`, `of ${number(user.country_tracked)}`)
			: fact(210, 175, yellow, ink, "Active days", number(counts.filter(Boolean).length), "in the past year")
	}${fact(385, 175, green, ink, "Current streak", number(streak), `Best: ${number(longestStreak(counts))}`, streak === 1 ? "day" : "days")}`;

	// Each month is a block, too: they touch, like the rest.
	const months = monthsOf(user.days).slice(-12);
	const most = Math.max(0, ...months.map(({ count }) => count));
	const top = most > 0 ? months.findLastIndex(({ count }) => count === most) : -1;
	const wide = 300 / Math.max(1, months.length);
	const chart = html`${block(560, 180, 300, 110, violet)}${months.map(({ label, count }, i) => {
		const x = 560 + i * wide;
		const high = count > 0 ? Math.max(4, Math.round((count / most) * 72)) : 0;
		return html`${high > 0 && html`<rect class="bar" style="animation-delay:${(1.2 + i * 0.1).toFixed(1)}s" x="${x.toFixed(1)}" y="${268 - high}" width="${(wide + 0.2).toFixed(1)}" height="${high}" fill="${i === top ? yellow : i % 2 ? pink : "#ffb8e2"}"/>`}<text x="${(x + wide / 2).toFixed(1)}" y="283" font-size="11.5" font-weight="600" text-anchor="middle" fill="${white}">${label[0]}</text>`;
	})}`;

	// A block for each achievement, and shapes where there is none.
	const best = bestOf(badges, badges.length);
	const cells = Math.max(10, best.length);
	const cell = 560 / cells;
	/** A shape that gets smaller for a moment, one after another along the row. */
	const pop = (i: number) => raw(` class="pop" style="animation-delay:${(2.8 + i * 0.16).toFixed(2)}s"`);
	const shapes = [
		(x: number, a: string, b: string, i: number) => html`${block(x, 290, cell, 70, a)}<path${pop(i)} d="M${x} 360V${360 - cell}A${cell} ${cell} 0 0 1 ${x + cell} 360Z" fill="${b}"/>`,
		(x: number, a: string, b: string, i: number) => html`${block(x, 290, cell, 70, a)}<circle${pop(i)} cx="${x + cell / 2}" cy="325" r="${cell * 0.32}" fill="${b}"/>`,
		(x: number, a: string, b: string, i: number) => html`${block(x, 290, cell, 70, a)}<path${pop(i)} d="M${x} 290H${x + cell}L${x} 360Z" fill="${b}"/>`,
		(x: number, a: string, b: string, i: number) => html`${block(x, 290, cell, 70, a)}<path${pop(i)} d="M${x} 290H${x + cell}A${cell / 2} ${cell / 2} 0 0 1 ${x} 290ZM${x} 360H${x + cell}A${cell / 2} ${cell / 2} 0 0 0 ${x} 360Z" fill="${b}"/>`,
	];
	const pairs = [[violet, pink], [coral, yellow], [blue, green], [pink, violet], [yellow, coral], [green, blue]] as const;
	const row = Array.from({ length: cells }, (_, i) => {
		const x = i * cell;
		const badge = best[i];
		const pair = pairs[i % pairs.length]!;
		if (!badge) return shapes[i % shapes.length]!(x, ...pair, i);
		return html`${block(x, 290, cell, 70, pair[0])}<g${pop(i)}><circle cx="${x + cell / 2}" cy="325" r="${cell * 0.38}" fill="${(METALS[badge.metal] ?? METALS.bronze!)[0]}"/>${sign(ICONS[badge.icon] ?? ICONS.star!, x + cell / 2 - 10.8, 314.2, 0.9, ink)}</g>`;
	});
	const foot = html`${row}${block(560, 290, 300, 70, c.name)}<text x="584" y="321" font-size="13" font-weight="600" fill="${c.text}">${best.length > 0 && `${plural(best.length, "achievement")} · `}${plural(user.followers, "follower")}</text>${sign(ICONS.code!, 582, 329, 0.75, theme === "dark" ? pink : violet)}<text x="607" y="342.5" font-size="13" font-weight="600" fill="${c.muted}">TopContributor</text>`;

	// The rings beat from the middle out, the months move in a wave, and then the row below. The blocks stand still, so that no gap opens between two.
	const motion = `.ring { transform-origin: 860px 180px; } .bar, .pop { transform-box: fill-box; transform-origin: center; } .bar { transform-origin: center bottom; }
.ring { animation: ring 3.5s ease-in-out infinite; } .bar { animation: bar 7s ease-in-out infinite; } .pop { animation: pop 7s ease-in-out infinite; }
@keyframes ring { 30% { transform: scale(1.1); } 60% { transform: scale(1); } }
@keyframes bar { 5% { transform: scaleY(0.7); } 11% { transform: scaleY(1); } }
@keyframes pop { 4% { transform: scale(0.72); } 9% { transform: scale(1); } }
@media (prefers-reduced-motion: reduce) { * { animation: none !important; } }`;

	const label = `${name} on TopContributor: rank ${number(year.rank)} of ${number(user.tracked)}${place && user.country_rank ? `, #${number(user.country_rank)} in ${place}` : ""}, ${plural(year.count, "contribution")} in the past year, ${number(streak)}-day streak, ${plural(badges.length, "achievement")}`;
	return String(await html`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${label}"><title>${label}</title><style>${raw(`text { font-family: ${FONT}; } g rect { shape-rendering: crispEdges; } ${motion}`)}</style><defs><clipPath id="card"><rect width="${width}" height="${height}" rx="20"/></clipPath><clipPath id="world"><rect x="560" width="300" height="180"/></clipPath></defs><g clip-path="url(#card)">${portrait}${person}${world}${facts}${chart}${foot}</g></svg>`);
}

/** The big card as a bento grid: rounded tiles of different sizes, each with one fact and a small picture of it. */
async function bentoCard(user: UserDetail, theme: Theme): Promise<string> {
	const c = theme === "dark"
		? { bg: "#0b0b0d", tile: "#1a1a1e", line: "#2b2b31", text: "#ffffff", muted: "#a5a5ae", soft: "#34343c", hot: "#ff9f45", good: "#4fd68b" }
		: { bg: "#eef0f4", tile: "#ffffff", line: "#e2e5eb", text: "#16171a", muted: "#63666f", soft: "#e3e6ec", hot: "#e8690b", good: "#148a4c" };
	const t = THEMES[theme];
	const { width, height } = BENTO.size;
	const { name, place, badges, crown, streak } = userView(user);
	const of = (period: string) => user.periods.find((one) => one.period === period) ?? { count: 0, rank: 0 };
	const [year, total] = [of("1y"), of("total")];
	const { start, counts } = user.days;
	const longest = longestStreak(counts);
	const photo = await photoOf(user.avatar_url);

	// 6 columns and 3 rows.
	const [pad, gap] = [15, 12];
	const [column, line] = [(width - 2 * pad - 5 * gap) / 6, (height - 2 * pad - 2 * gap) / 3];
	const at = (col: number, row: number, cols = 1, rows = 1) => ({ x: pad + col * (column + gap), y: pad + row * (line + gap), w: cols * column + (cols - 1) * gap, h: rows * line + (rows - 1) * gap });
	const tile = ({ x, y, w, h }: ReturnType<typeof at>, fill = c.tile) => html`<rect x="${x + 0.5}" y="${y + 0.5}" width="${w - 1}" height="${h - 1}" rx="18" fill="${fill}" stroke="${fill === c.tile ? c.line : "none"}"/>`;
	const small = (x: number, y: number, text: string, color = c.muted, anchor = "start") => html`<text x="${x}" y="${y}" font-size="12.5" font-weight="500" text-anchor="${anchor}" fill="${color}">${text}</text>`;
	/** A number that gets smaller if it is too long for `room`. */
	const large = (x: number, y: number, text: string, room: number, size: number, color = c.text) => html`<text x="${x}" y="${y}" font-size="${Math.min(size, Math.floor(room / text.length / 0.6))}" font-weight="700" letter-spacing="-0.5" fill="${color}">${text}</text>`;

	const who = at(0, 0, 2, 2);
	const face = { x: who.x + 57, y: who.y + 58, r: 36 };
	const about = user.bio?.trim() || `On GitHub since ${new Date(user.joined_at).getUTCFullYear()}`;
	const loud = clip(name, 21);
	const person = html`${tile(who)}${faceOf(name, photo, crown, face.x, face.y, face.r, t)}<g text-anchor="end">${large(who.x + who.w - 18, who.y + 54, number(user.followers), 110, 19)}</g>${small(who.x + who.w - 18, who.y + 73, user.followers === 1 ? "follower" : "followers", c.muted, "end")}<text x="${who.x + 18}" y="${who.y + 130}" font-size="${[...loud].length > 15 ? 19 : 23}" font-weight="700" letter-spacing="-0.3" fill="${c.text}">${loud}</text>${small(who.x + 18, who.y + 150, clip(place ? `@${user.login} · ${place}` : `@${user.login}`, 36))}${linesOf(about, 39, 2).map((text, i) => small(who.x + 18, who.y + 177 + i * 17, text, c.text))}`;

	// Where the rank is among everyone: all the way to the right is the first place.
	const world = at(2, 0, 2);
	const standing = year.count > 0 ? (user.tracked > 1 ? 1 - (year.rank - 1) / (user.tracked - 1) : 1) : 0;
	const [from, to] = [world.x + 22, world.x + world.w - 22];
	const worldwide = html`${tile(world, "url(#sky)")}${small(world.x + 18, world.y + 26, "Worldwide", "#ffffff")}${year.count > 0 && small(world.x + world.w - 18, world.y + 26, shareOf(year.rank, user.tracked), "#ffffff", "end")}${large(world.x + 18, world.y + 64, `#${number(year.rank)}`, 150, 36, "#ffffff")}${small(world.x + world.w - 18, world.y + 62, `of ${number(user.tracked)}`, "#ffffff", "end")}<rect x="${from - 4}" y="${world.y + 80}" width="${to - from + 8}" height="6" rx="3" fill="#ffffff" fill-opacity="0.3"/>${year.count > 0 && html`<circle class="ping" cx="${(from + standing * (to - from)).toFixed(1)}" cy="${world.y + 83}" r="7" fill="none" stroke="#ffffff" stroke-width="2"/><circle cx="${(from + standing * (to - from)).toFixed(1)}" cy="${world.y + 83}" r="7" fill="#ffffff"/>`}`;

	const near = at(4, 0);
	const country = html`${tile(near)}${
		place && user.country_rank
			? html`${small(near.x + 16, near.y + 26, clip(place, 15))}${large(near.x + 16, near.y + 62, `#${number(user.country_rank)}`, near.w - 32, 32)}${small(near.x + 16, near.y + 84, `of ${number(user.country_tracked)}`)}`
			: html`${small(near.x + 16, near.y + 26, "Active days")}${large(near.x + 16, near.y + 62, number(counts.filter(Boolean).length), near.w - 32, 32)}${small(near.x + 16, near.y + 84, "in the past year")}`
	}`;

	// A ring that is full when the current streak is the best one of the year.
	const tall = at(5, 0, 1, 2);
	const hub = { x: tall.x + tall.w / 2, y: tall.y + 98, r: 41 };
	const around = 2 * Math.PI * hub.r;
	const share = streak / Math.max(1, longest);
	// The round ends add to the line, so it is shorter by them.
	const arc = share >= 1 ? around : Math.max(0.1, share * around - 9);
	const flame = html`${tile(tall)}${small(tall.x + 16, tall.y + 26, "Streak")}<g${share > 0 && raw(' class="flame"')}>${sign(ICONS.flame!, tall.x + tall.w - 34, tall.y + 11, 0.8, c.hot)}</g><circle cx="${hub.x}" cy="${hub.y}" r="${hub.r}" fill="none" stroke="${c.soft}" stroke-width="9"/>${share > 0 && html`<circle cx="${hub.x}" cy="${hub.y}" r="${hub.r}" fill="none" stroke="${c.hot}" stroke-width="9" stroke-linecap="round" stroke-dasharray="${arc.toFixed(1)} ${(around * 2).toFixed(1)}" transform="rotate(${(share >= 1 ? -90 : -90 + (4.5 / around) * 360).toFixed(1)} ${hub.x} ${hub.y})"/><circle class="run" style="--far:-${(arc * 0.86).toFixed(1)}px" cx="${hub.x}" cy="${hub.y}" r="${hub.r}" fill="none" stroke="#ffffff" stroke-opacity="0.8" stroke-width="3" stroke-linecap="round" stroke-dasharray="${(arc * 0.14).toFixed(1)} ${(around * 2).toFixed(1)}" transform="rotate(${(share >= 1 ? -90 : -90 + (4.5 / around) * 360).toFixed(1)} ${hub.x} ${hub.y})"/>`}<g text-anchor="middle">${large(hub.x, hub.y + 9, number(streak), 62, 27)}</g>${small(hub.x, tall.y + 174, streak === 1 ? "day now" : "days now", c.text, "middle")}${small(hub.x, tall.y + 194, `${number(longest)} at best`, c.muted, "middle")}`;

	const wide = at(2, 1, 3);
	const step = (wide.w - 32 + 1.4) / 52;
	const { cells } = weeksOf(user.days, 52);
	const calendar = html`${tile(wide)}${small(wide.x + 16, wide.y + 24, "Past year")}<text x="${wide.x + wide.w - 16}" y="${wide.y + 25}" font-size="15" font-weight="700" text-anchor="end" fill="${c.text}">${number(year.count)}<tspan font-size="12.5" font-weight="500" fill="${c.muted}" dx="5">${year.count === 1 ? "contribution" : "contributions"}</tspan></text>${Array.from({ length: 52 }, (_, one) => html`<g class="week" style="animation-delay:${(0.8 + one * 0.05).toFixed(2)}s">${cells.filter(({ column }) => column === one).map(({ column, row, level }) => html`<rect x="${(wide.x + 16 + column * step).toFixed(1)}" y="${(wide.y + 37 + row * step).toFixed(1)}" width="${(step - 1.4).toFixed(1)}" height="${(step - 1.4).toFixed(1)}" rx="1.6" fill="${t.levels[level]}"/>`)}</g>`)}`;

	const awards = at(0, 2, 2);
	const best = bestOf(badges, badges.length);
	const apart = Math.min(34, (awards.w - 36 - 24) / Math.max(1, best.length - 1));
	const medals = html`${tile(awards)}${small(awards.x + 18, awards.y + 26, "Achievements")}<text x="${awards.x + awards.w - 18}" y="${awards.y + 27}" font-size="15" font-weight="700" text-anchor="end" fill="${c.text}">${number(badges.length)}</text>${best.map((badge, i) => {
		const [x, y] = [awards.x + 30 + i * apart, awards.y + 65];
		const [metal, deep] = METALS[badge.metal] ?? METALS.bronze!;
		return html`<g class="medal" style="animation-delay:${(3.6 + i * 0.12).toFixed(2)}s"><circle cx="${x.toFixed(1)}" cy="${y}" r="14" fill="${metal}" stroke="${c.tile}" stroke-width="2.5"/>${sign(ICONS[badge.icon] ?? ICONS.star!, x - 7.2, y - 7.2, 0.6, deep)}</g>`;
	})}${!best.length && small(awards.x + 18, awards.y + 69, "The first one is still to come")}`;

	const all = at(2, 2);
	const sum = html`${tile(all)}${small(all.x + 16, all.y + 26, "In total")}${large(all.x + 16, all.y + 62, number(total.count), all.w - 32, 32)}${small(all.x + 16, all.y + 84, "contributions")}`;

	// From Monday to Sunday, in UTC as everywhere else.
	const week = at(3, 2, 2);
	const days = Array.from({ length: 7 }, () => 0);
	counts.forEach((count, i) => (days[(new Date(Date.parse(start) + i * 86_400_000).getUTCDay() + 6) % 7]! += count));
	const most = Math.max(...days);
	const busiest = most > 0 ? days.indexOf(most) : -1;
	const weekdays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
	const rhythm = html`${tile(week)}${small(week.x + 16, week.y + 26, "Busiest day")}<text x="${week.x + 16}" y="${week.y + 58}" font-size="20" font-weight="700" letter-spacing="-0.3" fill="${c.text}">${weekdays[busiest] ?? "None yet"}</text>${busiest >= 0 && small(week.x + 16, week.y + 84, `${Math.round((most / days.reduce((a, b) => a + b, 0)) * 100)}% of the year`)}${days.map((count, i) => {
		const x = week.x + week.w - 16 - (7 - i) * 17 + 5;
		const high = Math.max(3, (count / Math.max(1, most)) * 52);
		return html`<rect${count > 0 && raw(` class="day" style="animation-delay:${(4.8 + i * 0.1).toFixed(1)}s"`)} x="${x}" y="${(week.y + 70 - high).toFixed(1)}" width="12" height="${high.toFixed(1)}" rx="${Math.min(4, high / 2)}" fill="${i === busiest ? c.good : c.soft}"/><text x="${x + 6}" y="${week.y + 86}" font-size="11" font-weight="500" text-anchor="middle" fill="${i === busiest ? c.text : c.muted}">${weekdays[i]![0]}</text>`;
	})}`;

	const site = at(5, 2);
	const brand = html`${tile(site)}${sign(ICONS.code!, site.x + site.w / 2 - 14.4, site.y + 22, 1.2, t.accent)}<text x="${site.x + site.w / 2}" y="${site.y + 75}" font-size="13" font-weight="600" text-anchor="middle" fill="${c.text}">TopContributor</text>`;

	// One tile after another: the rank sends out a ring, a light runs over the calendar and around the streak, then the achievements and the days move.
	const motion = `.ping, .run { opacity: 0; } .ping, .flame, .medal, .day { transform-box: fill-box; transform-origin: center; } .flame, .day { transform-origin: center bottom; }
.ping { animation: ping 7s ease-out infinite; } .week { animation: week 7s ease-in-out infinite; } .run { animation: run 7s ease-in-out infinite; animation-delay: 2.4s; } .flame { animation: flame 1.8s ease-in-out infinite; } .medal { animation: medal 7s ease-in-out infinite; } .day { animation: day 7s ease-in-out infinite; }
@keyframes ping { 0% { opacity: 1; transform: scale(1); } 18%, 100% { opacity: 0; transform: scale(3); } }
@keyframes week { 4% { opacity: 0.35; } 9% { opacity: 1; } }
@keyframes run { 0% { opacity: 0; stroke-dashoffset: 0; } 2% { opacity: 1; } 20% { opacity: 1; } 23%, 100% { opacity: 0; stroke-dashoffset: var(--far); } }
@keyframes flame { 30% { transform: scale(0.94, 1.1); } 60% { transform: scale(1.05, 0.94); } }
@keyframes medal { 4% { transform: scale(1.14); } 9% { transform: scale(1); } }
@keyframes day { 4% { transform: scaleY(0.7); } 9% { transform: scaleY(1); } }
@media (prefers-reduced-motion: reduce) { * { animation: none !important; } }`;

	const label = `${name} on TopContributor: rank ${number(year.rank)} of ${number(user.tracked)}${place && user.country_rank ? `, #${number(user.country_rank)} in ${place}` : ""}, ${plural(year.count, "contribution")} in the past year, ${number(streak)}-day streak, ${plural(badges.length, "achievement")}`;
	return String(await html`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${label}"><title>${label}</title><style>${raw(`text { font-family: ${FONT}; } ${motion}`)}</style><defs><linearGradient id="sky" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#0a66c2"/><stop offset="1" stop-color="#5b3fd6"/></linearGradient><clipPath id="face"><circle cx="${face.x}" cy="${face.y}" r="${face.r}"/></clipPath></defs><rect width="${width}" height="${height}" rx="30" fill="${c.bg}"/>${person}${worldwide}${country}${flame}${calendar}${medals}${sum}${rhythm}${brand}</svg>`);
}

/** The big card as a page of a magazine: a masthead, a portrait, a headline, a story in two columns, and one very large number. */
async function magazineCard(user: UserDetail, theme: Theme): Promise<string> {
	const c = theme === "dark" ? { paper: "#151413", ink: "#f4efe6", muted: "#aea69a", rule: "#3d3935", red: "#ff6b52" } : { paper: "#f7f3ea", ink: "#191714", muted: "#6a6257", rule: "#cfc6b6", red: "#c42f1b" };
	const { width, height } = MAGAZINE.size;
	const { name, place, badges, crown, streak } = userView(user);
	const of = (period: string) => user.periods.find((one) => one.period === period) ?? { count: 0, rank: 0 };
	const [year, total] = [of("1y"), of("total")];
	const { start, counts } = user.days;
	const photo = await photoOf(user.avatar_url);
	const [left, right] = [32, width - 32];
	const line = (x: number, y: number, w: number, color = c.rule, h = 1) => html`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${color}"/>`;
	const serif = (x: number, y: number, size: number, text: unknown, color = c.ink, extra = "") => html`<text class="serif" x="${x}" y="${y}" font-size="${size}" fill="${color}" ${raw(extra)}>${text}</text>`;

	const today = new Date(Date.parse(start) + (counts.length - 1) * 86_400_000);
	const issue = counts.length ? today.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }) : "";
	const masthead = html`${serif(left, 38, 23, "TopContributor", c.ink, `font-weight="700" letter-spacing="-0.3"`)}${serif(right, 37, 13.5, issue, c.muted, `font-style="italic" text-anchor="end"`)}${line(left, 50, right - left, c.ink, 3)}<rect class="rule" x="${left}" y="50" width="${right - left}" height="3" fill="${c.red}"/>${line(left, 55, right - left, c.ink)}`;

	const frame = { x: left, y: 72, w: 180, h: 224 };
	const portrait = html`<rect x="${frame.x}" y="${frame.y}" width="${frame.w}" height="${frame.h}" fill="${c.red}"/>${
		photo
			? html`<image href="${photo}" x="${frame.x}" y="${frame.y}" width="${frame.w}" height="${frame.h}" preserveAspectRatio="xMidYMid slice"/>`
			: serif(frame.x + frame.w / 2, frame.y + 162, 150, [...name][0]?.toUpperCase() ?? "?", "#fff8ec", `text-anchor="middle"`)
	}${crown && crownOn(frame.x + frame.w - 38, frame.y + 52, 50, crown)}${serif(left, 316, 13, `@${clip(user.login, 26)}`, c.ink, `font-style="italic"`)}${serif(left, 333, 13, plural(user.followers, "follower"), c.muted, `font-style="italic"`)}`;

	const main = { x: 238, w: 332 };
	const loud = clip(name, 22);
	const about = linesOf(user.bio?.trim() || `On GitHub since ${new Date(user.joined_at).getUTCFullYear()}`, 48, 2);
	const months = monthsOf(user.days).slice(-12);
	const most = Math.max(0, ...months.map(({ count }) => count));
	const top = most > 0 ? months.findLastIndex(({ count }) => count === most) : -1;
	const longest = longestStreak(counts);
	const story = [
		year.count > 0 ? `A year of ${plural(year.count, "contribution")}, and ${number(total.count)} in all.` : total.count > 0 ? `A quiet year, after ${plural(total.count, "contribution")} in all.` : "A first page, still to be written.",
		top >= 0 && `The busiest month was ${months[top]!.name.split(" ")[0]}, with ${number(most)}.`,
		longest > 0 && (streak >= longest ? `The current streak, ${plural(streak, "day")}, is the longest of the year.` : `The longest streak was ${plural(longest, "day")}${streak > 0 ? `, and the current one is at ${number(streak)}` : ""}.`),
	].filter(Boolean).join(" ");
	const body = 158 + about.length * 19;
	// The first letter is as high as two lines, which are shorter to make room for it.
	const first = linesOf(story.slice(1), 23, 99).slice(0, 2);
	const rest = story.slice(1).replace(/\s+/g, " ").trim().split(" ").slice(first.join(" ").split(" ").length).join(" ");
	const words = [...first, ...(rest ? linesOf(rest, 28, 8) : [])];
	const each = Math.max(3, Math.ceil(words.length / 2));
	const article = html`${serif(main.x - 1, body + 15, 41, story[0], c.red, `font-weight="700"`)}${words.map((text, i) => serif(main.x + (i < each ? (i < 2 ? 30 : 0) : 174), body + (i % each) * 16.5, 12.5, text))}`;
	const headline = html`<text x="${main.x}" y="82" font-size="11.5" font-weight="700" letter-spacing="1.6" fill="${c.red}">${place ? clip(place, 26).toUpperCase() : "PROFILE"}</text>${serif(main.x - 2, 124, Math.min(46, Math.floor(main.w / [...loud].length / 0.54)), loud, c.ink, `font-weight="700" letter-spacing="-0.8"`)}${about.map((text, i) => serif(main.x, 150 + i * 19, 15, text, c.muted, `font-style="italic"`))}`;

	// As high as the story leaves room for.
	const tall = Math.min(60, 317 - body - (each - 1) * 16.5 - 14);
	const step = main.w / Math.max(1, months.length);
	const figure = html`${months.map(({ label, count }, i) => {
		const high = count > 0 ? Math.max(2, (count / most) * tall) : 0;
		return html`<rect${count > 0 && raw(` class="bar" style="animation-delay:${(1.6 + i * 0.12).toFixed(2)}s"`)} x="${(main.x + i * step).toFixed(1)}" y="${(317 - high).toFixed(1)}" width="${(step - 3).toFixed(1)}" height="${high.toFixed(1)}" fill="${i === top ? c.red : c.ink}"/>${serif(Number((main.x + i * step + (step - 3) / 2).toFixed(1)), 333, 12, label[0], c.muted, `text-anchor="middle"`)}`;
	})}${line(main.x, 317, main.w - 3, c.ink)}`;

	const side = { x: 610, w: right - 610 };
	const rank = number(year.rank);
	const big = Math.min(124, Math.floor((side.w - 40) / rank.length / 0.54));
	const best = bestOf(badges, badges.length);
	const apart = Math.min(27, (side.w - 20) / Math.max(1, best.length - 1));
	const near = `No. ${number(user.country_rank ?? 0)}`;
	const among = `of ${number(user.country_tracked)} in ${place}`;
	const [value, note] = place && user.country_rank ? [near, near.length * 12.5 + among.length * 6.5 + 8 < side.w ? among : `in ${clip(place, 16)}`] : [number(counts.filter(Boolean).length), "active days in the year"];
	const numbers = html`${line(590, 72, 1)}<rect x="590" y="72" width="1" height="262" fill="${c.rule}"/>${serif(side.x, 92, 19, "No.", c.red, `font-style="italic"`)}${serif(side.x + 34, 162, big, rank, c.ink, `font-weight="700" letter-spacing="-3"`)}${serif(side.x, 190, 15, html`of ${number(user.tracked)} worldwide${year.count > 0 && html`<tspan fill="${c.muted}">, ${shareOf(year.rank, user.tracked).toLowerCase()}</tspan>`}`)}${line(side.x, 206, side.w)}${serif(side.x, 237, 26, html`${value}<tspan font-size="14" font-weight="400" dx="8" fill="${c.muted}">${note}</tspan>`, c.ink, `font-weight="700"`)}${line(side.x, 254, side.w)}${serif(side.x, 280, 15, best.length ? plural(best.length, "achievement") : "No achievements yet", best.length ? c.ink : c.muted)}${best.map((badge, i) => html`<g class="medal" style="animation-delay:${(3.6 + i * 0.14).toFixed(2)}s">${sign(ICONS[badge.icon] ?? ICONS.star!, side.x + i * apart, 300, 0.83, (METALS[badge.metal] ?? METALS.bronze!)[theme === "dark" ? 0 : 1])}</g>`)}`;

	// Calm, as on paper: red ink runs through the rule under the title and drains again, then the months and the achievements move a little.
	const motion = `.rule { opacity: 0; transform-origin: ${left}px 0; } .bar, .medal { transform-box: fill-box; transform-origin: center bottom; }
.rule { animation: rule 9s ease-in-out infinite; } .bar { animation: bar 9s ease-in-out infinite; } .medal { animation: medal 9s ease-in-out infinite; }
@keyframes rule { 0% { transform: scaleX(0); opacity: 1; } 20% { transform: scaleX(1); opacity: 1; } 55% { transform: scaleX(1); opacity: 1; } 70% { transform: scaleX(1); opacity: 0; } 100% { transform: scaleX(1); opacity: 0; } }
@keyframes bar { 4% { transform: scaleY(0.75); } 10% { transform: scaleY(1); } }
@keyframes medal { 3% { transform: translateY(-4px); } 8% { transform: translateY(0); } }
@media (prefers-reduced-motion: reduce) { * { animation: none !important; } }`;

	const label = `${name} on TopContributor: rank ${number(year.rank)} of ${number(user.tracked)}${place && user.country_rank ? `, #${number(user.country_rank)} in ${place}` : ""}, ${plural(year.count, "contribution")} in the past year, ${number(streak)}-day streak, ${plural(badges.length, "achievement")}`;
	return String(await html`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${label}"><title>${label}</title><style>${raw(`text { font-family: ${FONT}; } .serif { font-family: ${SERIF}; } ${motion}`)}</style><rect width="${width}" height="${height}" fill="${c.paper}"/><rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" fill="none" stroke="${c.rule}"/>${masthead}${portrait}${headline}${article}${figure}${numbers}</svg>`);
}

/** The big card as the 1970s pictured the space age: striped bands, a sun with slats, a porthole and atomic stars. */
async function retroCard(user: UserDetail, theme: Theme): Promise<string> {
	const [red, orange, mustard, teal] = ["#d8432e", "#ef7f2d", "#f6b83c", "#2b9c93"];
	const c = theme === "dark" ? { sky: "#17213f", ink: "#fdf0d5", muted: "#c9bfa6", pill: "#fdf0d5", on: "#17213f", soft: "#5d5a63" } : { sky: "#f8e9cb", ink: "#2a2145", muted: "#665a68", pill: "#2a2145", on: "#fdf0d5", soft: "#cfc4d8" };
	const { width, height } = RETRO.size;
	const { name, place, badges, crown, streak } = userView(user);
	const of = (period: string) => user.periods.find((one) => one.period === period) ?? { count: 0, rank: 0 };
	const [year, total] = [of("1y"), of("total")];
	const photo = await photoOf(user.avatar_url);
	const left = 36;

	const star = (x: number, y: number, r: number, color: string) => html`<path class="star" style="animation-delay:-${((x + y) % 40) / 10}s" d="M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}Z" fill="${color}"/>`;
	const stars = html`${star(560, 38, 15, red)}${star(520, 66, 7, c.ink)}${star(812, 44, 11, teal)}${star(832, 176, 8, c.ink)}${star(30, 30, 8, teal)}${star(196, 30, 6, orange)}${star(836, 318, 9, red)}`;

	// The bands cross the card and turn down at its right.
	const bands = [red, orange, mustard, teal].map((color, i) => {
		const [y, r] = [216 + i * 9, 60 - i * 9];
		const band = `M0 ${y}H752A${r} ${r} 0 0 1 ${752 + r} 276V${height}`;
		return html`<path d="${band}" fill="none" stroke="${color}" stroke-width="9.4"/><path class="run" style="animation-delay:${(i * 0.35).toFixed(2)}s" d="${band}" pathLength="100" fill="none" stroke="#fdf0d5" stroke-opacity="0.75" stroke-width="3" stroke-linecap="round" stroke-dasharray="8 200" stroke-dashoffset="8"/>`;
	});

	const face = { x: 104, y: 112, r: 54 };
	const rivets = Array.from({ length: 8 }, (_, i) => {
		const angle = ((i + 0.5) / 8) * 2 * Math.PI;
		return html`<circle cx="${(face.x + 64 * Math.cos(angle)).toFixed(1)}" cy="${(face.y + 64 * Math.sin(angle)).toFixed(1)}" r="2.6" fill="#8a5a12"/>`;
	});
	const porthole = html`<circle cx="${face.x}" cy="${face.y}" r="72" fill="${mustard}"/><circle cx="${face.x}" cy="${face.y}" r="57" fill="#2a2145"/>${rivets}${
		photo
			? html`<image href="${photo}" x="${face.x - face.r}" y="${face.y - face.r}" width="${face.r * 2}" height="${face.r * 2}" clip-path="url(#face)" preserveAspectRatio="xMidYMid slice"/>`
			: html`<circle cx="${face.x}" cy="${face.y}" r="${face.r}" fill="${teal}"/><text x="${face.x}" y="${face.y + 20}" text-anchor="middle" font-size="56" font-weight="800" fill="#fdf0d5">${[...name][0]?.toUpperCase() ?? "?"}</text>`
	}${crown && crownOn(face.x + 7, face.y - 7, 58, crown)}`;

	const main = { x: 202, w: 340 };
	const loud = clip(name, 20).toUpperCase();
	const about = linesOf(user.bio?.trim() || `On GitHub since ${new Date(user.joined_at).getUTCFullYear()}`, 48, 2);
	const person = html`<text class="wide" x="${main.x}" y="82" font-size="${Math.min(38, Math.floor(main.w / [...loud].length / 0.76))}" font-weight="800" font-style="italic" letter-spacing="1" fill="${c.ink}">${loud}</text><text x="${main.x}" y="106" font-size="13.5" font-weight="600" fill="${c.muted}">${clip(place ? `@${user.login} · ${place}` : `@${user.login}`, 42)}</text>${about.map((line, i) => html`<text x="${main.x}" y="${134 + i * 18}" font-size="13" fill="${c.ink}">${line}</text>`)}<text x="${main.x}" y="190" font-size="12.5" font-weight="600" fill="${c.muted}">${plural(user.followers, "follower")}</text>${sign(ICONS.code!, 400, 177, 0.75, theme === "dark" ? mustard : red)}<text x="424" y="190" font-size="13" font-weight="700" fill="${c.ink}">TopContributor</text>`;

	const sun = { x: 690, y: 116, r: 86 };
	const rank = `#${number(year.rank)}`;
	// Once around the ellipse, from where the planet is at rest and back. Its far and near side both go behind the sun, as the line does.
	const [turns, from] = [24, Math.atan2(5 / 30, 126 / 128)];
	const orbit = Array.from({ length: turns + 1 }, (_, i) => {
		const angle = from + (i / turns) * 2 * Math.PI;
		return `${((i / turns) * 100).toFixed(2)}% { transform: translate(${(128 * (Math.cos(angle) - Math.cos(from))).toFixed(1)}px, ${(30 * (Math.sin(angle) - Math.sin(from))).toFixed(1)}px); }`;
	}).join(" ");
	const world = html`<g transform="rotate(-14 ${sun.x} ${sun.y})"><ellipse cx="${sun.x}" cy="${sun.y}" rx="128" ry="30" fill="none" stroke="${c.ink}" stroke-width="2"/><circle class="planet" cx="${sun.x + 126}" cy="${sun.y + 5}" r="10" fill="${teal}"/></g><circle cx="${sun.x}" cy="${sun.y}" r="${sun.r}" fill="url(#sun)"/><g clip-path="url(#disc)">${[[160, 3], [171, 5], [184, 7]].map(([y, h]) => html`<rect x="600" y="${y}" width="180" height="${h}" fill="${c.sky}"/>`)}</g><g text-anchor="middle" fill="#2a2145"><text x="${sun.x}" y="72" font-size="11.5" font-weight="700" letter-spacing="1.5">WORLDWIDE</text><text class="wide" x="${sun.x}" y="124" font-size="${Math.min(56, Math.floor(150 / rank.length / 0.6))}" font-weight="800" font-style="italic" letter-spacing="-1">${rank}</text><text x="${sun.x}" y="147" font-size="12.5" font-weight="600">of ${number(user.tracked)}${year.count > 0 && ` · ${shareOf(year.rank, user.tracked)}`}</text></g>`;

	const near = `#${number(user.country_rank ?? 0)}`;
	const among = `${near} of ${number(user.country_tracked)}`;
	const facts: [string, string, string][] = [
		["Past year", number(year.count), orange],
		place && user.country_rank ? [clip(place, 15), among.length > 12 ? near : among, mustard] : ["In total", number(total.count), mustard],
		["Current streak", plural(streak, "day"), teal],
	];
	const pills = facts.map(([label, value, color], i) => {
		const x = left + i * 158;
		return html`<rect x="${x}" y="264" width="148" height="48" rx="24" fill="${c.pill}"/><circle cx="${x + 24}" cy="288" r="13" fill="${color}"/><circle cx="${x + 24}" cy="288" r="5" fill="${c.pill}"/><text x="${x + 45}" y="282" font-size="11.5" font-weight="600" fill="${c.on}">${label}</text><text x="${x + 45}" y="301" font-size="${Math.min(18, Math.floor(92 / value.length / 0.56))}" font-weight="800" fill="${c.on}">${value}</text>`;
	});
	const best = bestOf(badges, badges.length);
	const medals = html`${best.map((badge, i) => {
		const x = left + 12 + i * 28;
		const [metal, deep] = METALS[badge.metal] ?? METALS.bronze!;
		return html`<g class="medal" style="animation-delay:${(3 + i * 0.14).toFixed(2)}s"><circle cx="${x}" cy="333" r="12" fill="${metal}"/>${sign(ICONS[badge.icon] ?? ICONS.star!, x - 6.6, 326.4, 0.55, deep)}</g>`;
	})}<text x="${left + (best.length && best.length * 28 + 6)}" y="337.5" font-size="12.5" font-weight="600" fill="${c.muted}">${best.length ? plural(best.length, "achievement") : "No achievements yet"}</text>`;

	// A tower for each month, with a ring around the highest.
	const months = monthsOf(user.days).slice(-12);
	const most = Math.max(0, ...months.map(({ count }) => count));
	const top = most > 0 ? months.findLastIndex(({ count }) => count === most) : -1;
	const towers = months.map(({ label, count }, i) => {
		const x = 534 + i * 19;
		const y = 326 - (count / Math.max(1, most)) * 46;
		return html`${count > 0 ? html`<path d="M${x - 3} 328L${x - 0.8} ${y.toFixed(1)}H${x + 0.8}L${x + 3} 328Z" fill="${c.ink}"/><circle class="lamp" style="animation-delay:${(i * 0.3).toFixed(1)}s" cx="${x}" cy="${y.toFixed(1)}" r="5.5" fill="${i === top ? red : [orange, mustard, teal][i % 3]}"/>` : html`<circle cx="${x}" cy="325" r="2.5" fill="${c.soft}"/>`}${i === top && html`<ellipse cx="${x}" cy="${y.toFixed(1)}" rx="10.5" ry="3" fill="none" stroke="${c.ink}" stroke-width="1.6" transform="rotate(-14 ${x} ${y.toFixed(1)})"/>`}<text x="${x}" y="343" font-size="11" font-weight="600" text-anchor="middle" fill="${c.muted}">${label[0]}</text>`;
	});
	const city = html`<rect x="526" y="328" width="225" height="2" fill="${c.ink}"/>${towers}`;

	// The planet circles the sun, lights run along the bands, the stars twinkle and the lamps on the towers blink.
	const motion = `.run { opacity: 0; } .star, .lamp, .medal { transform-box: fill-box; transform-origin: center; }
.planet { animation: orbit 12s linear infinite; } .run { animation: run 6s linear infinite; } .star { animation: star 4s ease-in-out infinite; } .lamp { animation: lamp 6s ease-in-out infinite; } .medal { animation: medal 6s ease-in-out infinite; }
@keyframes orbit { ${orbit} }
@keyframes run { 0% { opacity: 1; stroke-dashoffset: 8; } 45% { opacity: 1; stroke-dashoffset: -100; } 46%, 100% { opacity: 0; stroke-dashoffset: -100; } }
@keyframes star { 50% { opacity: 0.35; transform: scale(0.65) rotate(45deg); } }
@keyframes lamp { 4% { transform: scale(1.35); } 10% { transform: scale(1); } }
@keyframes medal { 4% { transform: scale(1.16); } 9% { transform: scale(1); } }
@media (prefers-reduced-motion: reduce) { * { animation: none !important; } }`;

	const label = `${name} on TopContributor: rank ${number(year.rank)} of ${number(user.tracked)}${place && user.country_rank ? `, #${number(user.country_rank)} in ${place}` : ""}, ${plural(year.count, "contribution")} in the past year, ${number(streak)}-day streak, ${plural(badges.length, "achievement")}`;
	return String(await html`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${label}"><title>${label}</title><style>${raw(`text { font-family: ${FONT}; } .wide { font-family: Futura, "Century Gothic", "Avenir Next", ${FONT}; } ${motion}`)}</style><defs><linearGradient id="sun" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${mustard}"/><stop offset="0.55" stop-color="${orange}"/><stop offset="1" stop-color="${red}"/></linearGradient><clipPath id="disc"><circle cx="${sun.x}" cy="${sun.y}" r="${sun.r + 1}"/></clipPath><clipPath id="face"><circle cx="${face.x}" cy="${face.y}" r="${face.r}"/></clipPath><clipPath id="card"><rect width="${width}" height="${height}" rx="28"/></clipPath></defs><g clip-path="url(#card)"><rect width="${width}" height="${height}" fill="${c.sky}"/>${stars}${bands}${world}${porthole}${person}${pills}${medals}${city}</g></svg>`);
}

/** The big card as a pile of stickers: clashing colors, a name in cut-out letters, a tape across, and hardly a straight line. */
async function chaosCard(user: UserDetail, theme: Theme): Promise<string> {
	const [ink, white, pink, lime, cyan, orange, violet, yellow] = ["#140a24", "#ffffff", "#ff3d9a", "#c8ff1a", "#27e0ff", "#ff8a1f", "#7a35ff", "#ffe81f"];
	const c = theme === "dark" ? { bg: "#1a0b33", blobs: ["#a3126b", "#3d1bb8", "#066a80", "#6d2bd9"], blob: 0.85, doodle: lime } : { bg: "#ffd1ea", blobs: ["#ff8ac6", "#ffe45c", "#7be9ff", "#b79bff"], blob: 0.95, doodle: violet };
	const { width, height } = CHAOS.size;
	const { name, place, badges, crown, streak } = userView(user);
	const of = (period: string) => user.periods.find((one) => one.period === period) ?? { count: 0, rank: 0 };
	const [year, total] = [of("1y"), of("total")];
	const { counts } = user.days;
	const photo = await photoOf(user.avatar_url);

	const tilt = (angle: number, x: number, y: number, inside: unknown) => html`<g transform="rotate(${angle} ${x} ${y})">${inside}</g>`;
	/** A star with `points` tips, as a badge on a price tag has. */
	const burst = (x: number, y: number, points: number, far: number, near: number) =>
		Array.from({ length: points * 2 }, (_, i) => {
			const [angle, r] = [(i / points) * Math.PI, i % 2 ? near : far];
			return `${(x + r * Math.sin(angle)).toFixed(1)},${(y - r * Math.cos(angle)).toFixed(1)}`;
		}).join(" ");
	const sparkle = (x: number, y: number, r: number, color: string, moves = true) => html`<path${moves && raw(` class="sparkle" style="animation-delay:-${((x * 7 + y) % 30) / 10}s"`)} d="M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}Z" fill="${color}"/>`;
	/** The size at which `text` fits in `room`. */
	const fit = (text: string, room: number, most: number) => Math.min(most, Math.floor(room / text.length / 0.62));

	const back = html`<rect width="${width}" height="${height}" fill="${c.bg}"/>${[[60, 330], [420, 0], [850, 330], [800, 10]].map(([x, y], i) => html`<circle cx="${x}" cy="${y}" r="270" fill="url(#blob${i})"/>`)}<rect width="${width}" height="${height}" fill="url(#dots)"/><path d="M572 28q9-16 18 0t18 0 18 0" fill="none" stroke="${orange}" stroke-width="5" stroke-linecap="round"/>`;

	// The words are at fixed places, as their width depends on the reader's font.
	// One more than fits, as the tape runs on by one.
	const tape = tilt(-2.5, 430, 222, html`<rect x="-20" y="209" width="900" height="25" fill="${ink}"/><g class="tape">${Array.from({ length: 7 }, (_, i) => html`<text x="${i * 154 + 4}" y="226.5" font-size="13" font-weight="800" letter-spacing="0.6" fill="${lime}">TopContributor</text>${sparkle(i * 154 + 132, 221.5, 8, pink, false)}`)}</g>`);

	const face = { x: 108, y: 108, r: 62 };
	const portrait = html`<polygon class="spin" style="transform-origin:${face.x}px ${face.y}px;animation-duration:30s" points="${burst(face.x, face.y, 14, 104, 84)}" fill="${yellow}" stroke="${ink}" stroke-width="3" stroke-linejoin="round"/>${tilt(-6, face.x, face.y, html`<rect x="${face.x - 70}" y="${face.y - 70}" width="140" height="140" rx="22" fill="${white}" stroke="${ink}" stroke-width="3"/>${
		photo
			? html`<image href="${photo}" x="${face.x - face.r}" y="${face.y - face.r}" width="${face.r * 2}" height="${face.r * 2}" clip-path="url(#face)" preserveAspectRatio="xMidYMid slice"/>`
			: html`<rect x="${face.x - face.r}" y="${face.y - face.r}" width="${face.r * 2}" height="${face.r * 2}" rx="16" fill="${pink}"/><text x="${face.x}" y="${face.y + 27}" text-anchor="middle" font-size="76" font-weight="800" fill="${white}">${[...name][0]?.toUpperCase() ?? "?"}</text>`
	}`)}${crown && crownOn(face.x + 8, face.y - 6, 76, crown)}`;

	// Each letter is cut from another page. Scripts that join or stack their letters stay in one piece.
	const main = { x: 222, w: 330 };
	const loud = clip(name, 20);
	const letters = [...loud];
	const papers = [[pink, white], [white, ink], [lime, ink], [ink, yellow], [cyan, ink], [violet, white], [yellow, ink], [orange, ink]] as const;
	const cut = Math.min(44, main.w / letters.length);
	const title = /^[\p{Script=Latin}\p{N}\p{P}\p{S} ]+$/u.test(loud)
		? letters.map((letter, i) => {
				if (letter === " ") return "";
				const [paper, print] = papers[i % papers.length]!;
				const [x, y] = [main.x + i * cut, 46 + [0, 5, -4, 3, -2][i % 5]!];
				const high = Math.min(50, cut * 1.7);
				return tilt([-6, 4, -2, 7, -4, 3][i % 6]!, x + cut / 2, y, html`<rect x="${(x + 0.5).toFixed(1)}" y="${(y - high / 2).toFixed(1)}" width="${(cut - 1).toFixed(1)}" height="${high.toFixed(1)}" fill="${paper}" stroke="${ink}" stroke-width="2"/><text class="cut${i % 4}" x="${(x + cut / 2).toFixed(1)}" y="${(y + cut * 0.31).toFixed(1)}" text-anchor="middle" font-size="${(cut * 0.88).toFixed(1)}" font-weight="800" fill="${print}">${letter.toUpperCase()}</text>`);
			})
		: tilt(-2, main.x + main.w / 2, 46, html`<rect x="${main.x}" y="20" width="${main.w}" height="52" fill="${lime}" stroke="${ink}" stroke-width="3"/><text x="${main.x + main.w / 2}" y="56" text-anchor="middle" font-size="${fit(loud, main.w - 24, 30)}" font-weight="800" fill="${ink}">${loud}</text>`);
	const about = linesOf(user.bio?.trim() || `On GitHub since ${new Date(user.joined_at).getUTCFullYear()}`, 44, 2);
	const person = html`${title}<rect x="${main.x}" y="84" width="${main.w}" height="26" rx="13" fill="${ink}"/><text x="${main.x + 14}" y="101.5" font-size="13" font-weight="700" fill="${white}">${clip(place ? `@${user.login} · ${place}` : `@${user.login}`, 42)}</text>${tilt(1, 390, 150, html`<path d="M246 122H538a16 16 0 0 1 16 16V162a16 16 0 0 1-16 16H252L228 192L234 172A16 16 0 0 1 230 162V138a16 16 0 0 1 16-16Z" fill="${violet}" stroke="${ink}" stroke-width="3" stroke-linejoin="round"/><g clip-path="url(#bubble)">${about.map((line, i) => html`<text x="248" y="${(about.length > 1 ? 145 : 154.5) + i * 18}" font-size="13" font-weight="600" fill="${white}">${line}</text>`)}</g>`)}`;

	const rank = `#${number(year.rank)}`;
	const sun = { x: 704, y: 106 };
	const world = html`<polygon class="spin" style="transform-origin:${sun.x + 6}px ${sun.y + 6}px" points="${burst(sun.x + 6, sun.y + 6, 16, 126, 98)}" fill="${ink}"/><polygon class="spin" style="transform-origin:${sun.x}px ${sun.y}px" points="${burst(sun.x, sun.y, 16, 126, 98)}" fill="${pink}" stroke="${ink}" stroke-width="3" stroke-linejoin="round"/><circle cx="${sun.x}" cy="${sun.y}" r="88" fill="${lime}" stroke="${ink}" stroke-width="3"/>${tilt(-5, sun.x, sun.y, html`<g text-anchor="middle" fill="${ink}"><text x="${sun.x}" y="68" font-size="14" font-weight="800">Worldwide</text><text class="cut0" x="${sun.x}" y="127" font-size="${fit(rank, 156, 60)}" font-weight="800">${rank}</text><text x="${sun.x}" y="151" font-size="13" font-weight="700">of ${number(user.tracked)}</text>${year.count > 0 && html`<text x="${sun.x}" y="169" font-size="13" font-weight="700">${shareOf(year.rank, user.tracked)}</text>`}</g>`)}`;

	const sticker = (x: number, y: number, w: number, angle: number, paper: string, label: string, value: string, note: string) => tilt(angle, x + w / 2, y + 34, html`<rect x="${x + 4}" y="${y + 5}" width="${w}" height="68" rx="14" fill="${ink}"/><rect x="${x}" y="${y}" width="${w}" height="68" rx="14" fill="${paper}" stroke="${ink}" stroke-width="3"/><g fill="${ink}"><text x="${x + 14}" y="${y + 20}" font-size="12" font-weight="700">${label}</text><text x="${x + 14}" y="${y + 43}" font-size="${fit(value, w - 28, 23)}" font-weight="800">${value}</text><text x="${x + 14}" y="${y + 59}" font-size="11.5" font-weight="600">${note}</text></g>`);
	const stickers = html`${
		place && user.country_rank
			? sticker(24, 240, 152, -4, cyan, clip(place, 17), `#${number(user.country_rank)}`, `of ${number(user.country_tracked)}`)
			: sticker(24, 240, 152, -4, cyan, "Active days", number(counts.filter(Boolean).length), "in the past year")
	}${sticker(190, 246, 152, 3, orange, "Current streak", plural(streak, "day"), `${streak > 0 ? "No cap. " : ""}Best: ${number(longestStreak(counts))}`)}${sticker(692, 244, 144, 4, yellow, "In total", number(total.count), total.count === 1 ? "contribution" : "contributions")}`;

	// A window that popped up over the rest, with a bar for each month.
	const pop = { x: 362, y: 232, w: 312, h: 112 };
	const months = monthsOf(user.days).slice(-12);
	const most = Math.max(0, ...months.map(({ count }) => count));
	const top = most > 0 ? months.findLastIndex(({ count }) => count === most) : -1;
	const step = (pop.w - 24) / Math.max(1, months.length);
	const popup = tilt(-1.5, pop.x + pop.w / 2, pop.y + pop.h / 2, html`<rect x="${pop.x + 5}" y="${pop.y + 6}" width="${pop.w}" height="${pop.h}" fill="${ink}"/><rect x="${pop.x}" y="${pop.y}" width="${pop.w}" height="${pop.h}" fill="${white}" stroke="${ink}" stroke-width="3"/><rect x="${pop.x + 1.5}" y="${pop.y + 1.5}" width="${pop.w - 3}" height="23" fill="url(#holo)"/><rect x="${pop.x}" y="${pop.y + 24}" width="${pop.w}" height="2.5" fill="${ink}"/><g fill="${ink}"><text x="${pop.x + 11}" y="${pop.y + 17.5}" font-size="12.5" font-weight="800">Past year: ${number(year.count)}</text></g>${[pink, yellow, lime].map((color, i) => html`<circle cx="${pop.x + pop.w - 48 + i * 17}" cy="${pop.y + 13}" r="5.5" fill="${color}" stroke="${ink}" stroke-width="2"/>`)}${months.map(({ label, count }, i) => {
		const x = pop.x + 12 + i * step;
		const high = count > 0 ? Math.max(4, (count / most) * 54) : 0;
		return html`${high > 0 && html`<rect class="bar" style="animation-delay:${(i * 0.13).toFixed(2)}s" x="${(x + 2.5).toFixed(1)}" y="${(pop.y + 92 - high).toFixed(1)}" width="${(step - 5).toFixed(1)}" height="${high.toFixed(1)}" fill="${i === top ? pink : [cyan, violet, lime, orange][i % 4]}" stroke="${ink}" stroke-width="2"/>`}<text x="${(x + step / 2).toFixed(1)}" y="${pop.y + 105}" font-size="11" font-weight="700" text-anchor="middle" fill="${ink}">${label[0]}</text>`;
	})}${top < 0 && html`<text x="${pop.x + pop.w / 2}" y="${pop.y + 66}" font-size="15" font-weight="800" text-anchor="middle" fill="${ink}">Nothing here yet</text>`}`);

	const best = bestOf(badges, badges.length);
	const apart = Math.min(32, 300 / Math.max(1, best.length));
	const pill = (x: number, w: number, text: string) => html`<rect x="${x}" y="325" width="${w}" height="24" rx="12" fill="${ink}"/><text x="${x + w / 2}" y="341.5" font-size="12" font-weight="700" text-anchor="middle" fill="${white}">${text}</text>`;
	const medals = html`${best.map((badge, i) => {
		const x = 38 + i * apart;
		const y = 336 + (i % 2 ? 2 : -2);
		return html`<g class="medal" style="animation-delay:${(1.5 + i * 0.14).toFixed(2)}s"><circle cx="${x.toFixed(1)}" cy="${y}" r="15" fill="${white}" stroke="${ink}" stroke-width="2"/><circle cx="${x.toFixed(1)}" cy="${y}" r="11.5" fill="${(METALS[badge.metal] ?? METALS.bronze!)[0]}"/>${sign(ICONS[badge.icon] ?? ICONS.star!, Number((x - 6.6).toFixed(1)), y - 6.6, 0.55, ink)}</g>`;
	})}${best.length === 0 ? pill(24, 156, "No achievements yet") : best.length < 6 && pill(38 + best.length * apart - 8, 122, plural(best.length, "achievement"))}${pill(700, 136, plural(user.followers, "follower"))}`;

	const smiley = tilt(14, 580, 186, html`<g class="smiley"><circle cx="580" cy="182" r="19" fill="${yellow}" stroke="${ink}" stroke-width="3"/><path d="M574 175v5M586 175v5M570 185q10 12 20 0" fill="none" stroke="${ink}" stroke-width="3" stroke-linecap="round"/></g>`);
	const doodles = html`${sparkle(590, 70, 17, cyan)}${sparkle(838, 178, 12, white)}${sparkle(198, 196, 13, white)}${sparkle(836, 26, 12, yellow)}${smiley}<path class="heart" d="M22 24q-9-12-14 0 0 9 14 18 14-9 14-18-5-12-14 0Z" fill="${pink}" stroke="${ink}" stroke-width="2.5" stroke-linejoin="round"/>`;

	// Everything at once, but for what there is to read: the tape runs, the stars turn, the sparkles blink, the heart beats and the smiley shakes its head.
	const motion = `.sparkle, .bar, .medal, .heart { transform-box: fill-box; transform-origin: center; } .bar { transform-origin: center bottom; } .smiley { transform-origin: 580px 182px; }
.tape { animation: tape 7s linear infinite; } .spin { animation: spin 24s linear infinite; } .sparkle { animation: sparkle 3s ease-in-out infinite; } .heart { animation: heart 1.4s ease-in-out infinite; }
.smiley { animation: smiley 2.4s ease-in-out infinite; } .bar { animation: bar 4s ease-in-out infinite; } .medal { animation: medal 4s ease-in-out infinite; }
@keyframes tape { from { transform: translateX(0); } to { transform: translateX(-154px); } }
@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
@keyframes sparkle { 50% { transform: scale(0.45) rotate(60deg); } }
@keyframes heart { 20% { transform: scale(1.18); } 40% { transform: scale(1); } 55% { transform: scale(1.1); } 75% { transform: scale(1); } }
@keyframes smiley { 25% { transform: rotate(-16deg); } 75% { transform: rotate(16deg); } }
@keyframes bar { 6% { transform: scaleY(0.6); } 13% { transform: scaleY(1.08); } 19% { transform: scaleY(1); } }
@keyframes medal { 6% { transform: translateY(-6px) rotate(-10deg); } 13% { transform: translateY(0) rotate(0deg); } }
@media (prefers-reduced-motion: reduce) { * { animation: none !important; } }`;

	const label = `${name} on TopContributor: rank ${number(year.rank)} of ${number(user.tracked)}${place && user.country_rank ? `, #${number(user.country_rank)} in ${place}` : ""}, ${plural(year.count, "contribution")} in the past year, ${number(streak)}-day streak, ${plural(badges.length, "achievement")}`;
	return String(await html`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${label}"><title>${label}</title><style>${raw(`text { font-family: ${FONT}; } .cut0 { font-family: Impact, "Arial Black", ${FONT}; } .cut1 { font-family: ${SERIF}; } .cut2 { font-family: "Comic Sans MS", "Marker Felt", ${FONT}; } .cut3 { font-family: ${MONO}; } ${motion}`)}</style><defs>${c.blobs.map((color, i) => html`<radialGradient id="blob${i}"><stop stop-color="${color}" stop-opacity="${c.blob}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`)}<linearGradient id="holo"><stop stop-color="#ff9ad5"/><stop offset="0.35" stop-color="#c5b3ff"/><stop offset="0.7" stop-color="#9af0ff"/><stop offset="1" stop-color="#e2ff8a"/></linearGradient><pattern id="dots" width="14" height="14" patternUnits="userSpaceOnUse"><circle cx="7" cy="7" r="1.6" fill="${c.doodle}" fill-opacity="0.22"/></pattern><clipPath id="face"><rect x="${face.x - face.r}" y="${face.y - face.r}" width="${face.r * 2}" height="${face.r * 2}" rx="16"/></clipPath><clipPath id="bubble"><rect x="232" y="124" width="318" height="52"/></clipPath><clipPath id="card"><rect width="${width}" height="${height}" rx="24"/></clipPath></defs><g clip-path="url(#card)">${back}${tape}${world}${portrait}${doodles}${person}${stickers}${popup}${medals}</g></svg>`);
}

/** The big card as a product shot: a box with the photo on it, a 3D column for each month, and the numbers as a spec sheet. All of it is flat shapes, seen from above at 30 degrees. */
async function productCard(user: UserDetail, theme: Theme): Promise<string> {
	const dark = theme === "dark";
	const c = dark
		? { wall: ["#2a3042", "#10121a"], text: "#ffffff", muted: "#a9afbf", line: "#343a4b", slab: ["#2b3142", "#363d52", "#444c64"], shade: 0.55, accent: "#6cb2ff" }
		: { wall: ["#ffffff", "#dbe2ee"], text: "#141821", muted: "#5a6272", line: "#ccd4e2", slab: ["#c3ccdc", "#d6ddea", "#f3f6fb"], shade: 0.22, accent: "#1f66d6" };
	const [blue, amber] = [["#1c56c4", "#2f74ea", "#7db2ff"], ["#c96a08", "#f08a1b", "#ffc46b"]];
	const { width, height } = PRODUCT.size;
	const { name, place, badges, crown, streak } = userView(user);
	const of = (period: string) => user.periods.find((one) => one.period === period) ?? { count: 0, rank: 0 };
	const [year, total] = [of("1y"), of("total")];
	const photo = await photoOf(user.avatar_url);
	const [across, down] = [Math.cos(Math.PI / 6), 0.5];
	const f = (value: number) => value.toFixed(1);

	/** A block from its lowest corner, the one in front: `w` goes back to the left, `d` back to the right. */
	const prism = (x: number, y: number, w: number, d: number, h: number, [left, right, top]: string[]) => {
		const [wx, wy, dx, dy] = [w * across, w * down, d * across, d * down].map(f);
		return html`<path d="M${f(x)} ${f(y)}l-${wx} -${wy}v-${f(h)}l${wx} ${wy}z" fill="${left}"/><path d="M${f(x)} ${f(y)}l${dx} -${dy}v-${f(h)}l-${dx} ${dy}z" fill="${right}"/><path d="M${f(x)} ${f(y - h)}l-${wx} -${wy}l${dx} -${dy}l${wx} ${wy}z" fill="${top}"/>`;
	};
	const shadow = (x: number, y: number, w: number, d: number) => html`<path d="M${f(x)} ${f(y)}l${f(-w * across)} ${f(-w * down)}l${f(d * across)} ${f(-d * down)}l${f(w * across)} ${f(w * down)}z" fill="#05070d" fill-opacity="${c.shade}" filter="url(#soft)"/>`;

	const box = { x: 158, y: 318, w: 126, d: 62, h: 158 };
	const rank = `#${number(year.rank)}`;
	const front = html`<g transform="matrix(${f(across * 1000)}e-3 .5 0 1 ${f(box.x - box.w * across)} ${f(box.y - box.w * down - box.h)})">${
		photo
			? html`<image href="${photo}" x="7" y="7" width="112" height="112" preserveAspectRatio="xMidYMid slice"/>`
			: html`<rect x="7" y="7" width="112" height="112" fill="${amber[1]}"/><text x="63" y="86" text-anchor="middle" font-size="66" font-weight="800" fill="#ffffff">${[...name][0]?.toUpperCase() ?? "?"}</text>`
	}<text x="8" y="142" font-size="13" font-weight="700" fill="#ffffff">${clip(user.login, 14)}</text><g clip-path="url(#front)"><path class="sheen" d="M-60 0h34l-30 158h-34z" fill="#ffffff" fill-opacity="0.35"/></g></g>`;
	const spine = html`<g transform="matrix(${f(across * 1000)}e-3 -.5 0 1 ${box.x} ${box.y - box.h})"><g transform="translate(0 146) rotate(-90)" fill="#ffffff"><text y="37" font-size="${Math.min(38, Math.floor(134 / rank.length / 0.6))}" font-weight="800" letter-spacing="-0.5">${rank}</text><text y="53" font-size="11.5" font-weight="600">worldwide</text></g></g>`;
	// A few layers make the crown thick.
	const top = { x: box.x + ((box.d - box.w) / 2) * across, y: box.y - box.h - ((box.w + box.d) / 2) * down };
	const hat = crown && html`<ellipse cx="${f(top.x)}" cy="${f(top.y + 3)}" rx="24" ry="9" fill="#05070d" fill-opacity="0.3" filter="url(#soft)"/><g class="hat">${[8, 7, 6, 5, 4, 3, 2, 1, 0].map((i) => html`<path d="${CROWN}" transform="translate(${f(top.x - 25 + i * 0.7)} ${f(top.y - 52 + i * 0.5)}) scale(2.05)" fill="${METALS[crown]![i ? 1 : 0]}"/>`)}</g>`;
	const product = html`${shadow(box.x + 8, box.y + 10, box.w + 8, box.d + 12)}${prism(box.x, box.y, box.w, box.d, box.h, ["#123f96", "#2f74ea", "#a9ccff"])}${front}${spine}${hat}`;

	const months = monthsOf(user.days).slice(-12);
	const most = Math.max(0, ...months.map(({ count }) => count));
	const best = most > 0 ? months.findLastIndex(({ count }) => count === most) : -1;
	const row = { x: 252, y: 334, step: 17, w: 27, h: 15 };
	const long = months.length * row.step + 5;
	const columns = months.map(({ label, count }, i) => {
		const at = i * row.step + 5;
		const [x, y] = [row.x + at * across - 7 * across, row.y - row.h - at * down - 7 * down];
		const high = count > 0 ? Math.max(3, (count / most) * 104) : 0;
		return { label, at, block: high > 0 && html`${prism(x, y, 13, 12, high, i === best ? amber! : blue!)}<g class="lit" style="animation-delay:${(1.6 + i * 0.14).toFixed(2)}s">${prism(x, y, 13, 12, high, ["#ffffff", "#ffffff", "#ffffff"])}</g>` };
	});
	// The ones at the back first.
	const chart = html`${shadow(row.x + 6, row.y + 8, row.w + 6, long + 8)}${prism(row.x, row.y, row.w, long, row.h, c.slab)}<g transform="matrix(${f(across * 1000)}e-3 -.5 0 1 ${row.x} ${row.y - row.h})">${columns.map(({ label, at }) => html`<text x="${at + 6}" y="11.3" font-size="10.5" font-weight="600" text-anchor="middle" fill="${c.text}">${label[0]}</text>`)}</g>${columns.map(({ block }) => block).reverse()}`;

	const [left, right, second] = [478, width - 32, 662];
	const loud = clip(name, 24);
	const about = linesOf(user.bio?.trim() || `On GitHub since ${new Date(user.joined_at).getUTCFullYear()}`, 52, 2);
	const person = html`<text x="${left}" y="62" font-size="${Math.min(31, Math.floor((right - left) / [...loud].length / 0.58))}" font-weight="700" letter-spacing="-0.5" fill="${c.text}">${loud}</text><text x="${left}" y="85" font-size="13.5" fill="${c.muted}">${clip(place ? `@${user.login} · ${place}` : `@${user.login}`, 46)}</text>${about.map((line, i) => html`<text x="${left}" y="${113 + i * 18}" font-size="13" fill="${c.text}">${line}</text>`)}`;
	const specs: [string, string, string][] = [
		["Past year", number(year.count), `${number(total.count)} in total`],
		place && user.country_rank ? [clip(place, 17), `#${number(user.country_rank)}`, `of ${number(user.country_tracked)}`] : ["Followers", number(user.followers), "on GitHub"],
		["Current streak", plural(streak, "day"), `${number(longestStreak(user.days.counts))} at best`],
		["Worldwide", year.count > 0 ? shareOf(year.rank, user.tracked) : rank, `of ${number(user.tracked)}`],
	];
	const sheet = specs.map(([label, value, note], i) => {
		const [x, y] = [i % 2 ? second : left, 152 + Math.floor(i / 2) * 64];
		const end = i % 2 ? right : second - 16;
		return html`<rect x="${x}" y="${y}" width="${end - x}" height="1" fill="${c.line}"/><text x="${x}" y="${y + 20}" font-size="12.5" fill="${c.muted}">${label}</text><text x="${end}" y="${y + 20}" font-size="12.5" text-anchor="end" fill="${c.muted}">${note}</text><text x="${x}" y="${y + 46}" font-size="23" font-weight="700" fill="${c.text}">${value}</text>`;
	});
	const medals = bestOf(badges, badges.length);
	const coins = html`${medals.map((badge, i) => {
		const x = left + 13 + i * 31;
		const [metal, deep, pale] = METALS[badge.metal] ?? METALS.bronze!;
		return html`<g class="coin" style="animation-delay:${(3.8 + i * 0.16).toFixed(2)}s"><path d="M${x - 13} 296v5a13 13 0 0 0 26 0v-5z" fill="${deep}"/><circle cx="${x}" cy="296" r="13" fill="${metal}"/><circle cx="${x}" cy="296" r="10.3" fill="none" stroke="${pale}" stroke-opacity="0.8"/>${sign(ICONS[badge.icon] ?? ICONS.star!, x - 6.6, 289.4, 0.55, deep)}</g>`;
	})}<text x="${left}" y="336" font-size="12.5" fill="${c.muted}">${medals.length ? plural(medals.length, "achievement") : "No achievements yet"}</text>${sign(ICONS.code!, right - 118, 322.5, 0.75, c.accent)}<text x="${right}" y="336" font-size="13" font-weight="600" text-anchor="end" fill="${c.text}">TopContributor</text>`;

	// As in an advertisement: light glides over the box, then over the columns, and the coins turn. The crown floats.
	const motion = `.sheen, .lit { opacity: 0; } .coin { transform-box: fill-box; transform-origin: center; }
.hat { animation: hat 4s ease-in-out infinite; } .sheen { animation: sheen 8s ease-in-out infinite; } .lit { animation: lit 8s ease-in-out infinite; } .coin { animation: coin 8s ease-in-out infinite; }
@keyframes hat { 50% { transform: translateY(-7px); } }
@keyframes sheen { 0% { opacity: 1; transform: translateX(0); } 20% { opacity: 1; transform: translateX(260px); } 21%, 100% { opacity: 0; transform: translateX(260px); } }
@keyframes lit { 4% { opacity: 0.5; } 10% { opacity: 0; } }
@keyframes coin { 5% { transform: scaleX(0.08); } 10% { transform: scaleX(1); } }
@media (prefers-reduced-motion: reduce) { * { animation: none !important; } }`;

	const label = `${name} on TopContributor: rank ${number(year.rank)} of ${number(user.tracked)}${place && user.country_rank ? `, #${number(user.country_rank)} in ${place}` : ""}, ${plural(year.count, "contribution")} in the past year, ${number(streak)}-day streak, ${plural(badges.length, "achievement")}`;
	return String(await html`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${label}"><title>${label}</title><style>${raw(`text { font-family: ${FONT}; } ${motion}`)}</style><defs><radialGradient id="wall" cx="0.27" cy="0.35" r="0.85"><stop stop-color="${c.wall[0]}"/><stop offset="1" stop-color="${c.wall[1]}"/></radialGradient><filter id="soft" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="8"/></filter><clipPath id="front"><rect width="${box.w}" height="${box.h}"/></clipPath><clipPath id="card"><rect width="${width}" height="${height}" rx="24"/></clipPath></defs><g clip-path="url(#card)"><rect width="${width}" height="${height}" fill="url(#wall)"/>${chart}${product}${person}${sheet}${coins}</g><rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="23.5" fill="none" stroke="${c.line}"/></svg>`);
}

/** The big card as the display of a spaceship: the photo in the middle of a radar, a point for each period, and a panel in each corner. It moves, but the first frame has all of it, for a viewer that shows no more. */
async function radarCard(user: UserDetail, theme: Theme): Promise<string> {
	const dark = theme === "dark";
	const c = dark
		? { bg: ["#07101f", "#010204"], line: "#19b5f1", text: "#ffffff", muted: "#9aa7b4", panel: "#10161f", veil: 0.82, grid: 0.07, star: "#ffffff", hot: "#ffb347" }
		: { bg: ["#ffffff", "#dcebf5"], line: "#0878ab", text: "#0b2230", muted: "#4c6373", panel: "#ffffff", veil: 0.85, grid: 0.1, star: "#0878ab", hot: "#c65a00" };
	const { width, height } = RADAR.size;
	const { name, place, badges, crown, streak } = userView(user);
	const of = (period: string) => user.periods.find((one) => one.period === period) ?? { count: 0, rank: 0 };
	const [year, total] = [of("1y"), of("total")];
	const { counts } = user.days;
	const photo = await photoOf(user.avatar_url);
	const [cx, cy] = [width / 2, height / 2];
	const f = (value: number) => value.toFixed(1);
	const at = (angle: number, r: number) => [cx + r * Math.cos((angle * Math.PI) / 180), cy + r * Math.sin((angle * Math.PI) / 180)] as const;

	// Always the same sky.
	const stars = Array.from({ length: 34 }, (_, i) => html`<circle cx="${(i * 263 + 71) % width}" cy="${(i * 149 + 37) % height}" r="${[0.7, 1.1, 0.8][i % 3]}" fill="${c.star}" fill-opacity="${[0.5, 0.3, 0.7][i % 3]}" class="star" style="animation-duration:${2.2 + (i % 7) * 0.4}s;animation-delay:${(i % 11) * 0.45}s"/>`);
	const circle = (r: number, opacity: number, wide = 1, dash = "") => html`<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${c.line}" stroke-opacity="${opacity}" stroke-width="${wide}" ${dash && raw(`stroke-dasharray="${dash}"`)}/>`;
	const [ax, ay] = at(-62, 98);
	const [bx, by] = at(-20, 98);
	const rings = html`<circle cx="${cx}" cy="${cy}" r="98" fill="${c.line}" fill-opacity="0.05"/>${circle(98, 0.75, 1.8)}${circle(124, 0.45, 1.5)}${circle(150, 0.25, 1.5)}`;
	// Not in the group that glows: a browser would have to blur all of it again for every frame.
	const moving = html`<g class="turn">${circle(111, 0.25, 1, "7 7")}${circle(137, 0.2, 1, "7 7")}${circle(176, 0.18, 1, "9 9")}</g>${[0, 1, 2].map((i) => html`<circle class="wave" style="animation-delay:${(i * 5) / 3}s" cx="${cx}" cy="${cy}" r="150" fill="none" stroke="${c.line}" stroke-width="1.5" opacity="0"/>`)}<g class="hand"><path d="M${cx} ${cy}L${f(ax)} ${f(ay)}A98 98 0 0 1 ${f(bx)} ${f(by)}Z" fill="url(#sweep)"/><path d="M${cx} ${cy}L${f(bx)} ${f(by)}" stroke="${c.line}" stroke-opacity="0.8" stroke-width="1.5"/></g>`;

	// The past 52 weeks around the photo, clockwise from the top.
	const weeks = weeksToNow(user.days);
	const busiest = Math.max(0, ...weeks.map(({ count }) => count));
	const beams = weeks.map(({ count }, i) => {
		const angle = -90 + ((i + 0.5) / weeks.length) * 360;
		const [x1, y1] = at(angle, 57);
		const [x2, y2] = at(angle, 58 + (count / Math.max(1, busiest)) * 33);
		return html`<path d="M${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}" stroke="${count > 0 && count === busiest ? c.hot : c.line}" stroke-opacity="${count > 0 ? 0.95 : 0.35}" stroke-width="3.4"/>`;
	});
	const core = html`<circle cx="${cx}" cy="${cy}" r="52" fill="${c.panel}"/>${
		photo
			? html`<image href="${photo}" x="${cx - 48}" y="${cy - 48}" width="96" height="96" clip-path="url(#face)" preserveAspectRatio="xMidYMid slice"/>`
			: html`<text x="${cx}" y="${cy + 17}" text-anchor="middle" font-size="48" font-weight="700" fill="${c.line}">${[...name][0]?.toUpperCase() ?? "?"}</text>`
	}${circle(50, 1, 2.5)}${crown && crownOn(cx, cy, 52, crown)}`;

	// The farther from the middle, the more contributions, on a scale where each step is a few times the one before.
	const scale = Math.log1p(Math.max(1, total.count));
	const points = ([["24h", 163, "end"], ["7d", -146, "end"], ["1m", -88, "middle"], ["1y", -24, "start"], ["total", 72, "middle"]] as const).map(([period, angle, anchor]) => {
		const { count } = of(period);
		const [x, y] = at(angle, 104 + (Math.log1p(count) / scale) * 46);
		const [fromX, fromY] = at(angle, 98);
		const tx = x + (anchor === "end" ? -13 : anchor === "start" ? 13 : 0);
		const ty = y + (anchor !== "middle" ? -3 : angle < 0 ? -27 : 22);
		return html`<path d="M${f(fromX)} ${f(fromY)}L${f(x)} ${f(y)}" stroke="${c.line}" stroke-opacity="0.7" stroke-width="1.5"/><circle cx="${f(x)}" cy="${f(y)}" r="9" fill="${c.line}" fill-opacity="0.25" class="pulse"/><circle cx="${f(x)}" cy="${f(y)}" r="5" fill="${c.line}"/><g class="over" text-anchor="${anchor}"><text x="${f(tx)}" y="${f(ty)}" font-size="11.5" font-weight="600" fill="${c.line}">${period === "1y" ? "Past year" : PERIODS[period]}</text><text x="${f(tx)}" y="${f(ty + 16)}" font-size="16" font-weight="700" fill="${c.text}">${number(count)}</text></g>`;
	});

	const box = { w: 206, h: 100 };
	const bracket = (x: number, y: number, w: number, h: number, long: number, opacity: number) =>
		html`<path d="M${x} ${y + long}V${y}H${x + long}M${x + w - long} ${y}H${x + w}V${y + long}M${x + w} ${y + h - long}V${y + h}H${x + w - long}M${x + long} ${y + h}H${x}V${y + h - long}" fill="none" stroke="${c.line}" stroke-opacity="${opacity}" stroke-width="1.8"/>`;
	const panel = (x: number, y: number, title: string, inside: unknown) => html`<rect x="${x}" y="${y}" width="${box.w}" height="${box.h}" rx="6" fill="${c.panel}" fill-opacity="${c.veil}"/>${bracket(x - 5, y - 5, box.w + 10, box.h + 10, 11, 0.8)}<text x="${x + 14}" y="${y + 22}" font-size="13" font-weight="700" letter-spacing="0.6" fill="${c.line}">${title}</text><rect x="${x}" y="${y + 32}" width="${box.w}" height="1" fill="${c.line}" fill-opacity="0.4"/>${inside}`;
	const small = (x: number, y: number, text: string, color = c.muted, anchor = "start") => html`<text x="${x}" y="${y}" font-size="11.5" font-weight="500" text-anchor="${anchor}" fill="${color}">${text}</text>`;
	const [left, right, top, low] = [30, width - 30 - box.w, 30, height - 30 - box.h];

	const about = linesOf(user.bio?.trim() || `On GitHub since ${new Date(user.joined_at).getUTCFullYear()}`, 31, 2);
	const who = panel(left, top, clip(name, 20), html`${small(left + 14, top + 51, clip(place ? `@${user.login} · ${place}` : `@${user.login}`, 29))}${about.map((line, i) => small(left + 14, top + 71 + i * 16, line, c.text))}`);
	const rank = `#${number(year.rank)}`;
	const standing = panel(right, top, "WORLD RANK", html`<text x="${right + 13}" y="${top + 69}" font-size="${Math.min(36, Math.floor(98 / rank.length / 0.6))}" font-weight="800" fill="${c.text}" ${dark && raw(`filter="url(#glow)"`)}>${rank}</text>${small(right + 120, top + 51, `of ${number(user.tracked)}`)}${year.count > 0 && html`<text x="${right + 120}" y="${top + 69}" font-size="15" font-weight="700" fill="${c.line}">${shareOf(year.rank, user.tracked)}</text>`}${small(right + 14, top + 89, place && user.country_rank ? `#${number(user.country_rank)} in ${clip(place, 20)}` : `${plural(counts.filter(Boolean).length, "active day")} in a year`, c.text)}`);
	const rows: [string, string][] = [["Current streak", plural(streak, "day")], ["Best of the year", plural(longestStreak(counts), "day")], ["Followers", number(user.followers)]];
	const activity = panel(left, low, "ACTIVITY", rows.map(([label, value], i) => html`${small(left + 14, low + 51 + i * 18.5, label)}<text x="${left + box.w - 14}" y="${low + 51 + i * 18.5}" font-size="14" font-weight="700" text-anchor="end" fill="${i ? c.text : c.line}">${value}</text>`));
	const best = bestOf(badges, badges.length);
	const apart = Math.min(22, (box.w - 28 - 16) / Math.max(1, best.length - 1));
	const months = monthsOf(user.days).slice(-12);
	const most = Math.max(0, ...months.map(({ count }) => count));
	const month = months.findLast(({ count }) => count === most);
	const medals = panel(right, low, best.length ? plural(best.length, "achievement").toUpperCase() : "ACHIEVEMENTS", html`${best.length ? best.map((badge, i) => sign(ICONS[badge.icon] ?? ICONS.star!, Number(f(right + 14 + i * apart)), low + 43, 0.67, (METALS[badge.metal] ?? METALS.bronze!)[dark ? 0 : 1])) : small(right + 14, low + 56, "None yet")}<text class="mono" x="${right + 14}" y="${low + 86}" font-size="11" fill="${c.line}">${month && most > 0 ? `> ${month.name.slice(0, 3)}: ${number(most)}, the most` : "> Waiting for a signal"}</text>`);
	const brand = html`<g transform="translate(${cx - 59} 8)">${sign(ICONS.code!, 0, 0, 0.7, c.line)}<text x="23" y="13" font-size="12.5" font-weight="600" fill="${c.text}">TopContributor</text></g>`;

	const label = `${name} on TopContributor: rank ${number(year.rank)} of ${number(user.tracked)}${place && user.country_rank ? `, #${number(user.country_rank)} in ${place}` : ""}, ${plural(year.count, "contribution")} in the past year, ${number(streak)}-day streak, ${plural(badges.length, "achievement")}`;
	const motion = `@keyframes star { 50% { opacity: 0.2; } } @keyframes turn { to { transform: rotate(360deg); } } @keyframes wave { from { transform: scale(0.35); opacity: 0.6; } to { transform: scale(1.15); opacity: 0; } } @keyframes pulse { 50% { transform: scale(1.5); opacity: 0.4; } }
.star { animation: star 3s ease-in-out infinite; } .turn, .hand, .wave { transform-origin: ${cx}px ${cy}px; } .turn { animation: turn 120s linear infinite; } .hand { animation: turn 4s linear infinite; } .wave { animation: wave 5s linear infinite; } .pulse { transform-box: fill-box; transform-origin: center; animation: pulse 3s ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) { .star, .turn, .hand, .wave, .pulse { animation: none; } }`;
	return String(await html`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${label}"><title>${label}</title><style>${raw(`text { font-family: ${FONT}; } .mono { font-family: ${MONO}; } .over text { paint-order: stroke; stroke: ${c.bg[0]}; stroke-width: 4px; stroke-linejoin: round; } ${motion}`)}</style><defs><radialGradient id="space" cx="0.5" cy="0.5" r="0.7"><stop stop-color="${c.bg[0]}"/><stop offset="1" stop-color="${c.bg[1]}"/></radialGradient><linearGradient id="sweep" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${c.line}" stop-opacity="0"/><stop offset="1" stop-color="${c.line}" stop-opacity="0.45"/></linearGradient><pattern id="grid" width="43" height="43" patternUnits="userSpaceOnUse"><path d="M43 0H0V43" fill="none" stroke="${c.line}" stroke-opacity="${c.grid}"/></pattern><filter id="glow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="3.5" result="blur"/><feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge></filter><clipPath id="face"><circle cx="${cx}" cy="${cy}" r="48"/></clipPath><clipPath id="card"><rect width="${width}" height="${height}" rx="14"/></clipPath></defs><g clip-path="url(#card)"><rect width="${width}" height="${height}" fill="url(#space)"/><rect width="${width}" height="${height}" fill="url(#grid)"/>${stars}${bracket(12, 12, width - 24, height - 24, 22, 0.6)}<g ${dark && raw(`filter="url(#glow)"`)}>${rings}${beams}</g>${moving}${core}${points}${who}${standing}${activity}${medals}${brand}</g></svg>`);
}

/** Letters of 5 × 7 pixels: a digit in base 32 for each row, as a card can't bring a font. */
const PIXEL_FONT: Record<string, string> = { "0": "ehjlphe", "1": "4c4444e", "2": "eh1248v", "3": "v2421he", "4": "26aiv22", "5": "vgu11he", "6": "68guhhe", "7": "v124888", "8": "ehhehhe", "9": "ehhf12c", "A": "ehhvhhh", "B": "uhhuhhu", "C": "ehggghe", "D": "uhhhhhu", "E": "vgguggv", "F": "vgguggg", "G": "ehgnhhf", "H": "hhhvhhh", "I": "e44444e", "J": "72222ic", "K": "hikokih", "L": "ggggggv", "M": "hrllhhh", "N": "hhpljhh", "O": "ehhhhhe", "P": "uhhuggg", "Q": "ehhhlid", "R": "uhhukih", "S": "fgge11u", "T": "v444444", "U": "hhhhhhe", "V": "hhhhha4", "W": "hhhllla", "X": "hha4ahh", "Y": "hhha444", "Z": "v1248gv", "#": "aavavaa", ",": "0000c48", ".": "00000cc", "-": "000v000", "_": "000000v", "'": "c480000", "…": "000000l", "&": "cik8lid", "(": "2488842", ")": "8422248", "!": "4444404", "/": "01248g0", "|": "4444444" };
/** Small pictures, a character for each pixel: # is their color, o its shade, w a highlight. */
const SPRITES: Record<string, string[]> = {
	heart: [".##...##.", "#w##.####", "#w#######", "########o", ".######o.", "..####o..", "...##o...", "....o...."],
	star: ["....#....", "....#....", "...#w#...", "####w####", ".##w###o.", "..#####..", "..##o##..", ".##...##.", ".#.....o."],
	crown: ["#...#...#", "#...#...#", "##.###.##", "#w#####w#", "#w#######", "#########", "ooooooooo"],
	pin: ["..#####..", ".##ooo##.", ".#o...o#.", ".#o...o#.", ".##ooo##.", "..#####..", "...###...", "....#....", "....o...."],
	flame: ["....#....", "...##....", "...###.#.", ".#.#####.", ".########", "####ww###", "###wwww##", ".##wwww#.", "..oowoo.."],
	commit: ["....#....", "....#....", "..#####..", ".##...##.", ".#.....#.", ".##...##.", "..ooooo..", "....#....", "....#...."],
	joined: [".#.....#.", "#########", "#########", "#w.w.w.w#", "#.......#", "#w.w.w.w#", "#.......#", "ooooooooo"],
	globe: ["..#####..", ".##w#w##.", "##w#w#w##", "#www#www#", "#########", "#www#www#", "##w#w#w##", ".##w#w##.", "..ooooo.."],
};
/** The one who stands on the best month: h hair, s skin, e eyes, b shirt, t trousers. */
const HERO = [".hhhh.", "hhhhhh", "hseses", ".ssss.", "bbbbbb", "sbbbbs", ".tttt.", ".t..t."];

/** Rows of pixels as one path, with those beside each other in one piece. */
function pixelPath(rows: string[], on: string, x: number, y: number, size: number): string {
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
const pixelSprite = (rows: string[], colors: Record<string, string>, x: number, y: number, size: number) =>
	html`${Object.entries(colors).map(([on, color]) => html`<path d="${pixelPath(rows, on, x, y, size)}" fill="${color}"/>`)}`;
/** Text in the pixel font. All its letters have to be in it. */
const pixelText = (text: string, x: number, y: number, size: number, color: string) => {
	const rows = Array.from({ length: 7 }, (_, line) => [...text].map((letter) => `${parseInt(PIXEL_FONT[letter]?.[line] ?? "0", 32).toString(2).padStart(5, "0")}0`).join(""));
	return html`<path d="${pixelPath(rows, "1", x, y, size)}" fill="${color}"/>`;
};
/** The largest whole pixels with which `text` fits in `room`. */
const pixelFit = (text: string, room: number, most: number) => Math.max(1, Math.min(most, Math.floor(room / ([...text].length * 6 - 1))));

/** The big card as the screen of an old game: a portrait, a dialog, the numbers above, and a world with a hill for each month. */
async function pixelCard(user: UserDetail, theme: Theme): Promise<string> {
	const dark = theme === "dark";
	const c = dark
		? { sky: ["#0f1030", "#1b1c4b", "#2d2a6b", "#4a3a8c"], ink: "#05061a", panel: "#23244f", shine: "#4d50a0", shade: "#15163a", text: "#ffffff", muted: "#b9bbe8", accent: "#ffd84a", off: "#3a3c78", grass: ["#3fae6a", "#267a4c"], dirt: ["#6b4635", "#543428"], cloud: "#5d4fa3" }
		: { sky: ["#4fb4f5", "#74c8fa", "#9bdbfc", "#c6edfd"], ink: "#2b1f3a", panel: "#fff4d9", shine: "#ffffff", shade: "#e6cf9f", text: "#2b1f3a", muted: "#6d5a55", accent: "#c8321f", off: "#dcc698", grass: ["#6fd14b", "#3f9a34"], dirt: ["#b8763f", "#955a2d"], cloud: "#ffffff" };
	const { width, height } = PIXEL.size;
	const { name, place, badges, crown, streak } = userView(user);
	const of = (period: string) => user.periods.find((one) => one.period === period) ?? { count: 0, rank: 0 };
	const [year, total] = [of("1y"), of("total")];
	const { counts } = user.days;
	// It comes twice as large as asked: 32 pixels, as a sprite, each drawn as 4.
	const photo = await photoOf(user.avatar_url, 16);

	const rect = (x: number, y: number, w: number, h: number, fill: string) => html`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/>`;
	/** A box without its corner pixels. */
	const notched = (x: number, y: number, w: number, h: number, fill: string) => html`<path d="M${x + 4} ${y}h${w - 8}v4h4v${h - 8}h-4v4h-${w - 8}v-4h-4v-${h - 8}h4z" fill="${fill}"/>`;
	const panel = (x: number, y: number, w: number, h: number) => html`${notched(x, y, w, h, c.ink)}${rect(x + 4, y + 4, w - 8, h - 8, c.panel)}${rect(x + 4, y + 4, w - 8, 4, c.shine)}${rect(x + 4, y + h - 8, w - 8, 4, c.shade)}`;
	const small = (x: number, y: number, text: string, color = c.muted, extra = "") => html`<text x="${x}" y="${y}" font-size="12.5" font-weight="600" fill="${color}" ${raw(extra)}>${text}</text>`;

	const bands = [0, 92, 176, 252];
	const sky = bands.map((y, i) => html`${rect(0, y, width, height - y, c.sky[i]!)}${i > 0 && html`<rect y="${y - 8}" width="${width}" height="8" fill="url(#dither${i})"/>`}`);
	const stars = dark && [[16, 12], [172, 16], [540, 20], [844, 60], [12, 200], [544, 120], [264, 240], [420, 244], [612, 236], [748, 248], [836, 236], [172, 168]].map(([x, y], i) => html`<g class="star" style="animation-delay:-${((i * 0.7) % 4).toFixed(1)}s">${rect(x!, y!, 4, 4, "#ffffff")}</g>`);
	const cloud = (x: number, y: number) => html`<g class="cloud">${rect(x + 12, y, 28, 4, c.cloud)}${rect(x + 4, y + 4, 48, 4, c.cloud)}${rect(x, y + 8, 60, 4, c.cloud)}</g>`;

	const letter = [...name][0]?.toUpperCase() ?? "?";
	const portrait = html`${notched(24, 24, 136, 136, c.ink)}${
		photo
			? html`<image href="${photo}" x="28" y="28" width="128" height="128" preserveAspectRatio="xMidYMid slice" style="image-rendering:pixelated"/>`
			: html`${rect(28, 28, 128, 128, "#e0503c")}${rect(28, 140, 128, 16, "#a83226")}${PIXEL_FONT[letter] ? pixelText(letter, 62, 44, 12, "#ffffff") : html`<text x="92" y="112" font-size="64" font-weight="800" text-anchor="middle" fill="#ffffff">${letter}</text>`}`
	}${crown && html`${pixelSprite(SPRITES.crown!.map((row) => row.replace(/[^.]/g, "#")), { "#": c.ink }, 64, 4, 6)}${pixelSprite(SPRITES.crown!, { "#": METALS[crown]![0], w: METALS[crown]![2], o: METALS[crown]![1] }, 68, 8, 5)}`}`;

	const main = { x: 176, w: 356 };
	const loud = clip(name, 28).toUpperCase().replaceAll("’", "'");
	// A name in other letters than those of the font is text.
	const drawn = [...loud].every((one) => one === " " || PIXEL_FONT[one]);
	const size = pixelFit(loud, main.w - 4, 4);
	const title = drawn
		? pixelText(loud, main.x, 28 + (4 - size) * 4, size, dark ? c.accent : c.ink)
		: html`<text x="${main.x}" y="52" font-size="${Math.min(28, Math.floor(main.w / [...loud].length / 0.62))}" font-weight="800" fill="${c.text}">${clip(name, 28)}</text>`;
	const about = linesOf(user.bio?.trim() || `On GitHub since ${new Date(user.joined_at).getUTCFullYear()}`, 42, 2);
	const person = html`${title}${small(main.x, 80, clip(place ? `@${user.login} · ${place}` : `@${user.login}`, 46), c.text)}${panel(main.x, 92, main.w, 68)}<g clip-path="url(#dialog)">${about.map((line, i) => small(main.x + 16, (about.length > 1 ? 121 : 130) + i * 19, line, c.text))}</g><g class="more">${pixelSprite(["#####", ".###.", "..#.."], { "#": c.accent }, main.x + main.w - 24, 144, 2)}</g>`;

	const side = { x: 548, w: 288 };
	const rank = `#${number(year.rank)}`;
	const big = pixelFit(rank, side.w - 32, 6);
	// A life bar: full for the first place. A rank without contributions is the last one, which says nothing.
	const standing = year.count > 0 ? (user.tracked > 1 ? 1 - (year.rank - 1) / (user.tracked - 1) : 1) : 0;
	const life = year.count > 0 ? Math.max(1, Math.floor(standing * 16)) : 0;
	const world = html`${panel(side.x, 24, side.w, 136)}${small(side.x + 16, 49, "Worldwide")}${small(side.x + side.w - 16, 49, "TopContributor", c.text, `text-anchor="end"`)}${pixelText(rank, side.x + 16, 60 + Math.floor((42 - big * 7) / 2), big, c.accent)}${rect(side.x + 16, 112, side.w - 32, 16, c.ink)}${Array.from({ length: 16 }, (_, i) => i < life ? html`<g class="life" style="animation-delay:${(i * 0.1).toFixed(1)}s">${rect(side.x + 20 + i * 15.5, 116, 12, 8, "#3ecf5b")}</g>` : rect(side.x + 20 + i * 15.5, 116, 12, 8, c.off))}${small(side.x + 16, 147, `of ${number(user.tracked)}`)}${year.count > 0 && small(side.x + side.w - 16, 147, shareOf(year.rank, user.tracked), c.muted, `text-anchor="end"`)}`;

	const facts: [string, string, string, string, string][] = [
		place && user.country_rank ? [clip(place, 17), `#${number(user.country_rank)}`, "pin", "#e8483a", "#9c2a22"] : ["Active days", number(counts.filter(Boolean).length), "joined", "#e8483a", "#9c2a22"],
		["Past year", number(year.count), "commit", "#2f9e52", "#1f6e38"],
		["Current streak", `${number(streak)} ${streak === 1 ? "DAY" : "DAYS"}`, "flame", "#f07a1c", "#b34d0c"],
		["In total", number(total.count), "globe", "#3a86e0", "#235a9e"],
	];
	const hud = facts.map(([label, value, icon, color, shade], i) => {
		const x = 24 + i * 206;
		const scale = pixelFit(value, 124, 3);
		return html`${panel(x, 172, 194, 60)}${pixelSprite(SPRITES[icon]!, { "#": color, o: shade, w: icon === "flame" ? "#ffe066" : dark ? "#cfe6ff" : "#8fc4ff" }, x + 14, 189, 3)}${small(x + 54, 194, label)}${pixelText(value, x + 54, 201 + Math.floor((21 - scale * 7) / 2), scale, c.text)}`;
	});

	// The bag has ten places, and is never smaller than what is in it.
	const best = bestOf(badges, badges.length);
	const slots = Math.max(10, best.length);
	const perRow = Math.ceil(slots / 2);
	const apart = Math.min(36, 180 / perRow);
	const bag = html`${panel(24, 244, 204, 104)}${Array.from({ length: slots }, (_, i) => {
		const [x, y] = [36 + (i % perRow) * apart, 256 + Math.floor(i / perRow) * 32];
		const badge = best[i];
		const [metal, deep, pale] = METALS[badge?.metal ?? ""] ?? METALS.bronze!;
		const art = SPRITES[badge?.icon ?? "star"] ?? SPRITES.star!;
		return html`${rect(x, y, apart - 4, 28, badge ? "#2b2440" : c.off)}${badge && html`<g class="item" style="animation-delay:${(3 + i * 0.2).toFixed(1)}s">${pixelSprite(art, { "#": metal, o: deep, w: pale }, x + (apart - 4) / 2 - 9, y + 14 - art.length, 2)}</g>`}`;
	})}${small(36, 334, best.length ? plural(best.length, "achievement") : "No achievements yet")}`;

	// Steps of 8 pixels, with grass on top.
	const months = monthsOf(user.days).slice(-12);
	const most = Math.max(0, ...months.map(({ count }) => count));
	const top = most > 0 ? months.findLastIndex(({ count }) => count === most) : -1;
	const wide = Math.floor(600 / Math.max(1, months.length) / 4) * 4;
	const heightOf = (count: number) => (count > 0 ? Math.max(1, Math.round((count / most) * 6)) * 8 : 0);
	const hills = months.map(({ label, count }, i) => {
		const [x, y] = [244 + i * wide, 332 - heightOf(count)];
		return html`${rect(x, y, wide, height - y, c.dirt[0]!)}${count > 0 && html`${rect(x + 8, y + 16, 8, 4, c.dirt[1]!)}${rect(x + wide - 16, y + 20, 8, 4, c.dirt[1]!)}`}${rect(x, y, wide, 8, c.grass[0]!)}${[0, 16, 32].filter((at) => at < wide - 4).map((at) => rect(x + at, y + 8, 8, 4, c.grass[0]!))}${rect(x, y, 4, 12, c.grass[1]!)}<text x="${x + wide / 2}" y="354" font-size="12" font-weight="700" text-anchor="middle" fill="#ffffff">${label[0]}</text>`;
	});
	const spot = { x: 244 + Math.max(0, top) * wide + wide / 2 - 12, y: 332 - heightOf(months[top]?.count ?? 0) - 32 };
	const hero = pixelSprite(HERO, { h: "#6b3a1e", s: "#ffcf9e", e: "#22182e", b: "#e8483a", t: "#2f55c8" }, spot.x, spot.y, 4);
	const scene = html`${cloud(292, 244)}${cloud(476, 256)}${cloud(700, 240)}${rect(0, 340, width, 20, c.dirt[0]!)}${rect(0, 332, width, 8, c.grass[0]!)}${hills}<g class="hero">${hero}</g>`;

	// In whole pixels and steps, as in an old game: nothing is ever between two places.
	const motion = `.cloud { animation: cloud 16s step-end infinite; } .hero { animation: hero 4s step-end infinite; } .more { animation: more 1s step-end infinite; } .star { animation: star 4s step-end infinite; } .life { animation: life 5s step-end infinite; } .item { animation: item 5s step-end infinite; }
@keyframes cloud { ${[0, 4, 8, 12, 16, 20, 24, 28, 32, 28, 24, 20, 16, 12, 8, 4, 0].map((x, i, { length }) => `${((i / (length - 1)) * 100).toFixed(2)}% { transform: translateX(${x}px); }`).join(" ")} }
@keyframes hero { ${[0, 8, 16, 20, 20, 16, 8, 0, 0, 0, 0, 0, 0, 8, 12, 12, 8, 0].map((y, i) => `${i * 2}% { transform: translateY(${y && -y}px); }`).join(" ")} 100% { transform: translateY(0px); } }
@keyframes more { 0% { opacity: 1; } 60% { opacity: 0; } 100% { opacity: 1; } }
@keyframes star { 0% { opacity: 1; } 50% { opacity: 0.25; } 75% { opacity: 1; } }
@keyframes life { 0% { opacity: 1; } 40% { opacity: 0.45; } 44%, 100% { opacity: 1; } }
@keyframes item { 0% { transform: translateY(-4px); } 5%, 100% { transform: translateY(0px); } }
@media (prefers-reduced-motion: reduce) { * { animation: none !important; } }`;

	const label = `${name} on TopContributor: rank ${number(year.rank)} of ${number(user.tracked)}${place && user.country_rank ? `, #${number(user.country_rank)} in ${place}` : ""}, ${plural(year.count, "contribution")} in the past year, ${number(streak)}-day streak, ${plural(badges.length, "achievement")}`;
	return String(await html`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${label}"><title>${label}</title><style>${raw(`text { font-family: ${MONO}; } rect, path { shape-rendering: crispEdges; } ${motion}`)}</style><defs>${[1, 2, 3].map((i) => html`<pattern id="dither${i}" y="${bands[i]! - 8}" width="8" height="8" patternUnits="userSpaceOnUse"><path d="M0 0h4v4h-4zM4 4h4v4h-4z" fill="${c.sky[i]}"/></pattern>`)}<clipPath id="dialog"><rect x="${main.x + 8}" y="96" width="${main.w - 16}" height="60"/></clipPath><clipPath id="card"><path d="M8 0H${width - 8}V4H${width - 4}V8H${width}V${height - 8}H${width - 4}V${height - 4}H${width - 8}V${height}H8V${height - 4}H4V${height - 8}H0V8H4V4H8Z"/></clipPath></defs><g clip-path="url(#card)">${sky}${stars}${scene}${portrait}${person}${world}${hud}${bag}</g></svg>`);
}

/** The big card as a diagram on a dotted canvas: the person makes contributions, the past year sets the ranks, and the total and the streak earn achievements. */
async function diagramCard(user: UserDetail, theme: Theme): Promise<string> {
	const dark = theme === "dark";
	const c = dark
		? { bg: "#14161c", dot: "#343947", node: "#1f232d", line: "#3a4050", text: "#ffffff", muted: "#a7aebd", edge: "#7a8398", soft: "#2b303d", blue: "#5b9dff", green: "#4cc987", amber: "#f5a63d", violet: "#a98bff", pink: "#ff7eb0" }
		: { bg: "#f6f7fa", dot: "#ccd2dd", node: "#ffffff", line: "#d5dae4", text: "#171a21", muted: "#5d6575", edge: "#8790a3", soft: "#edf0f5", blue: "#2468e5", green: "#17834b", amber: "#b86200", violet: "#6b45d8", pink: "#c92f6e" };
	const { width, height } = DIAGRAM.size;
	const { name, place, badges, crown, streak } = userView(user);
	const of = (period: string) => user.periods.find((one) => one.period === period) ?? { count: 0, rank: 0 };
	const [year, total] = [of("1y"), of("total")];
	const { counts } = user.days;
	const photo = await photoOf(user.avatar_url);

	type Box = { x: number; y: number; w: number; h: number };
	const small = (x: number, y: number, text: unknown, color = c.muted, anchor = "start") => html`<text x="${x}" y="${y}" font-size="12.5" font-weight="500" text-anchor="${anchor}" fill="${color}">${text}</text>`;
	/** A number that gets smaller if it is too long for `room`. */
	const large = (x: number, y: number, text: string, room: number, size: number, anchor = "start") => html`<text x="${x}" y="${y}" font-size="${Math.min(size, Math.floor(room / text.length / 0.6))}" font-weight="700" letter-spacing="-0.3" text-anchor="${anchor}" fill="${c.text}">${text}</text>`;
	const node = ({ x, y, w, h }: Box, color: string, icon: string, label: string) => html`<rect x="${x}" y="${y + 3}" width="${w}" height="${h}" rx="12" fill="#000000" fill-opacity="${dark ? 0.35 : 0.06}"/><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="${c.node}" stroke="${c.line}" stroke-width="1.5"/><rect x="${x + 12}" y="${y + 12}" width="24" height="24" rx="7" fill="${color}" fill-opacity="0.16"/>${sign(ICONS[icon]!, x + 16.2, y + 16.2, 0.65, color)}${small(x + 46, y + 28.5, label)}`;

	const person: Box = { x: 28, y: 60, w: 244, h: 232 };
	const past: Box = { x: 328, y: 24, w: 224, h: 144 };
	const all: Box = { x: 328, y: 184, w: 224, h: 68 };
	const row: Box = { x: 328, y: 268, w: 224, h: 68 };
	const world: Box = { x: 608, y: 24, w: 224, h: 92 };
	const near: Box = { x: 608, y: 132, w: 224, h: 68 };
	const prizes: Box = { x: 608, y: 216, w: 224, h: 120 };
	const middle = ({ y, h }: Box) => y + h / 2;

	/** An arrow from the right of a box to the left of another, with round corners. It is dashed while there is nothing to lead to. */
	const arrow = (from: Box, to: Box, color: string, solid: boolean, after: number) => {
		const [x, y, end, at] = [from.x + from.w, middle(from), to.x, middle(to)];
		const bend = (x + end) / 2;
		const r = Math.min(10, Math.abs(at - y) / 2);
		const turn = at < y ? -r : r;
		const line = r < 1 ? `M${x} ${y}L${end - 3} ${at}` : `M${x} ${y}H${bend - r}Q${bend} ${y} ${bend} ${y + turn}V${at - turn}Q${bend} ${at} ${bend + r} ${at}H${end - 3}`;
		return html`<path d="${line}" fill="none" stroke="${color}" stroke-width="2" ${raw(solid ? "" : `stroke-dasharray="4 5"`)}/><path d="M${end - 9} ${at - 5}L${end - 2} ${at}L${end - 9} ${at + 5}" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>${solid && html`<path class="pulse" style="animation-delay:${after}s" d="${line}" pathLength="100" fill="none" stroke="${color}" stroke-width="7.5" stroke-linecap="round"/>`}`;
	};
	/** A light that runs around a box while it works on what an arrow brought. */
	const busy = ({ x, y, w, h }: Box, color: string, after: number) => html`<rect class="busy" style="animation-delay:${after}s" x="${x}" y="${y}" width="${w}" height="${h}" rx="12" pathLength="100" fill="none" stroke="${color}" stroke-width="2.5" stroke-linecap="round"/>`;
	const port = (x: number, y: number, color: string) => html`<circle cx="${x}" cy="${y}" r="4.5" fill="${c.node}" stroke="${color}" stroke-width="2"/>`;
	const word = (x: number, y: number, text: string, color: string) => html`<rect x="${x - 23}" y="${y - 10}" width="46" height="20" rx="10" fill="${c.bg}" stroke="${color}" stroke-width="1.5"/><text x="${x}" y="${y + 4}" font-size="11.5" font-weight="600" text-anchor="middle" fill="${color}">${text}</text>`;
	const [active, earned] = [year.count > 0, badges.length > 0];
	const edges = html`${arrow(person, past, c.green, active, 0)}${arrow(person, all, c.green, total.count > 0, 0)}${arrow(person, row, c.green, streak > 0, 0)}${arrow(past, world, c.violet, active, 2.4)}${arrow(past, near, c.violet, active, 2.4)}${arrow(all, prizes, c.pink, earned, 2.4)}${arrow(row, prizes, c.pink, earned, 2.4)}`;
	const work = html`${active && html`${busy(past, c.green, 0.9)}${busy(world, c.violet, 3.3)}${busy(near, c.violet, 3.3)}`}${total.count > 0 && busy(all, c.green, 0.9)}${streak > 0 && busy(row, c.amber, 0.9)}${earned && busy(prizes, c.pink, 3.3)}`;
	const ends = html`${port(person.x + person.w, middle(person), c.green)}${port(past.x + past.w, middle(past), c.violet)}${port(all.x + all.w, middle(all), c.pink)}${port(row.x + row.w, middle(row), c.pink)}${word(300, 136, "makes", c.green)}${word(580, 131, "ranks", c.violet)}${word(580, 247, "earns", c.pink)}`;

	// The person is the selected box.
	const face = { x: person.x + 44, y: person.y + 44, r: 27 };
	const loud = clip(name, 24);
	const about = linesOf(user.bio?.trim() || "No bio yet", 34, 2);
	const fields: [string, string][] = [["Followers", number(user.followers)], ["Repositories", number(user.repos)], ["On GitHub since", String(new Date(user.joined_at).getUTCFullYear())]];
	const handles = [[person.x, person.y], [person.x + person.w, person.y], [person.x, person.y + person.h], [person.x + person.w, person.y + person.h]];
	const tag = `@${clip(user.login, 24)}`;
	const long = [...tag].length * 7.6 + 22;
	const who = html`<rect x="${person.x}" y="${person.y}" width="${person.w}" height="${person.h}" fill="${c.node}" stroke="${c.blue}" stroke-width="2"/>${faceOf(name, photo, crown, face.x, face.y, face.r, THEMES[theme])}<text x="${person.x + 86}" y="${person.y + 40}" font-size="${Math.min(19, Math.floor((146 / [...loud].length / 0.55) * 2) / 2)}" font-weight="700" fill="${c.text}">${loud}</text>${small(person.x + 86, person.y + 60, clip(place || `@${user.login}`, 21))}<g clip-path="url(#about)">${about.map((line, i) => small(person.x + 16, person.y + 100 + i * 18, line, c.text))}</g>${fields.map(([label, value], i) => {
		const y = person.y + 134 + i * 32;
		return html`<rect x="${person.x + 1}" y="${y}" width="${person.w - 2}" height="1" fill="${c.line}"/>${small(person.x + 16, y + 21, label)}<text x="${person.x + person.w - 16}" y="${y + 21}" font-size="13.5" font-weight="700" text-anchor="end" fill="${c.text}">${value}</text>`;
	})}${handles.map(([x, y]) => html`<rect x="${x! - 4}" y="${y! - 4}" width="8" height="8" fill="${c.node}" stroke="${c.blue}" stroke-width="2"/>`)}`;
	// It clicks the box, which starts a round, then wanders in the free space below. Its name must not reach the next boxes.
	const roam = Math.round(Math.max(0, Math.min(150, 320 - 76 - long)));
	const cursor = html`<circle class="click" cx="64" cy="292" r="15" fill="none" stroke="${c.blue}" stroke-width="2.5"/><g class="cursor"><path class="press" d="M58 300l5 18 4.5-7 8-2z" fill="${c.blue}" stroke="${c.bg}" stroke-width="1.5" stroke-linejoin="round"/><rect x="76" y="313" width="${long.toFixed(1)}" height="24" rx="12" fill="${c.blue}"/><text x="${(76 + long / 2).toFixed(1)}" y="329.5" font-size="12.5" font-weight="600" text-anchor="middle" fill="${dark ? "#0c1220" : "#ffffff"}">${tag}</text></g>`;
	const brand = html`${sign(ICONS.code!, 27, 24, 0.75, c.blue)}<text x="52" y="38" font-size="13.5" font-weight="700" fill="${c.text}">TopContributor</text>`;

	const months = monthsOf(user.days).slice(-12);
	const most = Math.max(0, ...months.map(({ count }) => count));
	const top = most > 0 ? months.findLastIndex(({ count }) => count === most) : -1;
	const step = (past.w - 28) / Math.max(1, months.length);
	const base = past.y + past.h - 26;
	const chart = months.map(({ label, count }, i) => {
		const x = past.x + 14 + i * step;
		const high = count > 0 ? Math.max(4, (count / most) * 62) : 3;
		return html`<rect ${count > 0 && i !== top ? raw(`class="bar" style="animation-delay:${(1 + i * 0.1).toFixed(1)}s" `) : ""}x="${(x + 2.5).toFixed(1)}" y="${(base - high).toFixed(1)}" width="${(step - 5).toFixed(1)}" height="${high.toFixed(1)}" rx="${Math.min(3, high / 2)}" fill="${count > 0 ? c.green : c.soft}" fill-opacity="${count > 0 && i !== top ? 0.45 : 1}"/><text x="${(x + step / 2).toFixed(1)}" y="${base + 15}" font-size="11" font-weight="500" text-anchor="middle" fill="${c.muted}">${label[0]}</text>`;
	});
	const made = html`${node(past, c.green, "commit", "Past year")}${large(past.x + past.w - 14, past.y + 31, number(year.count), 100, 21, "end")}${chart}`;
	const sum = html`${node(all, c.green, "globe", "In total")}${large(all.x + 46, all.y + 54, number(total.count), 160, 21)}`;
	const flame = html`${node(row, c.amber, "flame", "Current streak")}${large(row.x + 46, row.y + 54, plural(streak, "day"), 90, 21)}${small(row.x + row.w - 14, row.y + 53, `Best: ${number(longestStreak(counts))}`, c.muted, "end")}`;

	// A rank without contributions is the last one, which says nothing.
	const first = html`${node(world, c.violet, "crown", "Worldwide")}${active && html`<text x="${world.x + world.w - 14}" y="${world.y + 28.5}" font-size="12.5" font-weight="700" text-anchor="end" fill="${c.violet}">${shareOf(year.rank, user.tracked)}</text>`}${large(world.x + 14, world.y + 74, `#${number(year.rank)}`, 122, 32)}${small(world.x + world.w - 14, world.y + 73, `of ${number(user.tracked)}`, c.muted, "end")}`;
	const home = place && user.country_rank
		? html`${node(near, c.violet, "pin", clip(place, 23))}${large(near.x + 46, near.y + 54, `#${number(user.country_rank)}`, 90, 21)}${small(near.x + near.w - 14, near.y + 53, `of ${number(user.country_tracked)}`, c.muted, "end")}`
		: html`${node(near, c.violet, "joined", "Active days")}${large(near.x + 46, near.y + 54, number(counts.filter(Boolean).length), 60, 21)}${small(near.x + near.w - 14, near.y + 53, "in the past year", c.muted, "end")}`;

	const best = bestOf(badges, badges.length);
	const perRow = Math.max(5, Math.ceil(best.length / 2));
	const apart = (prizes.w - 28) / perRow;
	const medals = html`${node(prizes, c.pink, "star", "Achievements")}<text x="${prizes.x + prizes.w - 14}" y="${prizes.y + 29}" font-size="15" font-weight="700" text-anchor="end" fill="${c.text}">${number(best.length)}</text>${best.map((badge, i) => {
		const [x, y] = [prizes.x + 14 + (i % perRow) * apart + apart / 2, prizes.y + (best.length > perRow ? 59 : 75) + Math.floor(i / perRow) * 35];
		const [metal, deep] = METALS[badge.metal] ?? METALS.bronze!;
		return html`<g class="medal" style="animation-delay:${(3.5 + i * 0.1).toFixed(1)}s"><circle cx="${x.toFixed(1)}" cy="${y}" r="14" fill="${metal}"/>${sign(ICONS[badge.icon] ?? ICONS.star!, Number((x - 7.2).toFixed(1)), y - 7.2, 0.6, deep)}</g>`;
	})}${!best.length && small(prizes.x + prizes.w / 2, prizes.y + 79, "The first one is still to come", c.muted, "middle")}`;

	const label = `${name} on TopContributor: rank ${number(year.rank)} of ${number(user.tracked)}${place && user.country_rank ? `, #${number(user.country_rank)} in ${place}` : ""}, ${plural(year.count, "contribution")} in the past year, ${number(streak)}-day streak, ${plural(badges.length, "achievement")}`;
	// One round takes 6 seconds: from the click to the boxes in the middle, which work, then on to the ranks and achievements. What moves lies on top of
	// the card and can't be seen at rest, so a viewer without animation shows all of it.
	const motion = `.pulse, .busy, .click { opacity: 0; } .pulse { stroke-dasharray: 11 200; } .busy { stroke-dasharray: 22 78; } .medal, .click { transform-box: fill-box; transform-origin: center; } .press { transform-origin: 58px 300px; }
@keyframes pulse { 0% { opacity: 1; stroke-dashoffset: 0; } 16% { opacity: 1; stroke-dashoffset: -89; } 18%, 100% { opacity: 0; stroke-dashoffset: -89; } }
@keyframes busy { 0%, 30%, 100% { opacity: 0; } 4%, 24% { opacity: 1; } 0% { stroke-dashoffset: 0; } 30%, 100% { stroke-dashoffset: -200; } }
@keyframes bar { 5% { fill-opacity: 1; } 14% { fill-opacity: 0.45; } } @keyframes medal { 4% { transform: scale(1.18); } 9% { transform: scale(1); } }
@keyframes cursor { 0%, 5%, 93%, 100% { transform: translate(6px, -8px); } 22%, 34% { transform: translate(${roam}px, 3px); } 52%, 64% { transform: translate(${Math.round(roam * 0.45)}px, 12px); } }
@keyframes press { 0%, 100% { transform: scale(0.75); } 4%, 96% { transform: scale(1); } } @keyframes click { 0% { opacity: 1; transform: scale(0.2); } 9%, 100% { opacity: 0; transform: scale(1); } }
.cursor { animation: cursor 6s ease-in-out infinite; } .press { animation: press 6s ease-out infinite; } .click { animation: click 6s ease-out infinite; }
.pulse { animation: pulse 6s linear infinite; } .busy { animation: busy 6s linear infinite; } .bar { animation: bar 6s ease-out infinite; } .medal { animation: medal 6s ease-out infinite; }
@media (prefers-reduced-motion: reduce) { .pulse, .busy, .bar, .medal, .cursor, .press, .click { animation: none; } }`;
	return String(await html`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${label}"><title>${label}</title><style>${raw(`text { font-family: ${FONT}; } ${motion}`)}</style><defs><pattern id="dots" width="16" height="16" patternUnits="userSpaceOnUse"><circle cx="8" cy="8" r="1.1" fill="${c.dot}"/></pattern><clipPath id="face"><circle cx="${face.x}" cy="${face.y}" r="${face.r}"/></clipPath><clipPath id="about"><rect x="${person.x + 8}" y="${person.y + 84}" width="${person.w - 16}" height="44"/></clipPath></defs><rect width="${width}" height="${height}" rx="20" fill="${c.bg}"/><rect width="${width}" height="${height}" rx="20" fill="url(#dots)"/><rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="19.5" fill="none" stroke="${c.line}"/>${edges}${brand}${who}${made}${sum}${flame}${first}${home}${medals}${work}${ends}${cursor}</svg>`);
}

/** A smooth line through all points, to go on after an "M" or "L" to the first. */
const smooth = (points: [number, number][]) =>
	points.slice(1).map(([x, y], i) => {
		const [[ax, ay], [bx, by], [dx, dy]] = [points[i - 1] ?? points[i]!, points[i]!, points[i + 2] ?? [x, y]];
		return `C${[bx + (x - ax) / 6, by + (y - ay) / 6, x - (dx - bx) / 6, y - (dy - by) / 6, x, y].map((value) => value.toFixed(1)).join(" ")}`;
	}).join("");

/** The big card without a box: the past year is a river that starts at the photo, and is wider in the weeks with more contributions. */
async function flowCard(user: UserDetail, theme: Theme): Promise<string> {
	const dark = theme === "dark";
	const c = dark
		? { bg: ["#0c1324", "#101a33"], text: "#ffffff", muted: "#a8b3cc", accent: "#5fe0d0", line: "#ffffff", pill: "#0c1324", streams: [["#0f8f8a", "#5b46c9"], ["#17b8a6", "#7a5cf0"], ["#2b9df0", "#b35cf0"], ["#5fd4f5", "#f07ab8"]] }
		: { bg: ["#f4f9ff", "#fdf5fb"], text: "#141a2b", muted: "#56607a", accent: "#0b7a75", line: "#ffffff", pill: "#ffffff", streams: [["#a5e8de", "#cdbffa"], ["#6fd8cc", "#ac96f7"], ["#4fb4f5", "#c583f3"], ["#2f8fe8", "#ee6fae"]] };
	const { width, height } = FLOW.size;
	const { name, place, badges, crown, streak } = userView(user);
	const of = (period: string) => user.periods.find((one) => one.period === period) ?? { count: 0, rank: 0 };
	const [year, total] = [of("1y"), of("total")];
	const { start, counts } = user.days;
	const photo = await photoOf(user.avatar_url);
	const [left, right] = [36, width - 36];
	const small = (x: number, y: number, text: unknown, color = c.muted, anchor = "start") => html`<text x="${x}" y="${y}" font-size="13" font-weight="500" text-anchor="${anchor}" fill="${color}">${text}</text>`;

	const weeks = weeksToNow(user.days);
	const most = Math.max(0, ...weeks.map(({ count }) => count));
	const top = most > 0 ? weeks.findLastIndex(({ count }) => count === most) : -1;
	const xOf = (i: number) => (i / Math.max(1, weeks.length - 1)) * width;
	const middleOf = (x: number) => 204 + 10 * Math.sin(x / 95 + 0.6);
	// Half as wide as the river. Each week is softened by the ones beside it, and an empty one is still a stream.
	const banks = (weeks.length > 1 ? weeks : [{ count: 0 }, { count: 0 }]).map(({ count }, i, all) => {
		const [before, after] = [all[i - 1]?.count ?? count, all[i + 1]?.count ?? count];
		return 6 + ((before + 2 * count + after) / 4 / Math.max(1, most)) * 32;
	});
	const points = banks.map((half, i) => ({ x: (i / (banks.length - 1)) * width, half }));
	/** A line along the river: -1 is its upper bank and 1 its lower one. */
	const along = (share: number, phase: number) => points.map(({ x, half }): [number, number] => [x, middleOf(x) + half * share + half * 0.14 * Math.sin(x / 48 + phase)]);
	const at = (points: [number, number][]) => `${points[0]![0].toFixed(1)} ${points[0]![1].toFixed(1)}${smooth(points)}`;
	const low = along(1, 0).reverse();
	// Each stream covers the lower part of the one before it, so there is no gap between two.
	const river = [-1, -0.42, 0.1, 0.58].map((share, i) => html`<path d="M${at(along(share, i * 1.7))}L${at(low)}Z" fill="url(#stream${i})"/>`);
	const shine = [-0.7, -0.15, 0.36, 0.8].map((share, i) => html`<path d="M${at(along(share, i * 2.3 + 1))}" fill="none" stroke="${c.line}" stroke-opacity="${dark ? 0.28 : 0.55}" stroke-width="1.2"/>`);
	// Light that the river carries along, on the same lines as the shine. Two pieces on each, and as a round of the dashes is as long as the line, there is no jump.
	const current = [-0.7, -0.15, 0.36, 0.8].map((share, i) => html`<path class="run" style="animation-duration:${[9, 7, 8, 10][i]}s;animation-delay:-${i * 1.3}s" d="M${at(along(share, i * 2.3 + 1))}" pathLength="100" fill="none" stroke="${c.line}" stroke-opacity="${dark ? 0.75 : 0.95}" stroke-width="2.4" stroke-linecap="round" stroke-dasharray="7 26.33 3 63.67"/>`);

	const face = { x: 84, y: 82, r: 44 };
	// It widens on its way down, and ends in the middle of the river.
	const mouth = [250, 200, 150, 100, 50, 0].map((x): [number, number] => [x, middleOf(x)]);
	const source = html`<path d="M68 120C70 158 48 184 0 ${(middleOf(0) - 3).toFixed(1)}L${at([...mouth].reverse())}C176 198 102 176 100 120Z" fill="url(#source)"/>`;
	const loud = clip(name, 26);
	const about = linesOf(user.bio?.trim() || `On GitHub since ${new Date(user.joined_at).getUTCFullYear()}`, 66, 2);
	const person = html`<circle cx="${face.x}" cy="${face.y}" r="${face.r + 8}" fill="url(#source)"/>${faceOf(name, photo, crown, face.x, face.y, face.r, THEMES[theme])}<text x="152" y="66" font-size="${Math.min(30, Math.floor(390 / [...loud].length / 0.56))}" font-weight="700" letter-spacing="-0.4" fill="${c.text}">${loud}</text>${small(152, 89, clip([`@${user.login}`, place].filter(Boolean).join(" · "), 54))}<g clip-path="url(#about)">${about.map((line, i) => small(152, 116 + i * 19, line, c.text))}</g>`;

	// A rank without contributions is the last one, which says nothing.
	const rank = `#${number(year.rank)}`;
	const world = html`${small(right, 42, "Worldwide", c.muted, "end")}<text x="${right}" y="96" font-size="${Math.min(58, Math.floor(210 / rank.length / 0.6))}" font-weight="700" letter-spacing="-1.5" text-anchor="end" fill="${c.text}">${rank}</text>${small(right, 121, `of ${number(user.tracked)}${year.count > 0 ? ` · ${shareOf(year.rank, user.tracked)}` : ""}`, c.muted, "end")}`;

	const crest = top >= 0 && (() => {
		const [x, note] = [xOf(top), `Best week: ${number(most)}`];
		const long = note.length * 7.2 + 24;
		const from = Math.min(right - long, Math.max(left, x - long / 2));
		const y = middleOf(x);
		return html`<rect x="${from.toFixed(1)}" y="${(y - 13).toFixed(1)}" width="${long.toFixed(1)}" height="26" rx="13" fill="${c.pill}" fill-opacity="0.92"/><text x="${(from + long / 2).toFixed(1)}" y="${(y + 4.5).toFixed(1)}" font-size="13" font-weight="600" text-anchor="middle" fill="${c.text}">${note}</text>`;
	})();
	// The months where they start, along the river.
	const nameOf = (end: number) => new Date(Date.parse(start) + (end - 1) * 86_400_000).toLocaleDateString("en", { month: "short", timeZone: "UTC" });
	const months = weeks.map(({ end }, i) => ({ month: nameOf(end), x: xOf(i) })).filter(({ month }, i, all) => i > 0 && month !== all[i - 1]!.month).filter(({ x }) => x > 24 && x < width - 24);
	const calendar = months.map(({ month, x }) => html`<text x="${x.toFixed(1)}" y="282" font-size="11.5" font-weight="500" text-anchor="middle" fill="${c.muted}">${month}</text>`);

	const facts: [string, string][] = [
		place && user.country_rank ? [clip(place, 15), `#${number(user.country_rank)}`] : ["Active days", number(counts.filter(Boolean).length)],
		["Past year", number(year.count)],
		["In total", number(total.count)],
		["Streak", plural(streak, "day")],
	];
	const numbers = facts.map(([label, value], i) => html`${small(left + i * 122, 313, label)}<text x="${left + i * 122}" y="338" font-size="${Math.min(22, Math.floor(108 / value.length / 0.58))}" font-weight="700" letter-spacing="-0.3" fill="${i ? c.text : c.accent}">${value}</text>`);

	// Drops that float beside each other, up and down.
	const best = bestOf(badges, badges.length);
	const apart = Math.min(31, 290 / Math.max(1, best.length));
	const drops = best.length
		? best.map((badge, i) => {
			const [x, y] = [right - 14 - (best.length - 1 - i) * apart, 303 + 3 * Math.sin(i * 1.1)];
			const [metal, deep, pale] = METALS[badge.metal] ?? METALS.bronze!;
			return html`<g class="drop" style="animation-delay:-${((i * 0.55) % 3.5).toFixed(2)}s"><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="13.5" fill="${metal}"/><path d="M${(x - 9).toFixed(1)} ${(y - 3).toFixed(1)}a9.5 9.5 0 0 1 6-6" fill="none" stroke="${pale}" stroke-width="2" stroke-linecap="round"/>${sign(ICONS[badge.icon] ?? ICONS.star!, Number((x - 6.6).toFixed(1)), Number((y - 6.6).toFixed(1)), 0.55, deep)}</g>`;
		})
		: small(right, 313, "No achievements yet", c.muted, "end");
	const brand = html`${sign(ICONS.code!, right - 121, 326, 0.7, c.accent)}<text x="${right}" y="339" font-size="13" font-weight="600" text-anchor="end" fill="${c.text}">TopContributor</text>`;

	// The river runs on without an end, and the drops float on waves. Its shape stays, as it says how much each week had.
	const motion = `.run { opacity: 0; }
.run { animation: run 8s linear infinite; } .drop { animation: drop 3.5s ease-in-out infinite; }
@keyframes run { from { opacity: 1; stroke-dashoffset: 100; } to { opacity: 1; stroke-dashoffset: 0; } }
@keyframes drop { 25% { transform: translateY(-3px); } 75% { transform: translateY(3px); } }
@media (prefers-reduced-motion: reduce) { * { animation: none !important; } }`;

	const label = `${name} on TopContributor: rank ${number(year.rank)} of ${number(user.tracked)}${place && user.country_rank ? `, #${number(user.country_rank)} in ${place}` : ""}, ${plural(year.count, "contribution")} in the past year${most > 0 ? `, ${number(most)} in the best week` : ""}, ${number(streak)}-day streak, ${plural(badges.length, "achievement")}`;
	return String(await html`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${label}"><title>${label}</title><style>${raw(`text { font-family: ${FONT}; } ${motion}`)}</style><defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${c.bg[0]}"/><stop offset="1" stop-color="${c.bg[1]}"/></linearGradient>${c.streams.map(([from, to], i) => html`<linearGradient id="stream${i}" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${width}" y2="0"><stop stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient>`)}<linearGradient id="source" gradientUnits="userSpaceOnUse" x1="0" y1="40" x2="0" y2="220"><stop stop-color="${c.streams[3]![0]}"/><stop offset="1" stop-color="${c.streams[0]![0]}"/></linearGradient><clipPath id="face"><circle cx="${face.x}" cy="${face.y}" r="${face.r}"/></clipPath><clipPath id="about"><rect x="150" y="98" width="450" height="46"/></clipPath><clipPath id="card"><rect width="${width}" height="${height}" rx="28"/></clipPath></defs><g clip-path="url(#card)"><rect width="${width}" height="${height}" fill="url(#bg)"/>${source}${river}${shine}${current}</g>${person}${world}${crest}${calendar}${numbers}${drops}${brand}</svg>`);
}

/** The big card as an isometric city: a building for each week of the past year, and a tree for each one without contributions. */
async function isometricCard(user: UserDetail, theme: Theme): Promise<string> {
	const dark = theme === "dark";
	/** The left, right and top of a block. */
	type Sides = [left: string, right: string, top: string];
	const c: { bg: [string, string]; text: string; muted: string; accent: string; slab: Sides; plot: string; window: string; tree: Sides; rows: Sides[]; best: Sides } = dark
		? { bg: ["#1b2140", "#0e1122"], text: "#ffffff", muted: "#aab2d0", accent: "#ffc53d", slab: ["#232a4d", "#2d3562", "#3a4478"], plot: "#46518c", window: "#ffe39a", tree: ["#1d6b4c", "#268a61", "#35ad7b"], rows: [["#146a78", "#1b8b9c", "#33b8c9"], ["#2450a8", "#2f68d6", "#5b91f5"], ["#4b38a8", "#6249d4", "#8d76f5"], ["#8a2f7c", "#b23f9f", "#de6cca"]], best: ["#c77a08", "#f0a01f", "#ffcf5c"] }
		: { bg: ["#ffffff", "#dfe8f8"], text: "#171c33", muted: "#555f7e", accent: "#a65a00", slab: ["#b3c0dc", "#c8d3ea", "#eef3fc"], plot: "#dbe4f5", window: "#ffffff", tree: ["#2f9463", "#3fb37a", "#6bd49d"], rows: [["#17899b", "#27acbf", "#7bdce8"], ["#2d62cf", "#4681f0", "#94b9ff"], ["#5d45cc", "#7a62ea", "#b7a7ff"], ["#a83a95", "#cf57ba", "#f4a4e4"]], best: ["#d98207", "#f7a823", "#ffd97a"] };
	const { width, height } = ISOMETRIC.size;
	const { name, place, badges, crown, streak } = userView(user);
	const of = (period: string) => user.periods.find((one) => one.period === period) ?? { count: 0, rank: 0 };
	const [year, total] = [of("1y"), of("total")];
	const { counts } = user.days;
	const photo = await photoOf(user.avatar_url);
	const [left, right] = [32, width - 32];
	const across = Math.cos(Math.PI / 6);
	const f = (value: number) => value.toFixed(1);
	const small = (x: number, y: number, text: unknown, color = c.muted, anchor = "start") => html`<text x="${x}" y="${y}" font-size="13" font-weight="500" text-anchor="${anchor}" fill="${color}">${text}</text>`;

	/** A block from its lowest corner, the one in front: `w` goes back to the left, `d` back to the right. */
	const block = (x: number, y: number, w: number, d: number, h: number, [one, two, top]: Sides) => {
		const [wx, wy, dx, dy] = [w * across, w / 2, d * across, d / 2].map(f);
		return html`<path d="M${f(x)} ${f(y)}l-${wx} -${wy}v-${f(h)}l${wx} ${wy}z" fill="${one}"/><path d="M${f(x)} ${f(y)}l${dx} -${dy}v-${f(h)}l-${dx} ${dy}z" fill="${two}"/><path d="M${f(x)} ${f(y - h)}l-${wx} -${wy}l${dx} -${dy}l${wx} ${wy}z" fill="${top}"/>`;
	};

	// 4 streets of 13 weeks. The first week is at the back, and each street goes to the right and down.
	const [long, deep, cell] = [13, 4, 26.5];
	const ground = { x: 528, y: 120 };
	const spot = (u: number, v: number): [number, number] => [ground.x + (u - v) * cell * across, ground.y + ((u + v) * cell) / 2];
	const weeks = weeksToNow(user.days);
	const most = Math.max(0, ...weeks.map(({ count }) => count));
	const top = most > 0 ? weeks.findLastIndex(({ count }) => count === most) : -1;
	const plots = Array.from({ length: long * deep }, (_, i) => ({ u: i % long, v: Math.floor(i / long), week: i - (long * deep - weeks.length) }));
	const [front, edge] = [spot(long + 0.3, deep + 0.3), 0.6 * cell];
	const slab = block(front[0], front[1] + 14, long * cell + edge, deep * cell + edge, 14, c.slab);
	const flat = (u: number, v: number, inset: number) => [[u + inset, v + inset], [u + 1 - inset, v + inset], [u + 1 - inset, v + 1 - inset], [u + inset, v + 1 - inset]].map(([a, b]) => spot(a!, b!).map(f).join(" ")).join("L");
	const streets = html`<path d="${plots.map(({ u, v }) => `M${flat(u, v, 0.07)}Z`).join("")}" fill="${c.plot}"/>`;
	// The ones at the back first.
	const city = [...plots].sort((a, b) => a.u + a.v - b.u - b.v).map(({ u, v, week }) => {
		const count = weeks[week]?.count ?? 0;
		if (!count) {
			const [x, y] = spot(u + 0.5, v + 0.5);
			return html`<path d="M${f(x)} ${f(y)}v-6" stroke="#8a5a3a" stroke-width="2.5"/><g class="tree" style="transform-origin:${f(x)}px ${f(y - 3.5)}px;animation-delay:-${(((u + 2 * v) % 10) * 0.4).toFixed(1)}s"><path d="M${f(x)} ${f(y - 21)}L${f(x - 6.5)} ${f(y - 6)}Q${f(x - 3)} ${f(y - 3.5)} ${f(x)} ${f(y - 3.5)}Z" fill="${c.tree[0]}"/><path d="M${f(x)} ${f(y - 21)}L${f(x + 6.5)} ${f(y - 6)}Q${f(x + 3)} ${f(y - 3.5)} ${f(x)} ${f(y - 3.5)}Z" fill="${c.tree[2]}"/></g>`;
		}
		const [x, y] = spot(u + 0.86, v + 0.86);
		const [side, high] = [0.72 * cell, 6 + (count / most) * 72];
		// Each dash is a window. The lights go out and on again, in another building each time.
		const lights = high > 16 && html`<path class="lights" style="animation-delay:-${((week * 37) % 90) / 10}s" d="${[-0.7, -0.32, 0.32, 0.7].map((at) => `M${f(x + at * side * across)} ${f(y - (Math.abs(at) * side) / 2 - high + 5)}v${f(high - 9)}`).join("")}" stroke="${c.window}" stroke-opacity="${dark ? 0.75 : 0.6}" stroke-width="2.6" stroke-dasharray="3.5 4.5"/>`;
		const flag = week === top && html`<path d="M${f(x)} ${f(y - high - side / 2)}v-24" stroke="${c.text}" stroke-width="1.8"/><path class="flag" style="transform-origin:${f(x + 0.9)}px ${f(y - high - side / 2 - 19.5)}px" d="M${f(x + 0.9)} ${f(y - high - side / 2 - 24)}l13 4.5-13 4.5z" fill="#f0476a"/>`;
		return html`${block(x, y, side, side, high, week === top ? c.best : c.rows[v]!)}${lights}${flag}`;
	});
	const legend = html`${small(384, 306, "A building for each week")}${top >= 0 ? html`<text x="384" y="325" font-size="13" font-weight="700" fill="${c.accent}">Best: ${number(most)}</text>` : small(384, 325, "None built yet")}`;

	// The photo is on a standing panel.
	const size = 92;
	const wide = size * across;
	const face = html`${block(left + wide, 176, size, 14, size + 0.5, [c.rows[1]![0], c.rows[1]![1], c.rows[1]![2]])}<g transform="matrix(${across.toFixed(4)} .5 0 1 ${left} ${f(176 - size / 2 - size)})">${
		photo
			? html`<image href="${photo}" x="4" y="4" width="${size - 8}" height="${size - 8}" preserveAspectRatio="xMidYMid slice"/>`
			: html`<rect x="4" y="4" width="${size - 8}" height="${size - 8}" fill="${c.rows[2]![1]}"/><text x="${size / 2}" y="${size / 2 + 18}" text-anchor="middle" font-size="52" font-weight="800" fill="#ffffff">${[...name][0]?.toUpperCase() ?? "?"}</text>`
	}</g>${crown && crownOn(left + 15, 89, 46, crown)}`;
	const loud = clip(name, 24);
	const about = linesOf(user.bio?.trim() || `On GitHub since ${new Date(user.joined_at).getUTCFullYear()}`, 40, 3);
	const person = html`<text x="148" y="62" font-size="${Math.min(29, Math.floor(320 / [...loud].length / 0.56))}" font-weight="700" letter-spacing="-0.4" fill="${c.text}">${loud}</text>${small(148, 84, clip(place ? `@${user.login} · ${place}` : `@${user.login}`, 40))}<g clip-path="url(#about)">${about.map((line, i) => small(148, 112 + i * 18, line, c.text))}</g>`;

	// A rank without contributions is the last one, which says nothing.
	const rank = `#${number(year.rank)}`;
	const world = html`${small(right, 44, "Worldwide", c.muted, "end")}<text x="${right}" y="92" font-size="${Math.min(52, Math.floor(200 / rank.length / 0.6))}" font-weight="800" letter-spacing="-1.2" text-anchor="end" fill="${c.text}">${rank}</text>${small(right, 115, `of ${number(user.tracked)}${year.count > 0 ? ` · ${shareOf(year.rank, user.tracked)}` : ""}`, c.muted, "end")}`;

	const facts: [string, string, Sides][] = [
		place && user.country_rank ? [clip(place, 17), `#${number(user.country_rank)}`, c.rows[0]!] : ["Active days", number(counts.filter(Boolean).length), c.rows[0]!],
		["Past year", number(year.count), c.rows[1]!],
		["Current streak", plural(streak, "day"), c.best],
		["In total", number(total.count), c.rows[2]!],
	];
	const numbers = facts.map(([label, value, sides], i) => {
		const [x, y] = [left + (i % 2) * 168, 226 + Math.floor(i / 2) * 50];
		return html`<g class="cube" style="animation-delay:${(i * 0.2).toFixed(1)}s">${block(x + 14, y + 16, 16, 16, 16, sides)}</g>${small(x + 40, y - 2, label)}<text x="${x + 40}" y="${y + 20}" font-size="${Math.min(20, Math.floor(118 / value.length / 0.58))}" font-weight="700" fill="${c.text}">${value}</text>`;
	});

	// A cube seen from its corner is a hexagon, with room for a sign.
	const best = bestOf(badges, badges.length);
	const apart = Math.min(33, 330 / Math.max(1, best.length));
	const cubes = best.map((badge, i) => {
		const x = left + 14.5 + i * apart;
		const [metal, shade, pale] = METALS[badge.metal] ?? METALS.bronze!;
		return html`<g class="cube" style="animation-delay:${(1 + i * 0.16).toFixed(2)}s">${block(x, 364, 17, 17, 17, [metal, metal, pale])}<path d="M${f(x)} 364v-17l${f(17 * across)} -8.5v17z" fill="${shade}" fill-opacity="0.28"/>${sign(ICONS[badge.icon] ?? ICONS.star!, Number((x - 6.6).toFixed(1)), 341, 0.55, "#2a1a3a")}</g>`;
	});
	const foot = html`${cubes}${small(left, 388, best.length ? plural(best.length, "achievement") : "No achievements yet")}${sign(ICONS.code!, right - 121, 375, 0.7, c.accent)}<text x="${right}" y="388" font-size="13" font-weight="600" text-anchor="end" fill="${c.text}">TopContributor</text>`;

	// A small city that lives: lights, trees in the wind, a flag on the highest building, and cubes that hop.
	const motion = `.lights { animation: lights 9s step-end infinite; } .tree { animation: tree 4s ease-in-out infinite; } .flag { animation: flag 1.6s ease-in-out infinite; } .cube { animation: cube 7s ease-in-out infinite; }
@keyframes lights { 0% { opacity: 1; } 55% { opacity: 0.25; } 75%, 100% { opacity: 1; } }
@keyframes tree { 25% { transform: rotate(4deg); } 75% { transform: rotate(-4deg); } }
@keyframes flag { 25% { transform: scale(0.82, 1.12); } 50% { transform: scale(1.04, 0.92); } 75% { transform: scale(0.9, 1.06); } }
@keyframes cube { 4% { transform: translateY(-5px); } 8% { transform: translateY(0); } }
@media (prefers-reduced-motion: reduce) { * { animation: none !important; } }`;

	const label = `${name} on TopContributor: rank ${number(year.rank)} of ${number(user.tracked)}${place && user.country_rank ? `, #${number(user.country_rank)} in ${place}` : ""}, ${plural(year.count, "contribution")} in the past year${most > 0 ? `, ${number(most)} in the best week` : ""}, ${number(streak)}-day streak, ${plural(badges.length, "achievement")}`;
	return String(await html`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${label}"><title>${label}</title><style>${raw(`text { font-family: ${FONT}; } ${motion}`)}</style><defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${c.bg[0]}"/><stop offset="1" stop-color="${c.bg[1]}"/></linearGradient><clipPath id="about"><rect x="146" y="94" width="284" height="62"/></clipPath></defs><rect width="${width}" height="${height}" rx="24" fill="url(#bg)"/>${slab}${streets}${city}${legend}${face}${person}${world}${numbers}${foot}</svg>`);
}

/** The big card in another layout: who it is on the left, and their past year as a graph on the right. */
async function activityCard(user: UserDetail, theme: Theme): Promise<string> {
	const t = THEMES[theme];
	const { width, height } = ACTIVITY.size;
	const { name, place, badges, crown, streak } = userView(user);
	const of = (period: string) => user.periods.find((one) => one.period === period) ?? { count: 0, rank: 0 };
	const [year, total] = [of("1y"), of("total")];
	const photo = await photoOf(user.avatar_url);

	const side = 236;
	const middle = side / 2;
	// With more than 5 achievements, they are on two lines, and the rest moves up to make room.
	const two = badges.length > 5;
	const face = two ? { y: 60, r: 36 } : { y: 74, r: 42 };
	const at = two ? { name: 126, login: 146, place: 164, medals: 177, count: 264 } : { name: 148, login: 170, place: 189, medals: 204, count: 254 };
	const perLine = two ? Math.ceil(badges.length / 2) : badges.length;
	const step = 36;
	const medals = bestOf(badges, badges.length).map((badge, i, all) => {
		const [metal, deep, pale] = METALS[badge.metal] ?? METALS.bronze!;
		const line = Math.floor(i / perLine);
		const inLine = Math.min(perLine, all.length - line * perLine);
		const x = middle - (inLine * step - 8) / 2 + (i % perLine) * step;
		const y = at.medals + line * 36;
		return html`<defs><linearGradient id="m${i}" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${pale}"/><stop offset="0.45" stop-color="${metal}"/><stop offset="1" stop-color="${deep}"/></linearGradient></defs><g class="medal" style="animation-delay:${(4 + i * 0.12).toFixed(2)}s"><polygon points="${hexagon(x, y, 28, 31)}" fill="url(#m${i})"/><polygon points="${hexagon(x + 2.8, y + 3.1, 22.4, 24.8)}" fill="${deep}"/>${sign(ICONS[badge.icon] ?? ICONS.star!, x + 7, y + 8.5, 0.58, "#ffffff")}</g>`;
	});
	const person = html`<rect width="${side}" height="${height}" fill="${t.tile}"/><rect x="${side}" width="1" height="${height}" fill="${t.line}"/>${faceOf(name, photo, crown, middle, face.y, face.r, t)}<g text-anchor="middle"><text x="${middle}" y="${at.name}" font-size="20" font-weight="700" fill="${t.text}">${clip(name, 18)}</text><text x="${middle}" y="${at.login}" font-size="13.5" fill="${t.muted}">@${clip(user.login, 26)}</text>${place && html`<text x="${middle}" y="${at.place}" font-size="13.5" fill="${t.muted}">${clip(place, 26)}</text>`}${badges.length > 0 && html`<text x="${middle}" y="${at.count}" font-size="12.5" fill="${t.muted}">${plural(badges.length, "achievement")}</text>`}</g>${medals}<g transform="translate(${middle - 60} ${height - (two ? 34 : 38)})">${sign(ICONS.code!, 0, 0, 0.75, t.accent)}<text x="24" y="14" font-size="13" font-weight="600" fill="${t.muted}">TopContributor</text></g>`;

	const [left, right] = [side + 30, width - 30];
	// A rank without contributions is the last one, which says nothing.
	const share = (rank: number, all: number) => (year.count > 0 ? `${shareOf(rank, all)} of ${number(all)}` : `Of ${plural(all, "user")}`);
	const numbers: [string, string, string][] = [
		["Worldwide", `#${number(year.rank)}`, share(year.rank, user.tracked)],
		...(place && user.country_rank ? [[clip(place, 16), `#${number(user.country_rank)}`, share(user.country_rank, user.country_tracked)] as [string, string, string]] : []),
		["Past year", number(year.count), `${number(total.count)} in total`],
		["Current streak", plural(streak, "day"), `Longest: ${plural(longestStreak(user.days.counts), "day")}`],
	];
	const wide = (right - left) / numbers.length;
	const top = numbers.map(([label, value, note], i) => {
		const x = left + i * wide + (i && 18);
		return html`${i > 0 && html`<rect x="${left + i * wide}" y="32" width="1" height="66" fill="${t.line}"/>`}<text x="${x}" y="43" font-size="13" fill="${t.muted}">${label}</text><text x="${x}" y="74" font-size="26" font-weight="700" fill="${i === 0 ? t.accent : t.text}">${value}</text><text x="${x}" y="96" font-size="12.5" fill="${t.muted}">${note}</text>`;
	});

	const weeks = weeksToNow(user.days);
	const most = Math.max(0, ...weeks.map(({ count }) => count));
	const [high, low] = [166, 268];
	const points = weeks.map(({ count }, i) => ({ x: left + (i / Math.max(1, weeks.length - 1)) * (right - left), y: low - (count / Math.max(1, most)) * (low - high) }));
	const f = (value: number) => value.toFixed(1);
	// Level at every week, so that the line never goes under zero or over the best one.
	const line = points.map(({ x, y }, i) => {
		const before = points[i - 1];
		if (!before) return `M${f(x)} ${f(y)}`;
		const half = f((before.x + x) / 2);
		return `C${half} ${f(before.y)} ${half} ${f(y)} ${f(x)} ${f(y)}`;
	}).join("");
	const peak = most > 0 ? points[weeks.findLastIndex(({ count }) => count === most)] : undefined;
	const monthOf = (end: number) => new Date(Date.parse(user.days.start) + (end - 1) * 86_400_000).toLocaleDateString("en", { month: "short", timeZone: "UTC" });
	// Every other month, where it starts, unless it would run off the card.
	const months = weeks.map(({ end }, i) => ({ name: monthOf(end), x: points[i]!.x })).filter(({ name }, i, all) => i > 0 && name !== all[i - 1]!.name).filter(({ x }, i) => i % 2 === 0 && x < right - 24);
	const graph = html`<text x="${left}" y="138" font-size="13" fill="${t.muted}">Contributions per week</text>${peak && html`<text x="${right}" y="138" font-size="13" text-anchor="end" fill="${t.muted}">Best week: <tspan font-weight="600" fill="${t.text}">${number(most)}</tspan></text>`}<rect x="${left}" y="${low}" width="${right - left}" height="1" fill="${t.line}"/>${points.length > 1 && html`<path d="${line}L${f(right)} ${low}L${f(left)} ${low}Z" fill="url(#area)"/><path d="${line}" fill="none" stroke="${t.accent}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>`}${peak && html`<path class="run" d="${line}" pathLength="100" fill="none" stroke="${t.text}" stroke-width="2.5" stroke-linecap="round" stroke-dasharray="5 200" stroke-dashoffset="5"/><circle class="ping" style="animation-delay:${((4 * (peak.x - left)) / (right - left)).toFixed(2)}s" cx="${f(peak.x)}" cy="${f(peak.y)}" r="6" fill="none" stroke="${t.accent}" stroke-width="2"/><circle cx="${f(peak.x)}" cy="${f(peak.y)}" r="5" fill="${t.accent}" stroke="${t.bg}" stroke-width="2.5"/>`}${months.map(({ name, x }) => html`<text x="${f(x)}" y="291" font-size="12" fill="${t.muted}">${name}</text>`)}`;

	// A light runs through the year, the best week answers as it comes by, and the achievements follow. None of it shows at rest.
	const motion = `.run, .ping { opacity: 0; } .ping, .medal { transform-box: fill-box; transform-origin: center; }
.run { animation: run 7s linear infinite; } .ping { animation: ping 7s ease-out infinite; } .medal { animation: medal 7s ease-in-out infinite; }
@keyframes run { 0% { opacity: 0; stroke-dashoffset: 5; } 3% { opacity: 1; } 54% { opacity: 1; } 57%, 100% { opacity: 0; stroke-dashoffset: -100; } }
@keyframes ping { 0% { opacity: 1; transform: scale(1); } 20%, 100% { opacity: 0; transform: scale(3.6); } }
@keyframes medal { 4% { transform: scale(1.14); } 9% { transform: scale(1); } }
@media (prefers-reduced-motion: reduce) { * { animation: none !important; } }`;

	const label = `${name} on TopContributor: rank ${number(year.rank)} of ${number(user.tracked)}${place && user.country_rank ? `, #${number(user.country_rank)} in ${place}` : ""}, ${plural(year.count, "contribution")} in the past year${most > 0 ? `, ${number(most)} in the best week` : ""}, ${number(streak)}-day streak, ${plural(badges.length, "achievement")}`;
	return String(await html`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${label}"><title>${label}</title><style>${raw(`text { font-family: ${FONT}; } ${motion}`)}</style><defs><radialGradient id="glow" cx="0" cy="0" r="0.75"><stop stop-color="${t.glow}" stop-opacity="0.55"/><stop offset="1" stop-color="${t.glow}" stop-opacity="0"/></radialGradient><linearGradient id="area" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${t.accent}" stop-opacity="0.35"/><stop offset="1" stop-color="${t.accent}" stop-opacity="0"/></linearGradient><clipPath id="card"><rect width="${width}" height="${height}" rx="22"/></clipPath><clipPath id="face"><circle cx="${middle}" cy="${face.y}" r="${face.r}"/></clipPath></defs><g clip-path="url(#card)"><rect width="${width}" height="${height}" fill="${t.bg}"/><rect width="${width}" height="${height}" fill="url(#glow)"/>${person}</g><rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="21.5" fill="none" stroke="${t.line}"/>${top}${graph}</svg>`);
}

/** One achievement or number, for people to put where they like. An achievement that they no longer have says so, as a README would show a broken image otherwise. */
export async function smallCard(db: D1Database, login: string, id: string, theme: Theme): Promise<string> {
	const user = await getUser(db, login);
	if (user && id === ALL_PERIODS) return periodsCard(user, theme);
	if (user && id === LANGUAGES) return languagesCard(user, theme);
	if (user && id === LANGUAGE_RINGS) return languageRings(user, theme);
	if (user && id === LANGUAGE_NEON) return languageNeon(user);
	if (user && id === ACTIVITY.id) return activityCard(user, theme);
	if (user && id === PROJECTS.id) return projectsCard(user, theme);
	if (user && id === NEON.id) return neonCard(user);
	if (user && id === CYBERPUNK.id) return cyberpunkCard(user, theme);
	if (user && id === TACTILE.id) return tactileCard(user, theme);
	if (user && id === DESK.id) return deskCard(user, theme);
	if (user && id === GLASS.id) return glassCard(user, theme);
	if (user && id === NEUBRUTALISM.id) return neubrutalismCard(user, theme);
	if (user && id === BLOCKS.id) return blocksCard(user, theme);
	if (user && id === BENTO.id) return bentoCard(user, theme);
	if (user && id === MAGAZINE.id) return magazineCard(user, theme);
	if (user && id === RETRO.id) return retroCard(user, theme);
	if (user && id === CHAOS.id) return chaosCard(user, theme);
	if (user && id === PRODUCT.id) return productCard(user, theme);
	if (user && id === RADAR.id) return radarCard(user, theme);
	if (user && id === PIXEL.id) return pixelCard(user, theme);
	if (user && id === DIAGRAM.id) return diagramCard(user, theme);
	if (user && id === FLOW.id) return flowCard(user, theme);
	if (user && id === ISOMETRIC.id) return isometricCard(user, theme);
	const t = THEMES[theme];
	const [x, right] = [78, SMALL_CARD.width - 18];
	// Also if it's hidden by now, as it may be in a README already.
	const badge = user && earnedBadges(user).find((one) => one.id === id);
	if (badge) {
		const [metal, deep, pale] = METALS[badge.metal] ?? METALS.bronze!;
		const color = theme === "light" ? deep : metal;
		const wide = 104;
		const level = badge.next
			? html`<text x="${right}" y="39" font-size="12" text-anchor="end" fill="${t.muted}">${levelText(badge)}</text><rect x="${right - wide}" y="50" width="${wide}" height="5" rx="2.5" fill="${t.line}"/><rect x="${right - wide}" y="50" width="${Math.max(5, Math.round(wide * badge.next.share))}" height="5" rx="2.5" fill="${color}"/>`
			: html`<rect x="${right - wide}" y="32" width="${wide}" height="24" rx="12" fill="${color}" fill-opacity="0.16"/><text x="${right - wide / 2}" y="48" font-size="12" font-weight="600" text-anchor="middle" fill="${color}">${levelText(badge)}</text>`;
		return smallFrame(SMALL_CARD, t, [metal, deep, pale], `${badgeTitle(badge)}: ${badge.note}`, html`<polygon points="${hexagon(16, 18, 47, 52)}" fill="url(#m)"/><polygon points="${hexagon(20.5, 23, 38, 42)}" fill="${deep}"/>${sign(ICONS[badge.icon] ?? ICONS.star!, 28.7, 33.2, 0.9, "#ffffff")}${timesChip(badge, 63, 18, 17, [pale, deep], t.bg)}<text x="${x}" y="40" font-size="16" font-weight="600" fill="${t.text}">${clip(badge.name, 20)}</text><text x="${x}" y="60" font-size="13" fill="${t.muted}">${clip(badge.note, 26)}</text>${level}`);
	}
	const plain: [string, string, string] = [t.accent, t.accent, t.accent];
	const disc = (icon: string) => html`<circle cx="39.5" cy="44" r="23" fill="${t.accent}" fill-opacity="0.14"/>${sign(icon, 28.7, 33.2, 0.9, t.accent)}`;
	const stat = user && statsOf(user).find((one) => one.id === id);
	if (!stat) {
		const note = user ? "Not earned at the moment" : "Not on the leaderboard yet";
		return smallFrame(SMALL_CARD, t, plain, `@${login}: ${note}`, html`${disc(ICONS.code!)}<text x="${x}" y="40" font-size="16" font-weight="600" fill="${t.text}">@${clip(login, 30)}</text><text x="${x}" y="60" font-size="13" fill="${t.muted}">${note}</text>`);
	}
	const beside = (value: string, about: string) => html`<g text-anchor="end"><text x="${right}" y="41" font-size="15" font-weight="600" fill="${t.accent}">${value}</text><text x="${right}" y="60" font-size="12" fill="${t.muted}">${about}</text></g>`;
	const active = user.periods.some(({ period, count }) => period === "1y" && count > 0);
	/** What it is called here, and what stands to its right. */
	const more: Record<string, [string, unknown]> = {
		rank: ["Rank worldwide", active && beside(shareOf(user.periods.find(({ period }) => period === "1y")!.rank, user.tracked), `of ${plural(user.tracked, "user")}`)],
		place: [clip(stat.label, 26), active && beside(shareOf(user.country_rank ?? 1, user.country_tracked), `of ${plural(user.country_tracked, "user")}`)],
		year: ["Past year contributions", columns(monthsOf(user.days).slice(-12).map(({ count }) => count), right, t.accent)],
		total: ["Total contributions", columns(Object.entries(user.years).sort(([a], [b]) => Number(a) - Number(b)).slice(-12).map(([, count]) => count), right, t.accent)],
		"current-streak": ["Current streak", beside(plural(longestStreak(user.days.counts), "day"), "Longest")],
	};
	const [about, extra] = more[id] ?? [stat.note, ""];
	return smallFrame(SMALL_CARD, t, plain, `${stat.name}: ${stat.note}`, html`${disc(ICONS[stat.icon]!)}<text x="${x}" y="34" font-size="13" fill="${t.muted}">${about}</text><text x="${x}" y="62" font-size="25" font-weight="700" fill="${t.text}">${stat.name}</text>${extra}`);
}
