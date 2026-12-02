import type { NextApiRequest, NextApiResponse } from "next";
import {
  SESSION_COOKIE_NAME,
  isSameOriginRequest,
  isValidAuthToken,
  serializeClearedSessionCookie,
  serializeSessionCookie,
} from "@/components/auth/session";

/**
 * Owns the WorldAnvil session cookie.
 *
 * GET    - reports whether the browser holds a session.
 * POST   - exchanges a WorldAnvil token for an HttpOnly session cookie.
 * DELETE - clears the session.
 *
 * The token itself is never returned to the browser.
 */
export default function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method === "GET") {
    res
      .status(200)
      .json({ authenticated: Boolean(req.cookies[SESSION_COOKIE_NAME]) });
    return;
  }

  if (!isSameOriginRequest(req.headers)) {
    res
      .status(403)
      .json({ error: "Cross-site session requests are not allowed." });
    return;
  }

  if (req.method === "POST") {
    const body = typeof req.body === "object" && req.body !== null ? req.body : {};
    const token = (body as { token?: unknown }).token;

    if (!isValidAuthToken(token)) {
      res.status(400).json({
        error: "A valid World Anvil authentication token is required.",
      });
      return;
    }

    res.setHeader("Set-Cookie", serializeSessionCookie(token.trim()));
    res.status(200).json({ authenticated: true });
    return;
  }

  if (req.method === "DELETE") {
    res.setHeader("Set-Cookie", serializeClearedSessionCookie());
    res.status(200).json({ authenticated: false });
    return;
  }

  res.setHeader("Allow", "DELETE, GET, POST");
  res.status(405).json({ error: "Method not allowed" });
}
