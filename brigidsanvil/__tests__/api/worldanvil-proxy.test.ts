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
    query: { worldanvil: ["identity"] },
    cookies: {},
    headers: {},
    body: undefined,
    ...overrides,
  }) as any;

const createJsonResponse = (payload: unknown, status = 200) =>
  ({
    ok: status >= 200 && status < 300,
    status,
    text: async () => JSON.stringify(payload),
  }) as Response;

describe("WorldAnvil proxy authentication", () => {
  let handler: (req: any, res: any) => Promise<void>;
  let fetchMock: jest.Mock;

  beforeAll(() => {
    process.env.APP_KEY = "test-application-key";

    jest.isolateModules(() => {
      // The route reads APP_KEY at import time, so it is loaded after setup.
      handler = require("../../src/pages/api/[...worldanvil]").default;
    });
  });

  beforeEach(() => {
    fetchMock = jest.fn().mockResolvedValue(createJsonResponse({ id: "1" }));
    global.fetch = fetchMock as unknown as typeof fetch;
  });

  test("rejects unauthenticated requests before calling World Anvil", async () => {
    const res = createResponse();

    await handler(createRequest(), res as any);

    expect(res.statusCode).toBe(401);
    expect(res.body).toEqual({ error: "Not authenticated." });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("ignores a token supplied by the client in the authorization header", async () => {
    const res = createResponse();

    await handler(
      createRequest({ headers: { authorization: "attacker-supplied-token" } }),
      res as any,
    );

    expect(res.statusCode).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("forwards the session cookie token and the application key upstream", async () => {
    const res = createResponse();

    await handler(
      createRequest({
        cookies: { [SESSION_COOKIE_NAME]: "session-token" },
        headers: { authorization: "attacker-supplied-token" },
      }),
      res as any,
    );

    expect(res.statusCode).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe(
      "https://www.worldanvil.com/api/external/boromir/identity",
    );

    const headers = (options as RequestInit).headers as Record<string, string>;
    expect(headers["x-auth-token"]).toBe("session-token");
    expect(headers["x-application-key"]).toBe("test-application-key");
    expect(headers.authorization).toBeUndefined();
  });

  test("serialises JSON bodies for mutating requests", async () => {
    const res = createResponse();

    await handler(
      createRequest({
        method: "PATCH",
        query: { worldanvil: ["article"], id: "article-1" },
        cookies: { [SESSION_COOKIE_NAME]: "session-token" },
        headers: { "sec-fetch-site": "same-origin" },
        body: { content: "patched" },
      }),
      res as any,
    );

    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe(
      "https://www.worldanvil.com/api/external/boromir/article?id=article-1",
    );
    expect((options as RequestInit).body).toBe(
      JSON.stringify({ content: "patched" }),
    );
  });

  test("does not send an empty object for bodyless POST requests", async () => {
    const res = createResponse();

    await handler(
      createRequest({
        method: "POST",
        query: { worldanvil: ["user", "worlds"], id: "identity-1" },
        cookies: { [SESSION_COOKIE_NAME]: "session-token" },
        headers: { "sec-fetch-site": "same-origin" },
        body: {},
      }),
      res as any,
    );

    const [, options] = fetchMock.mock.calls[0];
    expect((options as RequestInit).body).toBeUndefined();
  });

  test("rejects cross-site mutating requests", async () => {
    const res = createResponse();

    await handler(
      createRequest({
        method: "POST",
        cookies: { [SESSION_COOKIE_NAME]: "session-token" },
        headers: { "sec-fetch-site": "cross-site" },
      }),
      res as any,
    );

    expect(res.statusCode).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("rejects path traversal in the endpoint", async () => {
    const res = createResponse();

    await handler(
      createRequest({
        query: { worldanvil: ["..", "..", "secrets"] },
        cookies: { [SESSION_COOKIE_NAME]: "session-token" },
      }),
      res as any,
    );

    expect(res.statusCode).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("rejects unsupported methods", async () => {
    const res = createResponse();

    await handler(
      createRequest({
        method: "TRACE",
        cookies: { [SESSION_COOKIE_NAME]: "session-token" },
      }),
      res as any,
    );

    expect(res.statusCode).toBe(405);
    expect(res.headers.allow).toBe("GET, POST, PUT, PATCH, DELETE");
  });

  test("does not leak upstream payloads when World Anvil returns HTML", async () => {
    const res = createResponse();
    const consoleSpy = jest
      .spyOn(console, "error")
      .mockImplementation(() => {});

    fetchMock.mockResolvedValue({
      ok: false,
      status: 502,
      text: async () => "<html>secret upstream detail</html>",
    } as Response);

    await handler(
      createRequest({
        cookies: { [SESSION_COOKIE_NAME]: "session-token" },
      }),
      res as any,
    );

    expect(res.statusCode).toBe(502);
    expect(res.body).toEqual({
      error: "World Anvil returned an invalid response.",
    });
    expect(JSON.stringify(res.body)).not.toContain("secret upstream detail");
    expect(
      JSON.stringify(consoleSpy.mock.calls.map(([message]) => message)),
    ).not.toContain("secret upstream detail");

    consoleSpy.mockRestore();
  });
});
