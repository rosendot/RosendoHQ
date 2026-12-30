import { createRemoteJWKSet, jwtVerify } from "jose";

let keys: ReturnType<typeof createRemoteJWKSet> | undefined;

/**
 * Check that Cloudflare Access signed this request in.
 *
 * Access is the app's only login, so anything without a valid token is refused, even if
 * Access is switched off or misconfigured. `ctx.access` would be simpler, but Workers
 * with static assets do not receive it.
 */
export async function isSignedIn(
  request: Request,
  { TEAM_DOMAIN, POLICY_AUD }: Pick<Env, "TEAM_DOMAIN" | "POLICY_AUD">,
): Promise<boolean> {
  const token = request.headers.get("cf-access-jwt-assertion");
  if (!token || !TEAM_DOMAIN || !POLICY_AUD) return false;

  keys ??= createRemoteJWKSet(new URL(`${TEAM_DOMAIN}/cdn-cgi/access/certs`));
  try {
    await jwtVerify(token, keys, { issuer: TEAM_DOMAIN, audience: POLICY_AUD });
    return true;
  } catch {
    return false;
  }
}
