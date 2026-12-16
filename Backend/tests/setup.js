// Each test file gets its own in-memory MongoDB, emptied after every test.
const fs = require("fs");
const mongoose = require("mongoose");
const { MongoMemoryServer } = require("mongodb-memory-server");

let mongo;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  // The MongoDB driver loads `os` with a dynamic import(), which Jest's CommonJS sandbox
  // doesn't support (the handshake then fails with "Missing required sub-document 'driver'").
  // Handing it `os` directly avoids that. Only needed under Jest; the real server is unaffected.
  await mongoose.connect(mongo.getUri(), { runtimeAdapters: { os: require("os") } });
  // Build unique indexes (email, refs, one claim per user per item) before any test runs
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
});

afterEach(async () => {
  await Promise.all(Object.values(mongoose.connection.collections).map((c) => c.deleteMany({})));
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongo?.stop();
  fs.rmSync(process.env.UPLOAD_DIR, { recursive: true, force: true });
});
