// Builds the Express app. index.js connects to MongoDB and starts it; tests import it directly.
const express = require("express");
const cookieParser = require("cookie-parser");
const cors = require("cors");
const helmet = require("helmet");
const { rateLimit, ipKeyGenerator } = require("express-rate-limit");

const csrf = require("./middleware/csrf");
const responseShape = require("./middleware/responseShape");
const { notFound, errorHandler } = require("./middleware/errorHandler");
const storage = require("./services/storage");

const MINUTE = 60 * 1000;

const limiter = (max, windowMs, message, options = {}) =>
  rateLimit({
    windowMs,
    limit: max,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { message },
    ...options,
  });

// "1" or "2" (proxies in front of the app), or "true"/"false"; unset means none, except in production
const trustProxy = () => {
  const value = process.env.TRUST_PROXY;
  if (value === undefined || value === "") return process.env.NODE_ENV === "production" ? 1 : false;
  if (value === "true" || value === "false") return value === "true";
  return /^\d+$/.test(value) ? Number(value) : value;
};

// A browser's Origin header never ends in "/", so "https://app.example/" would match nothing
// and CORS would fail with no hint why. Unset means no cross-origin access at all.
const clientOrigin = () => process.env.CLIENT_URL?.trim().replace(/\/+$/, "") || undefined;

const createApp = () => {
  const app = express();

  // Behind Render/Railway's proxy, so rate limits see the real client IP
  app.set("trust proxy", trustProxy());

  app.use(helmet());
  app.use(cors({ origin: clientOrigin(), credentials: true }));

  // A generous limit for the API as a whole (one page load makes several requests, and a
  // campus can share one IP). The sign-in and sign-up limits are stricter and further down.
  app.use("/api", limiter(Number(process.env.RATE_LIMIT_MAX) || 1500, 15 * MINUTE, "Too many requests, please slow down"));

  // Request size limits. File uploads have their own limits in middleware/upload.js.
  app.use(express.json({ limit: "100kb" }));
  app.use(express.urlencoded({ extended: false, limit: "100kb" }));
  app.use(cookieParser());
  app.use("/api", csrf);
  // Express 5 leaves req.body undefined when there's no body; default it so handlers can destructure
  app.use((req, res, next) => {
    req.body ??= {};
    next();
  });

  // Public uploads (item photos) when using local storage. Private files are not in this folder.
  if (storage.name === "local") {
    app.use(
      "/uploads",
      express.static(storage.publicDir, {
        index: false,
        dotfiles: "deny",
        setHeaders: (res) => {
          res.set("X-Content-Type-Options", "nosniff");
          res.set("Cross-Origin-Resource-Policy", "cross-origin"); // frontend runs on another origin
        },
      })
    );
  }

  // Password guessing. Only failed attempts count, so signing in normally never uses it up.
  // One limit per account and address, so one student can't be locked out from everywhere, and
  // a wider one per address, so a single machine can't try many accounts.
  const attempts = Number(process.env.AUTH_RATE_LIMIT_MAX) || 10;
  const loginMessage = "Too many login attempts. Try again in 15 minutes";
  const email = (req) => String(req.body?.email ?? "").trim().toLowerCase().slice(0, 254);
  app.use(
    "/api/auth/login",
    limiter(attempts, 15 * MINUTE, loginMessage, {
      skipSuccessfulRequests: true,
      keyGenerator: (req) => `${ipKeyGenerator(req.ip)}|${email(req)}`,
    }),
    limiter(attempts * 5, 15 * MINUTE, loginMessage, {
      skipSuccessfulRequests: true,
      keyGenerator: (req) => ipKeyGenerator(req.ip),
    })
  );
  app.use(
    "/api/auth/register",
    limiter(
      Number(process.env.REGISTER_RATE_LIMIT_MAX) || 20,
      60 * MINUTE,
      "Too many accounts created from this connection. Try again later",
      { keyGenerator: (req) => ipKeyGenerator(req.ip) }
    )
  );

  app.use(responseShape);

  app.get("/api/health", (req, res) => {
    res.status(200).json({ ok: true });
  });

  app.use("/api/auth", require("./routes/auth"));
  app.use("/api/users", require("./routes/users"));
  app.use("/api/items", require("./routes/items"));
  app.use("/api/claims", require("./routes/claims"));
  app.use("/api/notifications", require("./routes/notifications"));
  app.use("/api/admin", require("./routes/admin"));
  app.get("/api/stats", require("./controllers/stats").getStats);

  app.use(notFound);
  app.use(errorHandler);

  return app;
};

module.exports = createApp;
