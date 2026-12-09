// Builds the Express app. index.js connects to MongoDB and starts it; tests import it directly.
const express = require("express");
const cookieParser = require("cookie-parser");
const cors = require("cors");
const helmet = require("helmet");
const { rateLimit } = require("express-rate-limit");

const responseShape = require("./middleware/responseShape");
const { notFound, errorHandler } = require("./middleware/errorHandler");
const storage = require("./services/storage");

const MINUTE = 60 * 1000;

const limiter = (max, windowMs, message) =>
  rateLimit({
    windowMs,
    limit: max,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { message },
  });

const createApp = () => {
  const app = express();

  // Behind Render/Railway's proxy, so rate limits see the real client IP
  if (process.env.NODE_ENV === "production") app.set("trust proxy", 1);

  app.use(helmet());
  app.use(cors({ origin: process.env.CLIENT_URL, credentials: true }));

  // Rate limits (per IP). Generous for the API as a whole; strict for login/sign-up
  // to slow down password guessing. Tunable through env, e.g. for tests.
  app.use("/api", limiter(Number(process.env.RATE_LIMIT_MAX) || 300, 15 * MINUTE, "Too many requests, please slow down"));
  const authLimiter = limiter(
    Number(process.env.AUTH_RATE_LIMIT_MAX) || 10,
    15 * MINUTE,
    "Too many login attempts. Try again in 15 minutes"
  );
  app.use("/api/auth/login", authLimiter);
  app.use("/api/auth/register", authLimiter);

  // Request size limits. File uploads have their own limits in middleware/upload.js.
  app.use(express.json({ limit: "100kb" }));
  app.use(express.urlencoded({ extended: false, limit: "100kb" }));
  app.use(cookieParser());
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
