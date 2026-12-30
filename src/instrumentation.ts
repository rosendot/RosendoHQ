import { captureException } from "@sentry/cloudflare";
import type { Instrumentation } from "next";

// Page and route errors are turned into responses before they reach the Worker entry,
// so report them from here.
export const onRequestError: Instrumentation.onRequestError = (error, request, context) => {
  captureException(error, {
    extra: { path: request.path, method: request.method, route: context.routePath },
  });
};
