const mongoose = require("mongoose");
const { ROLES, USER_STATUSES, VERIFICATION_STATUSES, LIMITS } = require("../config/constants");

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      required: true,
      select: false, // never returned unless asked for with .select("+password")
    },
    role: {
      type: String,
      enum: Object.values(ROLES),
      default: ROLES.USER,
    },
    // Students must have these; admins may not
    studentId: {
      type: String,
      trim: true,
      required: function () {
        return this.role === ROLES.USER;
      },
    },
    programme: {
      type: String,
      trim: true,
      required: function () {
        return this.role === ROLES.USER;
      },
    },
    phone: {
      type: String,
      trim: true,
      required: function () {
        return this.role === ROLES.USER;
      },
    },
    isVerified: {
      type: Boolean,
      default: false,
    },
    // Student ID verification: the user uploads their student ID, an admin reviews it
    verification: {
      status: {
        type: String,
        enum: VERIFICATION_STATUSES,
        default: "none",
      },
      document: { type: String }, // private storage key, never sent to clients
      submittedAt: { type: Date },
      reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
      reviewedAt: { type: Date },
      note: { type: String, trim: true, maxlength: LIMITS.shortNote },
    },
    status: {
      type: String,
      enum: USER_STATUSES,
      default: "active",
    },
  },
  { timestamps: true }
);

// studentId is unique among users who have one (admins without one don't clash)
userSchema.index(
  { studentId: 1 },
  { unique: true, partialFilterExpression: { studentId: { $type: "string" } } }
);

// Strip secrets from anything sent as JSON
userSchema.set("toJSON", {
  transform: (doc, ret) => {
    delete ret.password;
    delete ret.__v;
    if (ret.verification) {
      ret.verification.hasDocument = Boolean(ret.verification.document);
      delete ret.verification.document;
    }
    return ret;
  },
});

module.exports = mongoose.model("User", userSchema);
