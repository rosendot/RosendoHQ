import * as Sentry from "@sentry/react";
import { sentryOptions } from "@/lib/sentry";

Sentry.init({ ...sentryOptions, integrations: [Sentry.browserTracingIntegration()] });
