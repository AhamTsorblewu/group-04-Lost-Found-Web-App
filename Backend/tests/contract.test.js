// The rules served at GET /api/config must be the rules the API actually enforces, and the
// environment example must document every variable the code reads. Both are the kind of thing
// that drifts silently, so they are checked here instead of by eye.
const fs = require("fs");
const path = require("path");
const { api, createUser, foundItem, lostItem, PNG } = require("./helpers");

const configured = async () => (await api().get("/api/config")).body.data;
const long = (n) => "x".repeat(n);
const post = (owner, body) => api().post("/api/items").set(owner.auth).send(body);

describe("/api/config matches what the API enforces", () => {
  let owner;
  beforeEach(async () => {
    owner = await createUser({ isVerified: true });
  });

  test("an item field accepts exactly its advertised length and refuses one more", async () => {
    const { limits } = await configured();
    for (const [field, max] of [
      ["title", limits.itemTitle],
      ["location", limits.itemLocation],
      ["description", limits.itemDescription],
    ]) {
      const ok = await post(owner, foundItem({ [field]: long(max) }));
      expect(ok.status).toBe(201);
      const tooLong = await post(owner, foundItem({ [field]: long(max + 1) }));
      expect(tooLong.status).toBe(400);
      expect(tooLong.body.errors.map((e) => e.field)).toContain(field);
    }
  });

  test("every advertised category is accepted, and one that is not advertised is refused", async () => {
    const { categories } = await configured();
    for (const category of categories) {
      expect((await post(owner, foundItem({ category }))).status).toBe(201);
    }
    expect((await post(owner, foundItem({ category: "Spaceships" }))).status).toBe(400);
  });

  test("the password length limits are the ones registration enforces", async () => {
    const { limits } = await configured();
    const register = (password, n) =>
      api().post("/api/auth/register").send({
        name: "Pw Test",
        email: `pw${n}@example.test`,
        password,
        studentId: `PW-${n}`,
        programme: "X",
        phone: "0240000000",
      });
    expect((await register(long(limits.passwordMin - 1), 1)).status).toBe(400);
    expect((await register(long(limits.passwordMin), 2)).status).toBe(201);
    expect((await register(long(limits.passwordMax), 3)).status).toBe(201);
    expect((await register(long(limits.passwordMax + 1), 4)).status).toBe(400);
  });

  test("the phone pattern sent to browsers is the one the server applies", async () => {
    const { limits } = await configured();
    const browser = new RegExp(`^(?:${limits.phonePattern})$`);
    for (const [phone, valid] of [
      ["0240000000", true],
      ["+233 24 000 0000", true],
      ["024 000-0000", true],
      ["(024) 000-0000", false], // must start with a digit or +
      ["12345", false],
      ["abc0240000", false],
      [`${"1".repeat(limits.phone)}`, true],
      [`${"1".repeat(limits.phone + 1)}`, false],
    ]) {
      expect(browser.test(phone)).toBe(valid);
      const res = await api().patch("/api/users/me").set(owner.auth).send({ phone });
      expect(res.status === 200).toBe(valid);
    }
  });

  test("the upload limits are the ones the middleware enforces", async () => {
    const { uploads } = await configured();
    const withPhotos = (count, size) => {
      let req = api().post("/api/items").set(owner.auth);
      for (const [k, v] of Object.entries(lostItem())) req = req.field(k, v);
      for (let i = 0; i < count; i++) {
        req = req.attach("photos", size ? Buffer.alloc(size) : PNG, { filename: `p${i}.png`, contentType: "image/png" });
      }
      return req;
    };
    expect((await withPhotos(uploads.maxPhotos)).status).toBe(201);
    expect((await withPhotos(uploads.maxPhotos + 1)).status).toBe(400);
    const tooBig = await withPhotos(1, uploads.maxFileBytes + 1);
    expect(tooBig.status).toBe(400);
    expect(tooBig.body.message).toContain(`${uploads.maxFileBytes / 1024 / 1024} MB`);
  });

  test("the open and disputable claim statuses are all real statuses", async () => {
    const { claimStatuses, claimRules } = await configured();
    for (const status of [...claimRules.open, ...claimRules.disputable]) {
      expect(claimStatuses).toContain(status);
    }
  });
});

describe(".env.example", () => {
  const root = path.join(__dirname, "..");
  const sources = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (["node_modules", "tests", "docs", "uploads"].includes(entry.name)) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith(".js")) sources.push(fs.readFileSync(full, "utf8"));
    }
  };
  walk(root);
  const code = sources.join("\n");

  const read = new Set(
    [
      ...code.matchAll(/process\.env\.([A-Z][A-Z0-9_]+)/g),
      ...code.matchAll(/\b(?:raw|wholeNumber|flag|list)\("([A-Z][A-Z0-9_]+)"/g),
      // `const { MONGODB_URI, ADMIN_NAME } = process.env`
      ...[...code.matchAll(/const \{([^}]+)\} = process\.env/g)].flatMap(([, names]) =>
        names.split(",").map((n) => [null, n.trim()])
      ),
      ...code.matchAll(/env\.([A-Z][A-Z0-9_]+)/g),
    ].map((m) => m[1])
  );

  const documented = new Set(
    [...fs.readFileSync(path.join(root, ".env.example"), "utf8").matchAll(/^#?\s*([A-Z][A-Z0-9_]+)=/gm)].map((m) => m[1])
  );

  test("documents every variable the code reads", () => {
    expect([...read].filter((name) => !documented.has(name)).sort()).toEqual([]);
  });

  test("documents no variable that nothing reads", () => {
    expect([...documented].filter((name) => !read.has(name)).sort()).toEqual([]);
  });
});
