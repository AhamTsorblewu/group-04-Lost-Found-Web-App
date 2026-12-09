const mongoose = require("mongoose");

const TYPES = [
  "claim_received", // finder: someone claimed your item
  "claim_under_review", // claimant: the finder opened your claim
  "claim_approved",
  "claim_rejected",
  "claim_returned",
  "dispute_opened", // the other party + admins
  "dispute_resolved", // both parties
  "listing_removed", // owner: an admin removed your listing
  "verification_approved",
  "verification_rejected",
];

const notificationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    type: { type: String, enum: TYPES, required: true },
    message: { type: String, required: true, maxlength: 500 },
    link: { type: String }, // frontend path, e.g. /claims/CLM-10001
    read: { type: Boolean, default: false },
  },
  { timestamps: true }
);

notificationSchema.index({ user: 1, read: 1, createdAt: -1 });

notificationSchema.set("toJSON", {
  transform: (doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model("Notification", notificationSchema);
module.exports.TYPES = TYPES;
