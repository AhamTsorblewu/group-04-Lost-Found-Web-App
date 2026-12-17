const jwt = require("jsonwebtoken");
const RevokedToken = require("../models/revokedToken");
const User = require("../models/user");
const { api, createUser, tokenFromResponse, PASSWORD } = require("./helpers");

const registration = (overrides = {}) => ({
  name: "Ama Owusu",
  email: "AMA@Test.com",
  password: "password123",
  studentId: "10900001",
  programme: "BSc Computer Science",
  phone: "0240000000",
  ...overrides,
});

describe("POST /api/auth/register", () => {
  test("creates a student and never returns the password", async () => {
    const res = await api().post("/api/auth/register").send(registration());

    expect(res.status).toBe(201);
    const { user } = res.body.data;
    expect(user.email).toBe("ama@test.com"); // normalised
    expect(user.role).toBe("user");
    expect(user.isVerified).toBe(false);
    expect(user.password).toBeUndefined();

    const stored = await User.findOne({ email: "ama@test.com" }).select("+password");
    expect(stored.password).toMatch(/^\$2[aby]\$/); // bcrypt hash
  });

  test("ignores attempts to register as admin", async () => {
    const res = await api().post("/api/auth/register").send(registration({ role: "admin" }));
    expect(res.status).toBe(201);
    expect(res.body.data.user.role).toBe("user");
  });

  test("rejects a duplicate email or student ID with 409", async () => {
    await api().post("/api/auth/register").send(registration());

    const sameEmail = await api().post("/api/auth/register").send(registration({ studentId: "999" }));
    const sameStudentId = await api().post("/api/auth/register").send(registration({ email: "other@test.com" }));
    expect(sameEmail.status).toBe(409);
    expect(sameStudentId.status).toBe(409);
  });

  test("rejects a short password and a bad phone number", async () => {
    const res = await api().post("/api/auth/register").send(registration({ password: "short", phone: "abc" }));
    expect(res.status).toBe(400);
    expect(res.body.errors.map((e) => e.field).sort()).toEqual(["password", "phone"]);
  });

  test("enforces ALLOWED_EMAIL_DOMAIN when set", async () => {
    process.env.ALLOWED_EMAIL_DOMAIN = "st.ug.edu.gh";
    try {
      const outside = await api().post("/api/auth/register").send(registration());
      const inside = await api().post("/api/auth/register").send(registration({ email: "ama@st.ug.edu.gh" }));
      expect(outside.status).toBe(400);
      expect(inside.status).toBe(201);
    } finally {
      delete process.env.ALLOWED_EMAIL_DOMAIN;
    }
  });
});

describe("POST /api/auth/login", () => {
  test("gives the same answer for a wrong password and an unknown email", async () => {
    const { user } = await createUser();

    const wrongPassword = await api().post("/api/auth/login").send({ email: user.email, password: "nope" });
    const unknownEmail = await api().post("/api/auth/login").send({ email: "who@test.com", password: "nope" });

    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.body).toEqual(unknownEmail.body);
  });

  test("sets an httpOnly cookie and keeps the token out of the response body", async () => {
    const { user } = await createUser();
    const res = await api().post("/api/auth/login").send({ email: user.email.toUpperCase(), password: PASSWORD });

    expect(res.status).toBe(200);
    expect(res.body.data.token).toBeUndefined();
    expect(JSON.stringify(res.body)).not.toContain(tokenFromResponse(res));
    expect(res.body.data.user.password).toBeUndefined();
    const cookie = res.headers["set-cookie"].join(";");
    expect(cookie).toMatch(/token=/);
    expect(cookie).toMatch(/HttpOnly/i);
  });

  test("suspended users can't log in", async () => {
    const { user } = await createUser();
    await User.updateOne({ _id: user._id }, { status: "suspended" });
    const res = await api().post("/api/auth/login").send({ email: user.email, password: PASSWORD });
    expect(res.status).toBe(403);
    expect(res.body.code).toBe("ACCOUNT_SUSPENDED");
  });
});

describe("GET /api/auth/me and logout", () => {
  test("works with a Bearer token and with the cookie", async () => {
    const { user, token } = await createUser();

    const bearer = await api().get("/api/auth/me").set("Authorization", `Bearer ${token}`);
    expect(bearer.status).toBe(200);
    expect(bearer.body.data.user._id).toBe(String(user._id));

    const agent = require("supertest").agent(require("./helpers").app);
    await agent.post("/api/auth/login").send({ email: user.email, password: PASSWORD });
    const viaCookie = await agent.get("/api/auth/me");
    expect(viaCookie.status).toBe(200);

    await agent.post("/api/auth/logout").set("X-Requested-With", "findit-web");
    const afterLogout = await agent.get("/api/auth/me");
    expect(afterLogout.status).toBe(401);
  });

  test("rejects missing and invalid tokens", async () => {
    expect((await api().get("/api/auth/me")).status).toBe(401);
    expect((await api().get("/api/auth/me").set("Authorization", "Bearer nope")).status).toBe(401);
  });

  test("a suspended user's existing token stops working immediately", async () => {
    const { user, auth } = await createUser();
    await User.updateOne({ _id: user._id }, { status: "suspended" });
    const res = await api().get("/api/auth/me").set(auth);
    expect(res.status).toBe(403);
    expect(res.body.code).toBe("ACCOUNT_SUSPENDED");
  });
});

describe("signing out revokes the session token", () => {
  const login = async (user) => {
    const res = await api().post("/api/auth/login").send({ email: user.email, password: PASSWORD });
    return tokenFromResponse(res);
  };
  const signOut = (token, headers = {}) =>
    api().post("/api/auth/logout").set("Authorization", `Bearer ${token}`).set(headers);
  const me = (token) => api().get("/api/auth/me").set("Authorization", `Bearer ${token}`);

  test("a copy of the token stops working the moment its owner signs out", async () => {
    const { user } = await createUser();
    const token = await login(user);
    expect((await me(token)).status).toBe(200);

    expect((await signOut(token)).status).toBe(200);

    const replay = await me(token);
    expect(replay.status).toBe(401);
    expect(replay.body.message).toMatch(/session has ended/i);
  });

  test("the same holds for a token copied out of the cookie", async () => {
    const { user } = await createUser();
    const agent = require("supertest").agent(require("./helpers").app);
    const res = await agent.post("/api/auth/login").send({ email: user.email, password: PASSWORD });
    const copied = tokenFromResponse(res);

    await agent.post("/api/auth/logout").set("X-Requested-With", "findit-web");

    expect((await agent.get("/api/auth/me")).status).toBe(401); // the browser's own cookie
    expect((await me(copied)).status).toBe(401); // a stolen copy
    expect((await api().get("/api/auth/me").set("Cookie", `token=${copied}`)).status).toBe(401);
  });

  test("signing out one session leaves the user's other sessions alone", async () => {
    const { user } = await createUser();
    const laptop = await login(user);
    const phone = await login(user);
    expect(laptop).not.toBe(phone);

    await signOut(laptop);

    expect((await me(laptop)).status).toBe(401);
    expect((await me(phone)).status).toBe(200);
  });

  test("signing out twice is refused the second time, and nothing breaks", async () => {
    const { user } = await createUser();
    const token = await login(user);
    expect((await signOut(token)).status).toBe(200);
    expect((await signOut(token)).status).toBe(401);
    expect(await RevokedToken.countDocuments()).toBe(1);
  });

  test("signing out without a session is refused", async () => {
    expect((await api().post("/api/auth/logout")).status).toBe(401);
  });

  test("a revoked token is remembered only until it would have expired", async () => {
    const { user } = await createUser();
    const token = await login(user);
    const { exp, jti } = jwt.decode(token);
    await signOut(token);

    const entry = await RevokedToken.findOne({ jti });
    expect(entry.expiresAt.getTime()).toBe(exp * 1000);
    // MongoDB removes the entry by itself once expiresAt has passed
    const indexes = await RevokedToken.collection.indexes();
    expect(indexes.some((i) => i.key.expiresAt === 1 && i.expireAfterSeconds === 0)).toBe(true);
    expect(indexes.some((i) => i.key.jti === 1 && i.unique)).toBe(true);
  });

  test("every issued token carries a unique id", async () => {
    const { user } = await createUser();
    const a = jwt.decode(await login(user));
    const b = jwt.decode(await login(user));
    expect(a.jti).toEqual(expect.any(String));
    expect(a.jti).not.toBe(b.jti);
  });

  test("a validly signed token with no id can't be revoked, so it isn't accepted", async () => {
    const { user } = await createUser();
    const noId = jwt.sign({ id: String(user._id), role: "user" }, process.env.JWT_SECRET, { expiresIn: "1h" });
    expect((await me(noId)).status).toBe(401);
  });

  test("a cookie-authenticated logout still needs the CSRF header", async () => {
    const { user } = await createUser();
    const agent = require("supertest").agent(require("./helpers").app);
    await agent.post("/api/auth/login").send({ email: user.email, password: PASSWORD });

    const refused = await agent.post("/api/auth/logout");
    expect(refused.status).toBe(403);
    expect(await RevokedToken.countDocuments()).toBe(0);
    expect((await agent.get("/api/auth/me")).status).toBe(200); // still signed in
  });
});
