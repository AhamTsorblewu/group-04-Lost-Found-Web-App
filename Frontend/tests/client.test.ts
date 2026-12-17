// Run with: npm test  (Node strips the types itself)
import { afterEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import { ApiError, errorMessage, onSessionEnd, request, toFormData } from "../src/api/client.ts";

const realFetch = globalThis.fetch;
let calls: { url: string; init: any }[] = [];

const respond = (status: number, body: unknown) => {
  calls = [];
  globalThis.fetch = (async (url: string, init: any) => {
    calls.push({ url, init });
    return new Response(typeof body === "string" ? body : JSON.stringify(body), { status });
  }) as typeof fetch;
};

const failure = async (path: string) => {
  try {
    await request(path);
  } catch (error) {
    return error as ApiError;
  }
  throw new Error("expected a failure");
};

afterEach(() => {
  globalThis.fetch = realFetch;
  onSessionEnd(null);
});

describe("api client", () => {
  test("unwraps data and sends the cookie and CSRF header", async () => {
    respond(200, { data: { ok: true } });
    assert.deepEqual(await request("/health"), { ok: true });
    assert.equal(calls[0].url, "/api/health");
    assert.equal(calls[0].init.credentials, "include");
    assert.equal(calls[0].init.headers["X-Requested-With"], "findit-web");
  });

  test("drops empty query values", async () => {
    respond(200, { data: {} });
    await request("/items", { query: { q: "", type: "found", page: 2, category: undefined } });
    assert.equal(calls[0].url, "/api/items?type=found&page=2");
  });

  test("sends JSON with a content type, and FormData without one", async () => {
    respond(200, { data: {} });
    await request("/x", { method: "POST", body: { a: 1 } });
    assert.equal(calls[0].init.headers["Content-Type"], "application/json");
    assert.equal(calls[0].init.body, '{"a":1}');

    respond(200, { data: {} });
    await request("/x", { method: "POST", body: toFormData({ a: "1", b: undefined }) });
    assert.equal(calls[0].init.headers["Content-Type"], undefined);
    assert.deepEqual([...calls[0].init.body.keys()], ["a"]);
  });

  test("maps both shapes of validation errors", async () => {
    respond(400, { message: "Validation failed", errors: [{ field: "title", message: "Too long" }] });
    assert.deepEqual((await failure("/x")).fields, { title: "Too long" });

    respond(400, { message: "Validation failed", errors: ["date can't be in the future"] });
    const error = await failure("/x");
    assert.deepEqual(error.details, ["date can't be in the future"]);
    assert.equal(errorMessage(error), "date can't be in the future");
  });

  test("hides server error text and survives non-JSON bodies", async () => {
    respond(502, "<html>Bad gateway</html>");
    const error = await failure("/x");
    assert.equal(error.status, 502);
    assert.match(error.message, /our side/);
  });

  test("reports an unreachable server", async () => {
    globalThis.fetch = (async () => {
      throw new TypeError("fetch failed");
    }) as typeof fetch;
    assert.equal((await failure("/x")).status, 0);
  });

  test("announces an ended session, but not a wrong password", async () => {
    let ended = 0;
    onSessionEnd(() => ended++);
    respond(401, { message: "Invalid token" });
    await failure("/claims/mine");
    respond(403, { message: "Suspended", code: "ACCOUNT_SUSPENDED" });
    await failure("/claims/mine");
    respond(401, { message: "Invalid email or password" });
    await failure("/auth/login");
    respond(403, { message: "Forbidden" });
    await failure("/admin/stats");
    assert.equal(ended, 2);
  });
});
