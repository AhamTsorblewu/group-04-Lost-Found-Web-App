const mongoose = require("mongoose");
const { nextSeq } = require("./counter");
const {
  CLAIM_STATUSES: STATUSES,
  OPEN_CLAIM_STATUSES: OPEN_STATUSES,
  DISPUTE_OUTCOMES,
  LIMITS,
  REFS,
} = require("../config/constants");

const historySchema = new mongoose.Schema(
  {
    status: { type: String, enum: STATUSES, required: true },
    at: { type: Date, default: Date.now },
    by: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null }, // null = system
    note: { type: String, trim: true, maxlength: LIMITS.note },
  },
  { _id: false }
);

const claimSchema = new mongoose.Schema(
  {
    ref: { type: String, unique: true }, // set automatically, e.g. CLM-10528
    item: { type: mongoose.Schema.Types.ObjectId, ref: "Item", required: true },
    claimant: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    finder: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },

    // Layer 1: the claimant's answer to the secret question, and whether it matched.
    // This is what the claimant typed, never the finder's real answer.
    answer: { type: String, required: true, trim: true, maxlength: LIMITS.claimAnswer },
    answerMatches: { type: Boolean, required: true },

    // Layer 3: private details only the owner would know (marks, contents...)
    details: { type: String, required: true, trim: true, maxlength: LIMITS.claimDetails },

    // Layer 2: proof of ownership. Private storage keys, never public URLs.
    proofFiles: { type: [String], default: [] },

    status: { type: String, enum: STATUSES, default: "Pending" },
    history: { type: [historySchema], default: [] },

    // Set when a dispute is opened; the resolution fields are filled in by an admin
    dispute: {
      type: new mongoose.Schema(
        {
          openedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
          reason: { type: String, required: true, trim: true, maxlength: LIMITS.note },
          openedAt: { type: Date, default: Date.now },
          previousStatus: { type: String, enum: STATUSES, required: true },
          outcome: { type: String, enum: DISPUTE_OUTCOMES },
          resolvedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
          resolvedAt: { type: Date },
          resolutionNote: { type: String, trim: true, maxlength: LIMITS.note },
        },
        { _id: false }
      ),
      default: undefined,
    },
  },
  { timestamps: true }
);

// One claim per person per item, ever. Stops guessing the secret answer by re-claiming.
claimSchema.index({ item: 1, claimant: 1 }, { unique: true });
claimSchema.index({ claimant: 1, createdAt: -1 });
claimSchema.index({ finder: 1, createdAt: -1 });
claimSchema.index({ item: 1, status: 1 });

// pre("save") runs after validation, so failed claims don't use up a ref number
claimSchema.pre("save", async function () {
  if (!this.ref) {
    this.ref = `${REFS.claim.prefix}-${await nextSeq("claim", REFS.claim.start)}`;
  }
});

const Claim = mongoose.model("Claim", claimSchema);

module.exports = Claim;
module.exports.STATUSES = STATUSES;
module.exports.OPEN_STATUSES = OPEN_STATUSES;
