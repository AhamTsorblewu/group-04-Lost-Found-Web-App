const bcrypt = require("bcrypt");
const mongoose = require("mongoose");
const { nextSeq } = require("./counter");
const {
  ITEM_CATEGORIES: CATEGORIES,
  ITEM_TYPES: TYPES,
  ITEM_STATUSES: STATUSES,
  CLOCK_SKEW_MS,
  BCRYPT_ROUNDS,
  LIMITS,
  REFS,
  UPLOADS,
} = require("../config/constants");

// Answers are compared case- and whitespace-insensitively ("Blue " == "blue")
const normaliseAnswer = (answer) => String(answer).trim().toLowerCase().replace(/\s+/g, " ");

const isFound = function () {
  return this.type === "found";
};

const itemSchema = new mongoose.Schema(
  {
    ref: { type: String, unique: true }, // set automatically, e.g. FND-24001
    type: { type: String, enum: TYPES, required: true },
    title: { type: String, required: true, trim: true, maxlength: LIMITS.itemTitle },
    category: { type: String, enum: CATEGORIES, required: true },
    description: { type: String, required: true, trim: true, maxlength: LIMITS.itemDescription },
    location: { type: String, required: true, trim: true, maxlength: LIMITS.itemLocation },
    date: {
      type: Date,
      required: true,
      validate: {
        validator: (value) => value.getTime() <= Date.now() + CLOCK_SKEW_MS,
        message: "date can't be in the future",
      },
    },
    images: {
      type: [String],
      default: [],
      validate: {
        validator: (arr) => arr.length <= UPLOADS.maxPhotos,
        message: `At most ${UPLOADS.maxPhotos} images`,
      },
    },
    status: { type: String, enum: STATUSES, default: "active" },
    postedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },

    // Found items only. The question is shown to claimants; the answer is
    // stored hashed and never returned.
    verificationQuestion: {
      type: String,
      trim: true,
      maxlength: LIMITS.verificationQuestion,
      required: isFound,
    },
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
    const { prefix, start } = REFS[this.type];
    this.ref = `${prefix}-${await nextSeq("item", start)}`;
  }
  if (this.isModified("verificationAnswer") && this.verificationAnswer) {
    this.verificationAnswer = await bcrypt.hash(normaliseAnswer(this.verificationAnswer), BCRYPT_ROUNDS);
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
