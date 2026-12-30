// The Workers runtime types make json() return `unknown`, for browser code as well.
// Keep the standard `any` so callers can assign the body to their own types.
/* eslint-disable @typescript-eslint/no-explicit-any */
interface Request {
  json(): Promise<any>;
}
interface Response {
  json(): Promise<any>;
}
