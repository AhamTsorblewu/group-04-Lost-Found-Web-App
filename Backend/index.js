require("dotenv").config();

const connectDB = require("./config/database");

const REQUIRED_ENV = ["MONGODB_URI", "JWT_SECRET"];
const missing = REQUIRED_ENV.filter((key) => !process.env[key]);
if (missing.length) {
  console.error(`Missing required env vars: ${missing.join(", ")}`);
  process.exit(1);
}

// Required after the env check: storage config is read when the app is built
const createApp = require("./app");

const PORT = process.env.PORT || 3000;

const start = async () => {
  await connectDB();
  createApp().listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
  });
};

start();
