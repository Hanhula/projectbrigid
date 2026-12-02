/**
 * Session cookie helpers shared by the WorldAnvil API proxy and the session API
 * route.
 *
 * A WorldAnvil authentication token is a long lived API credential, so it is
 * kept in an HttpOnly cookie: client-side JavaScript (and therefore any XSS
 * payload) can never read it. The browser never talks to WorldAnvil directly -
 * every call is proxied through /api, which reads the cookie server-side.
 */

export const SESSION_COOKIE_NAME = "wa_session";

/** Cookie written by older builds of the app, migrated on first page load. */
export const LEGACY_SESSION_COOKIE_NAME = "authToken";

/** Sessions last 30 days; WorldAnvil tokens are long lived by design. */
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

const TOKEN_MIN_LENGTH = 8;
const TOKEN_MAX_LENGTH = 512;
const TOKEN_PATTERN = /^[A-Za-z0-9._~+/=-]+$/;

/**
 * WorldAnvil authentication keys are opaque identifiers, so anything that is
 * not a plausible token is rejected before it is stored or forwarded.
 */
export function isValidAuthToken(token: unknown): token is string {
  if (typeof token !== "string") {
    return false;
  }

  const trimmedToken = token.trim();

  return (
    trimmedToken.length >= TOKEN_MIN_LENGTH &&
    trimmedToken.length <= TOKEN_MAX_LENGTH &&
    TOKEN_PATTERN.test(trimmedToken)
  );
}

function buildCookieAttributes(): string[] {
  const attributes = [
    "Path=/",
    `Max-Age=${SESSION_MAX_AGE_SECONDS}`,
    "HttpOnly",
    "SameSite=Lax",
  ];

  if (process.env.NODE_ENV === "production") {
    // Only ever send the credential over HTTPS outside local development.
    attributes.push("Secure");
  }

  return attributes;
}

export function serializeSessionCookie(token: string): string {
  return [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    ...buildCookieAttributes(),
  ].join("; ");
}

export function serializeClearedSessionCookie(): string {
  return [
    `${SESSION_COOKIE_NAME}=`,
    "Path=/",
    "Max-Age=0",
    "Expires=Thu, 01 Jan 1970 00:00:00 GMT",
    "HttpOnly",
    "SameSite=Lax",
    ...(process.env.NODE_ENV === "production" ? ["Secure"] : []),
  ].join("; ");
}

type RequestHeaders = { "sec-fetch-site"?: string | string[] };

/**
 * Rejects cross-site requests. SameSite=Lax already stops cross-site cookies
 * from being sent, this is a second line of defence for state changing routes.
 */
export function isSameOriginRequest(headers: RequestHeaders): boolean {
  const fetchSite = headers["sec-fetch-site"];

  if (typeof fetchSite !== "string" || fetchSite.length === 0) {
    // Non-browser clients (curl, server to server) do not send the header.
    return true;
  }

  return fetchSite === "same-origin" || fetchSite === "none";
}
