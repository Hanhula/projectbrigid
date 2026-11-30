import type { SessionStatus } from "@/components/store/authSlice";
import { LEGACY_SESSION_COOKIE_NAME } from "./session";

const SESSION_ENDPOINT = "/api/session";

function readCookie(name: string): string | null {
  if (typeof document === "undefined") {
    return null;
  }

  const match = document.cookie
    .split(";")
    .map((cookie) => cookie.trim())
    .find((cookie) => cookie.startsWith(`${name}=`));

  if (!match) {
    return null;
  }

  return decodeURIComponent(match.slice(name.length + 1));
}

function deleteCookie(name: string) {
  if (typeof document === "undefined") {
    return;
  }

  document.cookie = `${name}=; Path=/; Max-Age=0; SameSite=Lax`;
}

export async function fetchIsAuthenticated(): Promise<boolean> {
  const response = await fetch(SESSION_ENDPOINT, {
    headers: { accept: "application/json" },
    credentials: "same-origin",
  });

  if (!response.ok) {
    return false;
  }

  const data = await response.json();

  return Boolean(data?.authenticated);
}

/**
 * Hands the token to the server once so it can be stored in an HttpOnly
 * session cookie. The token is never persisted client-side afterwards.
 */
export async function establishSession(token: string): Promise<void> {
  const response = await fetch(SESSION_ENDPOINT, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/json",
    },
    credentials: "same-origin",
    body: JSON.stringify({ token }),
  });

  if (!response.ok) {
    const data = await response.json().catch(() => null);

    throw new Error(data?.error ?? "Unable to start a session.");
  }
}

export async function endSession(): Promise<void> {
  await fetch(SESSION_ENDPOINT, {
    method: "DELETE",
    headers: { accept: "application/json" },
    credentials: "same-origin",
  }).catch(() => undefined);
}

/**
 * Resolves the current session state, migrating the token cookie written by
 * older builds (which was readable by JavaScript) into an HttpOnly session.
 */
export async function resolveSessionStatus(): Promise<SessionStatus> {
  try {
    if (await fetchIsAuthenticated()) {
      return "authenticated";
    }
  } catch (error) {
    console.error("Unable to read the session state", error);
    return "anonymous";
  }

  const legacyToken = readCookie(LEGACY_SESSION_COOKIE_NAME);

  if (!legacyToken) {
    return "anonymous";
  }

  try {
    await establishSession(legacyToken);
    return "authenticated";
  } catch (error) {
    console.error("Unable to migrate the stored authentication token", error);
    return "anonymous";
  } finally {
    deleteCookie(LEGACY_SESSION_COOKIE_NAME);
  }
}
