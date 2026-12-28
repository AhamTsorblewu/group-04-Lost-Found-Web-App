// Loads sample lost & found items for development.
//
// Usage (from Backend/):
//   npm run seed            # adds the sample items if they aren't there yet
//   npm run seed -- --reset # deletes the demo users' items and re-adds them
//
// Creates two demo students (password: SEED_PASSWORD or "password123") who
// "post" the items. Only ever touches items posted by those demo accounts.
// Refuses to run when NODE_ENV=production.

require("dotenv").config();

const bcrypt = require("bcrypt");
const mongoose = require("mongoose");
const User = require("../models/user");
const Item = require("../models/item");
const { BCRYPT_ROUNDS } = require("../config/constants");

const DEMO_USERS = [
  {
    name: "Kwame Mensah",
    email: "kwame.demo@example.com",
    studentId: "DEMO-0001",
    programme: "BSc Computer Science",
    phone: "0240000001",
    isVerified: true,
  },
  {
    name: "Akosua Boateng",
    email: "akosua.demo@example.com",
    studentId: "DEMO-0002",
    programme: "BA Economics",
    phone: "0240000002",
    isVerified: false,
  },
];

const daysAgo = (n, hour = 10) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(hour, 0, 0, 0);
  return d;
};

// poster: index into DEMO_USERS
const SAMPLE_ITEMS = [
  {
    type: "found", poster: 0, category: "Electronics", date: daysAgo(1, 14),
    title: "Black HP laptop",
    description: "Black HP laptop in a grey sleeve, left on a desk after a lecture.",
    location: "Balme Library, 2nd floor",
    verificationQuestion: "What sticker is on the lid?", verificationAnswer: "NASA",
  },
  {
    type: "found", poster: 1, category: "ID Cards", date: daysAgo(2, 9),
    title: "Student ID card",
    description: "UG student ID card found near the entrance. Name partly faded.",
    location: "JQB Lecture Hall",
    verificationQuestion: "What is the first name on the card?", verificationAnswer: "Esi",
  },
  {
    type: "lost", poster: 0, category: "Bags", date: daysAgo(3, 17),
    title: "Blue Jansport backpack",
    description: "Navy blue backpack with a calculator and two notebooks inside.",
    location: "Night Market",
  },
  {
    type: "found", poster: 0, category: "Keys", date: daysAgo(3, 8),
    title: "Bunch of keys with red tag",
    description: "Three keys on a ring with a red plastic tag.",
    location: "Commonwealth Hall, Porter's Lodge",
    verificationQuestion: "What is written on the tag?", verificationAnswer: "Room 214",
  },
  {
    type: "lost", poster: 1, category: "Electronics", date: daysAgo(4, 12),
    title: "White AirPods case",
    description: "AirPods Pro case, no earbuds inside. Small scratch on the front.",
    location: "Central Cafeteria",
  },
  {
    type: "found", poster: 1, category: "Books", date: daysAgo(5, 15),
    title: "Microeconomics textbook",
    description: "Hardcover Microeconomics textbook with handwritten notes inside.",
    location: "Department of Economics",
    verificationQuestion: "Whose name is written on the first page?", verificationAnswer: "Yaw",
  },
  {
    type: "lost", poster: 0, category: "Accessories", date: daysAgo(6, 19),
    title: "Silver wristwatch",
    description: "Casio silver wristwatch with a metal strap.",
    location: "University Sports Stadium",
  },
  {
    type: "found", poster: 0, category: "Clothing", date: daysAgo(7, 11),
    title: "Green hoodie",
    description: "Dark green hoodie, size M, left on a bench.",
    location: "Legon Hall Annex",
    verificationQuestion: "What is printed on the back?", verificationAnswer: "Class of 2025",
  },
  {
    type: "lost", poster: 1, category: "ID Cards", date: daysAgo(8, 13),
    title: "Ghana Card",
    description: "Ghana Card in a clear plastic holder.",
    location: "UG Bus Stop, Okponglo",
  },
  {
    type: "found", poster: 1, category: "Accessories", date: daysAgo(9, 16),
    title: "Prescription glasses",
    description: "Black-framed glasses in a brown case.",
    location: "Great Hall",
    verificationQuestion: "What colour is the cloth inside the case?", verificationAnswer: "Blue",
  },
  {
    type: "lost", poster: 0, category: "Other", date: daysAgo(10, 10),
    title: "Water bottle",
    description: "Steel water bottle with university stickers on it.",
    location: "Sarbah Park",
  },
];

const main = async () => {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Refusing to seed a production database");
  }
  if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI is not set");

  const reset = process.argv.includes("--reset");
  await mongoose.connect(process.env.MONGODB_URI);

  const password = await bcrypt.hash(process.env.SEED_PASSWORD || "password123", BCRYPT_ROUNDS);
  const users = [];
  for (const demo of DEMO_USERS) {
    let user = await User.findOne({ email: demo.email });
    if (!user) {
      user = await User.create({ ...demo, password, role: "user" });
      console.log(`Created demo user ${demo.email}`);
    }
    users.push(user);
  }
  const demoIds = users.map((u) => u._id);

  if (reset) {
    const { deletedCount } = await Item.deleteMany({ postedBy: { $in: demoIds } });
    console.log(`Removed ${deletedCount} demo items`);
  } else if (await Item.exists({ postedBy: { $in: demoIds } })) {
    console.log("Demo items already exist. Use --reset to recreate them.");
    return;
  }

  // Oldest first so newer items get higher refs and later createdAt
  const ordered = [...SAMPLE_ITEMS].sort((a, b) => a.date - b.date);
  for (const { poster, ...fields } of ordered) {
    const item = new Item({ ...fields, postedBy: users[poster]._id });
    await item.save();
  }
  console.log(`Seeded ${ordered.length} items`);
};

main()
  .catch((error) => {
    console.error("Failed:", error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
