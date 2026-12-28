const mongoose = require("mongoose");
const { AUDIT_TARGET_TYPES } = require("../config/constants");

// Who did what, for the admin audit trail. Entries are only ever added, never edited.
const auditLogSchema = new mongoose.Schema(
  {
    actor: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null }, // null = system
    action: { type: String, required: true }, // e.g. "claim.approved", "user.suspended"
    targetType: { type: String, enum: AUDIT_TARGET_TYPES, required: true },
    target: { type: mongoose.Schema.Types.ObjectId, required: true },
    targetRef: { type: String }, // human-readable: CLM-10001, FND-24012, an email...
    note: { type: String, maxlength: 1000 },
    at: { type: Date, default: Date.now },
  },
  { versionKey: false }
);

auditLogSchema.index({ at: -1 });
auditLogSchema.index({ action: 1, at: -1 });
auditLogSchema.index({ actor: 1, at: -1 });
auditLogSchema.index({ target: 1, at: -1 });

module.exports = mongoose.model("AuditLog", auditLogSchema);
