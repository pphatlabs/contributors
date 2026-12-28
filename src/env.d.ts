/** A secret, so `wrangler types` only knows it where there is a .dev.vars. */
interface Secrets {
	GITHUB_TOKEN: string;
}
interface Env extends Secrets {}
declare namespace Cloudflare {
	interface Env extends Secrets {}
}
