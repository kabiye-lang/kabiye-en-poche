import { defineConfig } from "cf/config";

/**
 * Wrangler environments are selected through ctx.mode and the cf --mode flag.
 * @see https://developers.cloudflare.com/workers/wrangler/environments/
 *
 * Static assets come from the Vite client build, which the Cloudflare Vite plugin writes to
 * .cloudflare/output/v1/workers/default/assets/. The Wrangler `assets.directory` setting has
 * no cf equivalent and needs none.
 */

export default defineConfig((ctx) => {
  // `production` is the default case: Vite builds in production mode unless --mode says otherwise.
  switch (ctx.mode) {
    case "staging": {
      return {
        worker: {
          name: "kabiye-en-poche-website-staging",
          compatibilityDate: "2025-09-27",
          compatibilityFlags: ["nodejs_compat"],
          observability: {
            enabled: true,
          },
          assets: {
            notFoundHandling: "single-page-application",
          },
        },
      };
    }
    default: {
      return {
        worker: {
          name: "kabiye-en-poche-website",
          compatibilityDate: "2025-09-27",
          compatibilityFlags: ["nodejs_compat"],
          observability: {
            enabled: true,
          },
          assets: {
            notFoundHandling: "single-page-application",
          },
        },
      };
    }
  }
});
