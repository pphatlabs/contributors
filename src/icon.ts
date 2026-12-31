import { HOME, safeLink } from "../public/shared.js";
import { findUser } from "./users";

/**
 * The icon of someone's website, for the button on their profile. The Worker gets it, so that the website doesn't
 * learn who looks at the profile, and the page still loads nothing from other sites.
 */

/** In seconds. A website without an icon, or that is down, is asked again sooner. */
const KEEP = 86_400;
const KEEP_NONE = 3_600;
/** Of a page, as far as its icons should be named, and of an icon. */
const PAGE_BYTES = 512 * 1024;
const ICON_BYTES = 256 * 1024;
/** For everything that one icon takes. */
const TIMEOUT = 6_000;

interface Icon {
	type: string;
	bytes: Uint8Array<ArrayBuffer>;
}

export async function siteIcon(env: Env, login: string, later: (work: Promise<unknown>) => void): Promise<Response> {
	const row = await findUser(env.DB, login);
	const site = safeLink(row?.website ?? null);
	if (!site || !isPublic(new URL(site))) return none();
	// By website, so that a new one doesn't get the icon of the last.
	const key = `${HOME}/website-icon?of=${encodeURIComponent(site)}`;
	const kept = await caches.default.match(key);
	if (kept) return kept;
	const icon = await findIcon(site).catch(() => null);
	const response = icon
		? new Response(icon.bytes, {
				headers: {
					"Content-Type": icon.type,
					"Cache-Control": `public, max-age=${KEEP}`,
					// An SVG that is opened by itself could run scripts as this site.
					"Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
					"X-Content-Type-Options": "nosniff",
				},
			})
		: none();
	later(caches.default.put(key, response.clone()));
	return response;
}

const none = () => new Response("No icon.", { status: 404, headers: { "Cache-Control": `public, max-age=${KEEP_NONE}` } });

/** People type the address themselves, so only names on the web: no IP addresses, other ports or local names. */
export function isPublic({ protocol, hostname, port, username }: URL): boolean {
	return (protocol === "https:" || protocol === "http:") && !port && !username && /\.[a-z][a-z\d-]*$/i.test(hostname) && !/\.(local|localhost|internal|test|invalid|home|lan)$/i.test(hostname);
}

async function findIcon(site: string): Promise<Icon | null> {
	const signal = AbortSignal.timeout(TIMEOUT);
	const page = await open(site, "text/html", signal).catch(() => null);
	const base = page?.url ?? site;
	const named = page?.response.headers.get("Content-Type")?.includes("html") ? await iconsIn(page.response, base) : [];
	if (page && !named.length) await page.response.body?.cancel().catch(() => {});
	for (const url of new Set([...named.slice(0, 3), new URL("/favicon.ico", base).href])) {
		const icon = await open(url, "image/*", signal).then(({ response }) => iconOf(response)).catch(() => null);
		if (icon) return icon;
	}
	return null;
}

/** Follows redirects itself, to check where each one goes. */
async function open(address: string, accept: string, signal: AbortSignal): Promise<{ url: string; response: Response }> {
	let url = address;
	for (let i = 0; i < 5; i++) {
		if (!isPublic(new URL(url))) break;
		const response = await fetch(url, { redirect: "manual", signal, headers: { Accept: accept, "User-Agent": `Mozilla/5.0 (compatible; TopContributor; +${HOME})` } });
		if (response.ok) return { url, response };
		await response.body?.cancel();
		const next = response.status >= 300 && response.status < 400 && response.headers.get("Location");
		if (!next) break;
		url = new URL(next, url).href;
	}
	throw new Error("Not there.");
}

/** The icons that a page names, best first for a small round button. */
async function iconsIn(response: Response, base: string): Promise<string[]> {
	const found: { url: string; score: number }[] = [];
	const read = new HTMLRewriter()
		.on("link[rel][href]", {
			element(link) {
				const rel = link.getAttribute("rel")!.toLowerCase().split(/\s+/);
				const apple = rel.includes("apple-touch-icon");
				if (!apple && !rel.includes("icon")) return;
				const url = URL.parse(link.getAttribute("href")!.replaceAll("&amp;", "&"), base);
				if (!url || !isPublic(url)) return;
				const size = parseInt(link.getAttribute("sizes") ?? "", 10) || 0;
				const svg = link.getAttribute("type") === "image/svg+xml" || url.pathname.endsWith(".svg");
				// Sharp at 40 pixels, and no bigger than it needs to be. Those for iPhones have a background of their own.
				found.push({ url: url.href, score: svg ? 1000 : apple ? 300 : size >= 40 ? 900 - Math.min(size, 512) : size });
			},
		})
		.transform(response);
	// Only for what the handler above finds on the way.
	await readUpTo(read, PAGE_BYTES);
	return found.sort((a, b) => b.score - a.score).map(({ url }) => url);
}

/** Null if it isn't an image, or is too big. By its first bytes, as many servers name the wrong type. */
async function iconOf(response: Response): Promise<Icon | null> {
	const { bytes, whole } = await readUpTo(response, ICON_BYTES);
	if (!whole || !bytes.length) return null;
	const start = String.fromCharCode(...bytes.subarray(0, 12));
	const type = start.startsWith("\x89PNG") ? "image/png"
		: start.startsWith("\0\0\x01\0") ? "image/x-icon"
		: start.startsWith("GIF8") ? "image/gif"
		: start.startsWith("\xff\xd8\xff") ? "image/jpeg"
		: start.startsWith("RIFF") && start.endsWith("WEBP") ? "image/webp"
		: isSvg(new TextDecoder().decode(bytes.subarray(0, 2048))) ? "image/svg+xml"
		: null;
	return type && { type, bytes };
}

/** Whether the first element is an <svg>. */
const isSvg = (start: string) => /^<svg[\s>]/i.test(start.replace(/<!--[^]*?-->/g, "").replace(/<[?!][^>]*>/g, "").trimStart());

async function readUpTo(response: Response, most: number) {
	const parts: Uint8Array[] = [];
	let size = 0;
	let whole = true;
	const reader = response.body?.getReader();
	while (reader) {
		const { done, value } = await reader.read();
		if (done) break;
		parts.push(value);
		size += value.length;
		if (size > most) {
			whole = false;
			await reader.cancel().catch(() => {});
			break;
		}
	}
	const bytes = new Uint8Array(size);
	let at = 0;
	for (const part of parts) {
		bytes.set(part, at);
		at += part.length;
	}
	return { bytes, whole };
}
