// One-off script to create (or promote) an admin account.
//
// Usage (from Backend/):
//   ADMIN_NAME="Jane Doe" ADMIN_EMAIL=admin@example.com ADMIN_PASSWORD='a-long-password' npm run create-admin
//
// The variables can also be put in .env. If the email already belongs to a user,
// that user is promoted to admin and their password is left unchanged.

require("dotenv").config();

const bcrypt = require("bcrypt");
const mongoose = require("mongoose");
const User = require("../models/user");

const main = async () => {
  const { MONGODB_URI, ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;

  if (!MONGODB_URI) throw new Error("MONGODB_URI is not set");
  if (!ADMIN_EMAIL) throw new Error("ADMIN_EMAIL is not set");

  await mongoose.connect(MONGODB_URI);

  const email = ADMIN_EMAIL.toLowerCase().trim();
  const existing = await User.findOne({ email });

  if (existing) {
    if (existing.role === "admin") {
      console.log(`${email} is already an admin. Nothing to do.`);
    } else {
      existing.role = "admin";
      await existing.save();
      console.log(`Promoted ${email} to admin.`);
    }
    return;
  }

  if (!ADMIN_NAME) throw new Error("ADMIN_NAME is not set");
  if (!ADMIN_PASSWORD || ADMIN_PASSWORD.length < 8) {
    throw new Error("ADMIN_PASSWORD must be set and at least 8 characters");
  }

  await User.create({
    name: ADMIN_NAME,
    email,
    password: await bcrypt.hash(ADMIN_PASSWORD, 10),
    role: "admin",
    isVerified: true,
  });
  console.log(`Created admin ${email}.`);
};

main()
  .catch((error) => {
    console.error("Failed:", error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
