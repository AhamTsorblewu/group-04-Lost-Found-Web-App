require("dotenv").config();

const connectDB = require("./config/database");

const { settings } = require("./config/settings");

const REQUIRED_ENV = ["MONGODB_URI", "JWT_SECRET"];
const missing = REQUIRED_ENV.filter((key) => !process.env[key]);
if (missing.length) {
  console.error(`Missing required env vars: ${missing.join(", ")}`);
  process.exit(1);
}

const { errors, warnings } = require("./config/checkEnv")();
warnings.forEach((warning) => console.warn(`Config warning: ${warning}`));
if (errors.length) {
  errors.forEach((error) => console.error(`Config error: ${error}`));
  process.exit(1);
}

// Required after the env check: storage config is read when the app is built
const createApp = require("./app");

// checkEnv has already refused a PORT that isn't a number
const PORT = settings.port;

const start = async () => {
  await connectDB();
  const server = createApp().listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
  });
  // Without this a busy port or a bad address is reported as a crash with no explanation
  server.on("error", (error) => {
    console.error(`Could not listen on port ${PORT}: ${error.message}`);
    process.exit(1);
  });
};

start().catch((error) => {
  console.error("Could not start the server:", error.message);
  process.exit(1);
});
