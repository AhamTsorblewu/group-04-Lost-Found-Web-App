const mongoose = require("mongoose");

// Session tokens that were signed out before they expired. A JWT can't be taken back, so logout
// records its id (the `jti` claim) here and authMiddleware refuses any token listed.
//
// Entries only matter until the token would have expired anyway, so MongoDB deletes each one
// itself (TTL index on expiresAt). The collection stays as small as the number of sign-outs
// in the last 12 hours.
const revokedTokenSchema = new mongoose.Schema(
  {
    jti: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
  },
  { versionKey: false }
);

module.exports = mongoose.model("RevokedToken", revokedTokenSchema);
