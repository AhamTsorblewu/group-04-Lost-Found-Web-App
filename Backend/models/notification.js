const mongoose = require("mongoose");
const { NOTIFICATION_TYPES: TYPES } = require("../config/constants");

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
