/// <reference types="vite/client" />
import { withSentry } from "@sentry/cloudflare";
import app from "vinext/server/fetch-handler";
import { sentryOptions } from "@/lib/sentry";
import { isSignedIn } from "./access";

export default withSentry(() => sentryOptions, {
  async fetch(request, env, ctx) {
    // Cloudflare Access does not run on the local dev server.
    if (!import.meta.env.DEV && !(await isSignedIn(request, env))) {
      return new Response("Sign in required", { status: 403 });
    }
    return app.fetch(request, env, ctx);
  },
} satisfies ExportedHandler<Env>);
