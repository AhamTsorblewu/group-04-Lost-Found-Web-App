// Use after authMiddleware on routes for posting and claiming.
// Only enforced when REQUIRE_VERIFICATION=true, so the team can decide whether
// unverified students may post or claim (ROADMAP decision #4). Admins are exempt.
const { settings } = require("../config/settings");
const { isAdmin } = require("../utils/permissions");

const requireVerified = (req, res, next) => {
  if (!settings.requireVerification) return next();
  if (isAdmin(req.user) || req.user.isVerified) return next();
  return res.status(403).json({
    message: "Please verify your student ID before doing this",
    code: "VERIFICATION_REQUIRED",
  });
};

module.exports = requireVerified;
