/** Shared by the browser and the Worker. Reports are sent from production builds only. */
export const sentryOptions = {
  dsn: "https://bedcd4d7ec8c8fd30e70515e22ea09cc@o4509970890227712.ingest.us.sentry.io/4509970900123648",
  enabled: process.env.NODE_ENV === "production",
  tracesSampleRate: 1,
};
