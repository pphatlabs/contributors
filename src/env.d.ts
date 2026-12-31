/** A secret, so `wrangler types` only knows it where there is a .dev.vars. */
interface Secrets {
	GITHUB_TOKEN: string;
	/** Without it, nobody can subscribe and no email is sent. */
	RESEND_API_KEY?: string;
	/** A GitHub OAuth app. Without both, nobody can claim a profile. */
	GITHUB_CLIENT_ID?: string;
	GITHUB_CLIENT_SECRET?: string;
	/** Visitors from these countries can view everything, but not add an account. Two-letter codes, like "AA,BB". Without it, nobody is banned. */
	BANNED_COUNTRIES?: string;
}
/** Set under "previews" in wrangler.jsonc, so absent on the live site. */
interface Previews {
	PREVIEW?: string;
}
interface Env extends Secrets, Previews {}
declare namespace Cloudflare {
	interface Env extends Secrets, Previews {}
}
