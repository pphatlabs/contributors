/** A secret, so `wrangler types` only knows it where there is a .dev.vars. */
interface Secrets {
	GITHUB_TOKEN: string;
	/** Without it, nobody can subscribe and no email is sent. */
	RESEND_API_KEY?: string;
}
/** Set under "previews" in wrangler.jsonc, so absent on the live site. */
interface Previews {
	PREVIEW?: string;
}
interface Env extends Secrets, Previews {}
declare namespace Cloudflare {
	interface Env extends Secrets, Previews {}
}
