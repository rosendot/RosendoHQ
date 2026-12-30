import { bindings, defineConfig, defineWorker } from "cf/config";

export default defineConfig({
  worker: defineWorker({
    name: "rosendohq",
    entrypoint: "./worker/index.ts",
    compatibilityDate: "2026-12-30",
    workersDev: true,
    // Preview addresses are not covered by the Access application.
    previewUrls: false,
    assets: {
      htmlHandling: "none",
      notFoundHandling: "none",
      runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*"],
    },
    env: {
      ASSETS: bindings.assets(),
      DB: bindings.d1({ name: "rosendohq", id: "1ab07b62-96fb-4fb8-a06c-004200ae408b" }),
      // Cloudflare Access: https://<team>.cloudflareaccess.com and the application's AUD tag.
      TEAM_DOMAIN: bindings.secret(),
      POLICY_AUD: bindings.secret(),
      TMDB_READ_ACCESS_TOKEN: bindings.secret(),
    },
  }),
});
