const request = require("supertest");
const checkEnv = require("../config/checkEnv");
const createApp = require("../app");

const production = (overrides = {}) => ({
  NODE_ENV: "production",
  JWT_SECRET: "x".repeat(64),
  CLIENT_URL: "https://findit.example",
  STORAGE_DRIVER: "cloudinary",
  TRUST_PROXY: "1",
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
