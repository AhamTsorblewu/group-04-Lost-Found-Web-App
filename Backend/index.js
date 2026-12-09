require("dotenv").config();

const express = require("express");
const cookieParser = require("cookie-parser");
const cors = require("cors");

const connectDB = require("./config/database");
const { notFound, errorHandler } = require("./middleware/errorHandler");

const REQUIRED_ENV = ["MONGODB_URI", "JWT_SECRET"];
const missing = REQUIRED_ENV.filter((key) => !process.env[key]);
if (missing.length) {
  console.error(`Missing required env vars: ${missing.join(", ")} (see .env.example)`);
  process.exit(1);
}

const app = express();

app.use(cors({ origin: process.env.CLIENT_URL, credentials: true }));
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(cookieParser());
// Express 5 leaves req.body undefined when there's no body; default it so handlers can destructure
app.use((req, res, next) => {
  req.body ??= {};
  next();
});

// Public uploads (item photos) when using local storage. Private files are not in this folder.
const storage = require("./services/storage");
if (storage.name === "local") {
  app.use(
    "/uploads",
    express.static(storage.publicDir, {
      index: false,
      dotfiles: "deny",
      setHeaders: (res) => {
        res.set("X-Content-Type-Options", "nosniff");
        res.set("Cross-Origin-Resource-Policy", "cross-origin"); // frontend runs on another port
      },
    })
  );
}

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

const PORT = process.env.PORT || 3000;

const start = async () => {
  await connectDB();
  app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
  });
};

start();
