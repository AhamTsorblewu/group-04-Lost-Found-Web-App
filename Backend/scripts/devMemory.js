// Runs the API against a throwaway in-memory MongoDB, for machines without MongoDB
// and for the frontend's end-to-end tests. All data is lost when it stops.
//
//   npm run dev:memory                   # sample items included
//   SEED=false npm run dev:memory        # empty database
//   ADMIN_EMAIL=a@b.com ADMIN_PASSWORD=... ADMIN_NAME=Admin npm run dev:memory
//
// Other settings are read from .env if present.
const { execFileSync } = require("child_process");
const crypto = require("crypto");
const fs = require("fs");
const os = require("os");
const path = require("path");

const root = path.join(__dirname, "..");
process.chdir(root); // so dotenv and the MongoDB binary cache are found
require("dotenv").config();
const { MongoMemoryServer } = require("mongodb-memory-server");

const run = (script) => execFileSync(process.execPath, [script], { stdio: "inherit", env: process.env });

(async () => {
  if (process.env.NODE_ENV === "production") throw new Error("dev:memory is for development only");

  const mongo = await MongoMemoryServer.create();
  process.env.MONGODB_URI = mongo.getUri("findit");
  process.env.JWT_SECRET ||= crypto.randomBytes(32).toString("hex");
  process.env.PORT ||= "3000";
  process.env.SERVER_URL ||= `http://localhost:${process.env.PORT}`;
  process.env.CLIENT_URL ||= "http://localhost:8443";
  // Never write uploads into the repo or a real Cloudinary account from a throwaway run
  process.env.STORAGE_DRIVER = "local";
  process.env.UPLOAD_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "findit-dev-uploads-"));

  if (process.env.SEED !== "false") run("scripts/seed.js");
  if (process.env.ADMIN_EMAIL) run("scripts/createAdmin.js");
  require(path.join(root, "index.js"));
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
