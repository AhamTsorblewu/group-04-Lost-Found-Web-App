// Shared test helpers: an app instance, quick ways to create users/items/claims, and file fixtures.
const bcrypt = require("bcrypt");
const request = require("supertest");
const createApp = require("../app");
const User = require("../models/user");

const app = createApp();
const api = () => request(app);

const PASSWORD = "password123";
let counter = 0;

// The session token a login response set in its cookie
const tokenFromResponse = (res) =>
  /(?:^|[;\s])token=([^;]+)/.exec((res.headers["set-cookie"] || []).join(";"))?.[1];

// Creates a user directly in the DB and logs them in. Returns { user, token, auth }.
// `auth` is a header object for supertest: api().get(...).set(auth)
const createUser = async (overrides = {}) => {
  counter += 1;
  const isAdmin = overrides.role === "admin";
  const user = await User.create({
    name: `Test User ${counter}`,
    email: `user${counter}@test.com`,
    password: await bcrypt.hash(PASSWORD, 4), // low cost keeps tests fast
    role: "user",
    ...(isAdmin ? {} : { studentId: `ST${counter}`, programme: "BSc Computer Science", phone: "0240000000" }),
    ...overrides,
  });

  const res = await api().post("/api/auth/login").send({ email: user.email, password: PASSWORD });
  if (res.status !== 200) throw new Error(`Login failed in test helper: ${JSON.stringify(res.body)}`);
  // The token is only in the cookie, never in the response body
  const token = tokenFromResponse(res);
  return { user, token, auth: { Authorization: `Bearer ${token}` } };
};

const createAdmin = (overrides = {}) => createUser({ role: "admin", isVerified: true, ...overrides });

const daysAgo = (n) => new Date(Date.now() - n * 24 * 60 * 60 * 1000).toISOString();

const foundItem = (overrides = {}) => ({
  type: "found",
  title: "Black HP laptop",
  category: "Electronics",
  description: "Left on a desk after a lecture",
  location: "Balme Library",
  date: daysAgo(1),
  verificationQuestion: "What sticker is on the lid?",
  verificationAnswer: "NASA",
  ...overrides,
});

const lostItem = (overrides = {}) => ({
  type: "lost",
  title: "Blue backpack",
  category: "Bags",
  description: "Navy backpack with notebooks",
  location: "Night Market",
  date: daysAgo(2),
  ...overrides,
});

// Posts an item through the API and returns it (from the { data: { item } } envelope)
const postItem = async (owner, body) => {
  const res = await api().post("/api/items").set(owner.auth).send(body);
  if (res.status !== 201) throw new Error(`postItem failed: ${JSON.stringify(res.body)}`);
  return res.body.data.item;
};

// Submits a claim (multipart, like the frontend will) and returns the claim
const postClaim = async (claimant, itemId, { answer = "NASA", details = "Scratch near the hinge", proof = [] } = {}) => {
  let req = api().post(`/api/items/${itemId}/claims`).set(claimant.auth).field("answer", answer).field("details", details);
  for (const file of proof) req = req.attach("proof", file.buffer, file.name);
  const res = await req;
  if (res.status !== 201) throw new Error(`postClaim failed: ${JSON.stringify(res.body)}`);
  return res.body.data.claim;
};

// Minimal files with real magic bytes
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(64, 1)]);
const JPG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(64, 2)]);
const PDF = Buffer.from("%PDF-1.4\n% test document\n");
const FAKE_PNG = Buffer.from("<html><script>alert(1)</script></html>");

// Turns an upload URL (relative like /uploads/items/x.png, or absolute) into a path supertest can request
const pathOf = (url) => new URL(url, "http://localhost").pathname;

module.exports = {
  app,
  api,
  createUser,
  createAdmin,
  daysAgo,
  foundItem,
  lostItem,
  postItem,
  postClaim,
  pathOf,
  tokenFromResponse,
  PASSWORD,
  PNG,
  JPG,
  PDF,
  FAKE_PNG,
};
