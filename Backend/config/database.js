const mongoose = require("mongoose");
const { settings } = require("./settings");

const connectDB = async () => {
  try {
    await mongoose.connect(settings.mongodbUri);
    console.log("MongoDB connected");
  } catch (error) {
    console.error("MongoDB connection failed:", error.message);
    process.exit(1);
  }
};

module.exports = connectDB;
