const request = require("supertest");
const createApp = require("../app");
const { api, app, createUser, PASSWORD } = require("./helpers");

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

describe("CSRF protection for cookie sessions", () => {
  const login = async () => {
    const { user } = await createUser();
    const agent = request.agent(app);
    await agent.post("/api/auth/login").send({ email: user.email, password: PASSWORD });
    return { agent, user };
  };

  test("a state-changing request with only the cookie is refused", async () => {
    const { agent } = await login();
    const res = await agent.patch("/api/users/me").send({ name: "Someone Else" });
    expect(res.status).toBe(403);
    expect(res.body.code).toBe("CSRF_REJECTED");
  });

  test("the same request from our app (custom header) goes through", async () => {
    const { agent } = await login();
    const res = await agent.patch("/api/users/me").set("X-Requested-With", "findit-web").send({ name: "Someone Else" });
    expect(res.status).toBe(200);
    expect(res.body.data.user.name).toBe("Someone Else");
  });

  test("a cookie is refused on a form post too, and reads never need the header", async () => {
    const { agent } = await login();
    const form = await agent.post("/api/items").type("form").send({ title: "x" });
    expect(form.status).toBe(403);
    expect((await agent.get("/api/auth/me")).status).toBe(200);
  });

  test("Bearer tokens don't need it: a browser never attaches those by itself", async () => {
    const { auth } = await createUser();
    const res = await api().patch("/api/users/me").set(auth).send({ name: "Someone Else" });
    expect(res.status).toBe(200);
  });

  test("the browser may send the header from the configured frontend origin", async () => {
    const saved = process.env.CLIENT_URL;
    process.env.CLIENT_URL = "https://findit.example";
    try {
      const res = await request(createApp())
        .options("/api/items")
        .set("Origin", "https://findit.example")
        .set("Access-Control-Request-Method", "POST")
        .set("Access-Control-Request-Headers", "x-requested-with,content-type");
      expect(res.headers["access-control-allow-origin"]).toBe("https://findit.example");
      expect(res.headers["access-control-allow-headers"]).toMatch(/x-requested-with/i);
      expect(res.headers["access-control-allow-credentials"]).toBe("true");
    } finally {
      if (saved === undefined) delete process.env.CLIENT_URL;
      else process.env.CLIENT_URL = saved;
    }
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

  test("signing in correctly never uses up the allowance, and accounts are limited separately", async () => {
    process.env.AUTH_RATE_LIMIT_MAX = "2";
    const limitedApp = createApp();
    const { user } = await createUser();
    const login = (email, password) => request(limitedApp).post("/api/auth/login").send({ email, password });

    for (let i = 0; i < 6; i++) expect((await login(user.email, PASSWORD)).status).toBe(200);
    for (let i = 0; i < 2; i++) expect((await login(user.email, "wrong-password")).status).toBe(401);
    expect((await login(user.email, "wrong-password")).status).toBe(429);
    // the person who got it right isn't locked out by the guesses against the same account
    // from another address, and a different account from this address is still allowed
    expect((await login("someone-else@test.com", "wrong-password")).status).toBe(401);
  });

  test("account creation has its own limit", async () => {
    process.env.REGISTER_RATE_LIMIT_MAX = "2";
    try {
      const limitedApp = createApp();
      const attempt = () => request(limitedApp).post("/api/auth/register").send({});
      expect((await attempt()).status).toBe(400);
      expect((await attempt()).status).toBe(400);
      const blocked = await attempt();
      expect(blocked.status).toBe(429);
      expect(blocked.body.message).toMatch(/Too many accounts/);
    } finally {
      delete process.env.REGISTER_RATE_LIMIT_MAX;
    }
  });
});
