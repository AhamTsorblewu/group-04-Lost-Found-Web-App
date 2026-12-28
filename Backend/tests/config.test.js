const request = require("supertest");
const checkEnv = require("../config/checkEnv");
const createApp = require("../app");

const production = (overrides = {}) => ({
  NODE_ENV: "production",
  JWT_SECRET: "x".repeat(64),
  CLIENT_URL: "https://findit.example",
  STORAGE_DRIVER: "cloudinary",
  TRUST_PROXY: "1",
  MONGODB_URI: "mongodb+srv://user:pass@cluster.example.net/findit",
  ALLOWED_EMAIL_DOMAIN: "st.ug.edu.gh",
  REQUIRE_VERIFICATION: "true",
  ...overrides,
});

describe("production start-up checks", () => {
  test("nothing is checked outside production", () => {
    expect(checkEnv({ NODE_ENV: "development" })).toEqual({ errors: [], warnings: [] });
    expect(checkEnv({})).toEqual({ errors: [], warnings: [] });
  });

  test("a sound production setup has no errors or warnings", () => {
    expect(checkEnv(production())).toEqual({ errors: [], warnings: [] });
  });

  test("a short or missing JWT_SECRET stops the server", () => {
    expect(checkEnv(production({ JWT_SECRET: "short" })).errors).toHaveLength(1);
    expect(checkEnv(production({ JWT_SECRET: undefined })).errors).toHaveLength(1);
    expect(checkEnv(production({ JWT_SECRET: "x".repeat(32) })).errors).toHaveLength(0);
  });

  test("local storage without a persistent folder is flagged", () => {
    const { errors, warnings } = checkEnv(production({ STORAGE_DRIVER: undefined }));
    expect(errors).toEqual([]);
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toMatch(/UPLOAD_DIR/);

    const configured = checkEnv(production({ STORAGE_DRIVER: "local", UPLOAD_DIR: "/data/uploads" }));
    expect(configured.warnings).toEqual([]);
  });

  test("Cloudinary storage needs no UPLOAD_DIR", () => {
    expect(checkEnv(production({ STORAGE_DRIVER: "cloudinary" })).warnings).toEqual([]);
  });

  test("an unset TRUST_PROXY is flagged; an explicit 0, 1 or 2 is not", () => {
    const { errors, warnings } = checkEnv(production({ TRUST_PROXY: undefined }));
    expect(errors).toEqual([]);
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toMatch(/TRUST_PROXY is not set/);
    for (const hops of ["0", "1", "2"]) {
      expect(checkEnv(production({ TRUST_PROXY: hops })).warnings).toEqual([]);
    }
  });

  test("open registration and unverified posting are flagged until someone decides", () => {
    const { errors, warnings } = checkEnv(
      production({ ALLOWED_EMAIL_DOMAIN: undefined, REQUIRE_VERIFICATION: undefined })
    );
    expect(errors).toEqual([]);
    expect(warnings).toHaveLength(2);
    expect(warnings.join(" ")).toMatch(/ALLOWED_EMAIL_DOMAIN/);
    expect(warnings.join(" ")).toMatch(/REQUIRE_VERIFICATION/);
    // an explicit "false" is a decision, not an oversight
    expect(checkEnv(production({ REQUIRE_VERIFICATION: "false" })).warnings).toEqual([]);
  });

  test("a database on this machine is questioned in production", () => {
    const { warnings } = checkEnv(production({ MONGODB_URI: "mongodb://127.0.0.1:27017/findit" }));
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toMatch(/MONGODB_URI/);
  });

  test("a setting that can't be read is an error that names it, in any environment", () => {
    const { errors } = checkEnv({
      PORT: "eighty",
      RATE_LIMIT_MAX: "0",
      SESSION_TTL_HOURS: "1.5",
      REQUIRE_VERIFICATION: "yes",
    });
    expect(errors).toHaveLength(4);
    for (const name of ["PORT", "RATE_LIMIT_MAX", "SESSION_TTL_HOURS", "REQUIRE_VERIFICATION"]) {
      expect(errors.join("\n")).toContain(name);
    }
    expect(checkEnv(production({ PORT: "3000", REQUIRE_VERIFICATION: "TRUE" })).errors).toEqual([]);
  });

  test("a missing CLIENT_URL and TRUST_PROXY=true are flagged, not fatal", () => {
    const { errors, warnings } = checkEnv(production({ CLIENT_URL: "  ", TRUST_PROXY: "true" }));
    expect(errors).toEqual([]);
    expect(warnings).toHaveLength(2);
    expect(checkEnv(production({ TRUST_PROXY: "1" })).warnings).toEqual([]);
  });
});

describe("CORS origin from CLIENT_URL", () => {
  const origin = "https://findit.example";
  const withClientUrl = async (value) => {
    const before = process.env.CLIENT_URL;
    if (value === undefined) delete process.env.CLIENT_URL;
    else process.env.CLIENT_URL = value;
    try {
      return await request(createApp()).get("/api/health").set("Origin", origin);
    } finally {
      if (before === undefined) delete process.env.CLIENT_URL;
      else process.env.CLIENT_URL = before;
    }
  };

  test("the configured origin is allowed, with credentials", async () => {
    const res = await withClientUrl(origin);
    expect(res.headers["access-control-allow-origin"]).toBe(origin);
    expect(res.headers["access-control-allow-credentials"]).toBe("true");
  });

  test("a trailing slash in CLIENT_URL still matches the browser's Origin header", async () => {
    const res = await withClientUrl(`${origin}/`);
    expect(res.headers["access-control-allow-origin"]).toBe(origin);
  });

  test("another origin is not allowed", async () => {
    const res = await withClientUrl("https://someone-else.example");
    expect(res.headers["access-control-allow-origin"]).not.toBe(origin);
  });

  test("with CLIENT_URL unset no origin is allowed (never '*')", async () => {
    const res = await withClientUrl(undefined);
    expect(res.headers["access-control-allow-origin"]).toBeUndefined();
  });
});

describe("GET /api/config", () => {
  const constants = require("../config/constants");
  const app = createApp();

  test("is public and gives the frontend the rules instead of a copy of them", async () => {
    const res = await request(app).get("/api/config");
    expect(res.status).toBe(200);
    const { data } = res.body;
    expect(data.categories).toEqual(constants.ITEM_CATEGORIES);
    expect(data.claimStatuses).toEqual(constants.CLAIM_STATUSES);
    expect(data.claimRules.open).toEqual(constants.OPEN_CLAIM_STATUSES);
    expect(data.uploads.maxPhotos).toBe(constants.UPLOADS.maxPhotos);
    expect(data.limits.itemTitle).toBe(constants.LIMITS.itemTitle);
    expect(data.campusLocations.length).toBeGreaterThan(0);
  });

  test("holds no secrets", async () => {
    const text = JSON.stringify((await request(app).get("/api/config")).body);
    expect(text).not.toContain(process.env.JWT_SECRET);
    expect(text).not.toMatch(/mongodb|cloudinary:\/\//i);
  });

  test("reflects the deployment's registration rules", async () => {
    process.env.ALLOWED_EMAIL_DOMAIN = "@Campus.Example";
    process.env.REQUIRE_VERIFICATION = "true";
    try {
      const { data } = (await request(app).get("/api/config")).body;
      expect(data.account).toEqual({ allowedEmailDomain: "campus.example", requireVerification: true });
    } finally {
      delete process.env.ALLOWED_EMAIL_DOMAIN;
      delete process.env.REQUIRE_VERIFICATION;
    }
    expect((await request(app).get("/api/config")).body.data.account.allowedEmailDomain).toBeNull();
  });

  test("campus locations can be replaced per deployment", async () => {
    process.env.CAMPUS_LOCATIONS = " Main Gate, Science Block ,, ";
    try {
      const { data } = (await request(app).get("/api/config")).body;
      expect(data.campusLocations).toEqual(["Main Gate", "Science Block"]);
    } finally {
      delete process.env.CAMPUS_LOCATIONS;
    }
  });

  test("the sign-in length follows SESSION_TTL_HOURS", async () => {
    // The cookie lives as long as the token does
    process.env.SESSION_TTL_HOURS = "2";
    try {
      const User = require("../models/user");
      const bcrypt = require("bcrypt");
      await User.create({ name: "Ttl Test", email: "ttl@example.test", password: await bcrypt.hash("password123", 4), studentId: "TTL-1", programme: "X", phone: "0240000099" });
      const res = await request(app).post("/api/auth/login").send({ email: "ttl@example.test", password: "password123" });
      expect(res.status).toBe(200);
      expect(String(res.headers["set-cookie"])).toMatch(/Max-Age=7200/);
    } finally {
      delete process.env.SESSION_TTL_HOURS;
    }
  });
});
