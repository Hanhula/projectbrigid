import handler from "@/pages/api/session";
import { SESSION_COOKIE_NAME } from "@/components/auth/session";

type MockResponse = {
  statusCode: number;
  body: any;
  headers: Record<string, string | string[] | number>;
  status: (code: number) => MockResponse;
  json: (payload: any) => MockResponse;
  setHeader: (key: string, value: string | string[] | number) => MockResponse;
};

const createResponse = (): MockResponse => {
  const res: MockResponse = {
    statusCode: 0,
    body: null,
    headers: {},
    status(code) {
      res.statusCode = code;
      return res;
    },
    json(payload) {
      res.body = payload;
      return res;
    },
    setHeader(key, value) {
      res.headers[key.toLowerCase()] = value;
      return res;
    },
  };

  return res;
};

const createRequest = (overrides: Record<string, unknown> = {}) =>
  ({
    method: "GET",
    cookies: {},
    headers: {},
    body: undefined,
    ...overrides,
  }) as any;

const getSetCookie = (res: MockResponse) => String(res.headers["set-cookie"]);

describe("/api/session", () => {
  test("reports an anonymous visitor when no session cookie is present", () => {
    const res = createResponse();

    handler(createRequest(), res as any);

    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ authenticated: false });
    expect(res.headers["cache-control"]).toBe("no-store");
  });

  test("reports an authenticated visitor when a session cookie is present", () => {
    const res = createResponse();

    handler(
      createRequest({ cookies: { [SESSION_COOKIE_NAME]: "existing-token" } }),
      res as any,
    );

    expect(res.body).toEqual({ authenticated: true });
  });

  test("stores a valid token in an HttpOnly, SameSite=Lax cookie", () => {
    const res = createResponse();

    handler(
      createRequest({
        method: "POST",
        body: { token: "1a2b3c4d-5e6f-7a8b-9c0d-1e2f3a4b5c6d" },
        headers: { "sec-fetch-site": "same-origin" },
      }),
      res as any,
    );

    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ authenticated: true });

    const cookie = getSetCookie(res);
    expect(cookie).toContain(`${SESSION_COOKIE_NAME}=`);
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("SameSite=Lax");
    expect(cookie).toContain("Path=/");
    expect(cookie).toContain("Max-Age=2592000");
    // Secure is only set outside of the test/development environment.
    expect(cookie).not.toContain("Secure");
  });

  test("never echoes the token back to the browser", () => {
    const res = createResponse();
    const token = "1a2b3c4d-5e6f-7a8b-9c0d-1e2f3a4b5c6d";

    handler(createRequest({ method: "POST", body: { token } }), res as any);

    expect(JSON.stringify(res.body)).not.toContain(token);
  });

  test.each([
    ["a missing token", undefined],
    ["an empty token", ""],
    ["a too short token", "abc"],
    ["a token with separators", "abc; Path=/; HttpOnly"],
    ["a token with whitespace", "valid token value"],
    ["a non-string token", 123456789],
  ])("rejects %s", (_label, token) => {
    const res = createResponse();

    handler(createRequest({ method: "POST", body: { token } }), res as any);

    expect(res.statusCode).toBe(400);
    expect(res.headers["set-cookie"]).toBeUndefined();
  });

  test("rejects cross-site requests without touching the cookie", () => {
    const res = createResponse();

    handler(
      createRequest({
        method: "POST",
        body: { token: "1a2b3c4d-5e6f-7a8b-9c0d-1e2f3a4b5c6d" },
        headers: { "sec-fetch-site": "cross-site" },
      }),
      res as any,
    );

    expect(res.statusCode).toBe(403);
    expect(res.headers["set-cookie"]).toBeUndefined();
  });

  test("clears the cookie on logout", () => {
    const res = createResponse();

    handler(
      createRequest({
        method: "DELETE",
        cookies: { [SESSION_COOKIE_NAME]: "existing-token" },
        headers: { "sec-fetch-site": "same-origin" },
      }),
      res as any,
    );

    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ authenticated: false });

    const cookie = getSetCookie(res);
    expect(cookie).toContain("Max-Age=0");
    expect(cookie).toContain("HttpOnly");
  });

  test("rejects unsupported methods", () => {
    const res = createResponse();

    handler(createRequest({ method: "PUT" }), res as any);

    expect(res.statusCode).toBe(405);
    expect(res.headers.allow).toBe("DELETE, GET, POST");
  });
});
