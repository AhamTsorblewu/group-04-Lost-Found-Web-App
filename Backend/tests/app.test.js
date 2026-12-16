const request = require("supertest");
const createApp = require("../app");
const { api } = require("./helpers");

describe("app basics", () => {
  test("GET /api/health returns 200 in the { data } shape", async () => {
    const res = await api().get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ data: { ok: true } });
  });

  test("unknown routes return 404 with a message", async () => {
    const res = await api().get("/api/nope");
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ message: "Not found: GET /api/nope" });
  });

  test("sets security headers (helmet)", async () => {
    const res = await api().get("/api/health");
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
    expect(res.headers["content-security-policy"]).toBeDefined();
    expect(res.headers["x-powered-by"]).toBeUndefined();
  });

  test("malformed JSON returns 400", async () => {
    const res = await api().post("/api/auth/login").set("Content-Type", "application/json").send("{bad json");
    expect(res.status).toBe(400);
    expect(res.body.message).toBe("Malformed JSON body");
  });

  test("bodies over 100kb are rejected with 413", async () => {
    const res = await api()
      .post("/api/auth/login")
      .send({ email: "a@b.com", password: "x".repeat(200 * 1024) });
    expect(res.status).toBe(413);
  });

  test("validation errors list each bad field", async () => {
    const res = await api().post("/api/auth/register").send({ email: "not-an-email", password: "short" });
    expect(res.status).toBe(400);
    expect(res.body.message).toBe("Validation failed");
    const fields = res.body.errors.map((e) => e.field);
    expect(fields).toEqual(expect.arrayContaining(["name", "email", "password", "studentId", "programme", "phone"]));
  });
});

describe("rate limiting", () => {
  const saved = process.env.AUTH_RATE_LIMIT_MAX;
  afterAll(() => {
    process.env.AUTH_RATE_LIMIT_MAX = saved;
  });

  test("login is limited per IP", async () => {
    process.env.AUTH_RATE_LIMIT_MAX = "3";
    const limitedApp = createApp(); // limits are read when the app is built

    const attempt = () => request(limitedApp).post("/api/auth/login").send({ email: "x@test.com", password: "wrong" });
    for (let i = 0; i < 3; i++) expect((await attempt()).status).toBe(401);

    const blocked = await attempt();
    expect(blocked.status).toBe(429);
    expect(blocked.body.message).toMatch(/Too many login attempts/);
  });
});
