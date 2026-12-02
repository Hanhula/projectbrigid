// Next.js API route support: https://nextjs.org/docs/api-routes/introduction
import type { NextApiRequest, NextApiResponse } from "next";
import {
  SESSION_COOKIE_NAME,
  isSameOriginRequest,
} from "@/components/auth/session";

const baseURL: string = "https://www.worldanvil.com/api/external/boromir";
const appKey: string | undefined = process.env.APP_KEY;

const ALLOWED_METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"];

// Endpoint path segments may only contain characters WorldAnvil endpoints use,
// which rules out traversal sequences and anything that could rewrite the URL.
const ENDPOINT_SEGMENT_PATTERN = /^[A-Za-z0-9._~-]+$/;

function resolveEndpointPath(
  worldanvil: string | string[] | undefined,
): string | null {
  const segments = Array.isArray(worldanvil)
    ? worldanvil
    : worldanvil
      ? [worldanvil]
      : [];

  if (segments.length === 0) {
    return null;
  }

  for (const segment of segments) {
    if (
      !ENDPOINT_SEGMENT_PATTERN.test(segment) ||
      segment === "." ||
      segment === ".."
    ) {
      return null;
    }
  }

  return segments.join("/");
}

function buildQueryString(query: NextApiRequest["query"]): string {
  const pairs: string[] = [];

  for (const [key, value] of Object.entries(query)) {
    if (key === "worldanvil" || value === undefined) {
      continue;
    }

    const values = Array.isArray(value) ? value : [value];

    for (const entry of values) {
      pairs.push(`${encodeURIComponent(key)}=${encodeURIComponent(entry)}`);
    }
  }

  return pairs.join("&");
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse,
) {
  res.setHeader("Cache-Control", "no-store");

  if (!appKey) {
    res.status(500).json({ error: "Application key not found" });
    return;
  }

  if (!ALLOWED_METHODS.includes(req.method ?? "")) {
    res.setHeader("Allow", ALLOWED_METHODS.join(", "));
    res.status(405).json({ error: "Method not allowed" });
    return;
  }

  if (req.method !== "GET" && !isSameOriginRequest(req.headers)) {
    res.status(403).json({ error: "Cross-site requests are not allowed." });
    return;
  }

  // The token lives in an HttpOnly cookie, so it is never readable - and never
  // spoofable - by the browser that holds it.
  const authToken = req.cookies[SESSION_COOKIE_NAME];

  if (!authToken) {
    res.status(401).json({ error: "Not authenticated." });
    return;
  }

  const apiEndpoint = resolveEndpointPath(req.query.worldanvil);

  if (!apiEndpoint) {
    res.status(400).json({ error: "Invalid World Anvil endpoint." });
    return;
  }

  const queryString = buildQueryString(req.query);
  const url = `${baseURL}/${apiEndpoint}${queryString ? `?${queryString}` : ""}`;

  const additionalHeaders: HeadersInit = {
    "Content-Type": "application/json;charset=UTF-8",
    "x-auth-token": authToken,
    "x-application-key": appKey,
    "User-Agent": "HanApp/0.0.1",
    Accept: "application/json",
  };

  const options: RequestInit = {
    method: req.method,
    headers: additionalHeaders,
  };

  if (req.method !== "GET" && req.body !== undefined && req.body !== null) {
    // Next.js parses JSON bodies into objects, while fetch needs a string.
    const serializedBody =
      typeof req.body === "string" ? req.body : JSON.stringify(req.body);

    // Bodyless POSTs (for example /user/worlds) must not send an empty object.
    if (serializedBody && serializedBody !== "{}") {
      options.body = serializedBody;
    }
  }

  try {
    const response: Response = await fetch(url, options);
    const responseText = await response.text(); // Get the response as text

    try {
      const responseData = JSON.parse(responseText); // Try to parse the response as JSON

      if (!response.ok) {
        const upstreamError = responseData?.error;
        const message =
          typeof upstreamError === "string"
            ? upstreamError
            : upstreamError?.summary ||
              upstreamError?.message ||
              "World Anvil request failed.";
        res.status(response.status).json({
          ...responseData,
          error: message,
        });
        return;
      }

      res.status(200).json(responseData);
      return;
    } catch (jsonError) {
      // Never echo the upstream payload back to the client or into the logs.
      console.error("World Anvil returned a non-JSON response", {
        endpoint: apiEndpoint,
        status: response.status,
        bytes: responseText.length,
      });
      res.status(502).json({
        error: "World Anvil returned an invalid response.",
      });
      return;
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    res.status(500).json({ error: message });
  }
}
