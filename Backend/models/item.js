const bcrypt = require("bcrypt");
const mongoose = require("mongoose");
const { nextSeq } = require("./counter");

const CATEGORIES = [
  "Electronics",
  "ID Cards",
  "Bags",
  "Clothing",
  "Books",
  "Keys",
  "Accessories",
  "Other",
];
const TYPES = ["lost", "found"];
const STATUSES = ["active", "claimed", "returned", "removed"];

// Answers are compared case- and whitespace-insensitively ("Blue " == "blue")
const normaliseAnswer = (answer) => String(answer).trim().toLowerCase().replace(/\s+/g, " ");

const isFound = function () {
  return this.type === "found";
};

const itemSchema = new mongoose.Schema(
  {
    ref: { type: String, unique: true }, // set automatically, e.g. FND-24081
    type: { type: String, enum: TYPES, required: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    category: { type: String, enum: CATEGORIES, required: true },
    description: { type: String, required: true, trim: true, maxlength: 2000 },
    location: { type: String, required: true, trim: true, maxlength: 200 },
    date: {
      type: Date,
      required: true,
      validate: {
        // allow a minute of clock skew
        validator: (value) => value.getTime() <= Date.now() + 60 * 1000,
        message: "date can't be in the future",
      },
    },
    images: {
      type: [String],
      default: [],
      validate: { validator: (arr) => arr.length <= 5, message: "At most 5 images" },
    },
    status: { type: String, enum: STATUSES, default: "active" },
    postedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },

    // Found items only. The question is shown to claimants; the answer is
    // stored hashed and never returned.
    verificationQuestion: { type: String, trim: true, maxlength: 300, required: isFound },
    verificationAnswer: { type: String, select: false, required: isFound },
  },
  { timestamps: true }
);

itemSchema.index({ title: "text", description: "text", location: "text" });
itemSchema.index({ type: 1, category: 1, status: 1, createdAt: -1 });
itemSchema.index({ postedBy: 1, createdAt: -1 });

itemSchema.pre("validate", async function () {
  // Lost items don't have a secret question
  if (this.type === "lost") {
    this.verificationQuestion = undefined;
    this.verificationAnswer = undefined;
  }
});

// pre("save") runs after validation, so failed posts don't use up a ref number
itemSchema.pre("save", async function () {
  if (!this.ref) {
    const prefix = this.type === "found" ? "FND" : "LST";
    this.ref = `${prefix}-${await nextSeq("item", 24001)}`;
  }
  if (this.isModified("verificationAnswer") && this.verificationAnswer) {
    this.verificationAnswer = await bcrypt.hash(normaliseAnswer(this.verificationAnswer), 10);
  }
});

// For Phase 4 (claims). The item must be loaded with .select("+verificationAnswer").
itemSchema.methods.checkVerificationAnswer = function (answer) {
  if (!this.verificationAnswer) return Promise.resolve(false);
  return bcrypt.compare(normaliseAnswer(answer), this.verificationAnswer);
};

itemSchema.set("toJSON", {
  transform: (doc, ret) => {
    delete ret.verificationAnswer;
    delete ret.__v;
    return ret;
  },
});

const Item = mongoose.model("Item", itemSchema);

module.exports = Item;
module.exports.CATEGORIES = CATEGORIES;
module.exports.TYPES = TYPES;
module.exports.STATUSES = STATUSES;
