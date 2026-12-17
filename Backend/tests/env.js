// Runs before each test file loads any app code. Tests never read .env.
const fs = require("fs");
const os = require("os");
const path = require("path");

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test-secret-not-for-production";
process.env.SERVER_URL = "http://localhost:3999";
process.env.STORAGE_DRIVER = "local";
process.env.UPLOAD_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "findit-test-uploads-"));
// High limits so tests aren't rate limited; app.test.js checks the limiter separately
process.env.RATE_LIMIT_MAX = "100000";
process.env.AUTH_RATE_LIMIT_MAX = "100000";
process.env.REGISTER_RATE_LIMIT_MAX = "100000";
delete process.env.ALLOWED_EMAIL_DOMAIN;
delete process.env.REQUIRE_VERIFICATION;
delete process.env.CLIENT_URL;
