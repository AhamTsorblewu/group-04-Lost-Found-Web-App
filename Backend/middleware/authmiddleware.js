const jwt = require("jsonwebtoken");
const { settings } = require("../config/settings");
const RevokedToken = require("../models/revokedToken");
const User = require("../models/user");

const authMiddleware = async (req, res, next) => {
  // Check cookie first, then fall back to Authorization Bearer header
  let token = req.cookies?.token;

  if (!token && req.headers.authorization) {
    const parts = req.headers.authorization.split(" ");
    if (parts.length === 2 && parts[0] === "Bearer") {
      token = parts[1];
    }
  }

  if (!token) {
    return res.status(401).json({ message: "Not authorized" });
  }

  let decoded;
  try {
    decoded = jwt.verify(token, settings.jwtSecret);
  } catch (error) {
    return res.status(401).json({ message: "Invalid token" });
  }

  // Every token the server issues carries an id so that signing out can revoke it. One without
  // an id can't be revoked, so it isn't accepted.
  if (!decoded.jti) {
    return res.status(401).json({ message: "Invalid token" });
  }

  // Re-check the user on every request so deleted/suspended accounts and
  // role changes take effect immediately, not when the token expires. The same goes for a
  // token that was signed out.
  const [user, revoked] = await Promise.all([
    User.findById(decoded.id).select("role status isVerified"),
    RevokedToken.exists({ jti: decoded.jti }),
  ]);
  if (revoked) {
    return res.status(401).json({ message: "This session has ended. Please sign in again" });
  }
  if (!user) {
    return res.status(401).json({ message: "Not authorized" });
  }
  if (user.status === "suspended") {
    return res
      .status(403)
      .json({ message: "This account has been suspended", code: "ACCOUNT_SUSPENDED" });
  }

  req.user = { id: String(user._id), role: user.role, isVerified: user.isVerified };
  req.session = { jti: decoded.jti, expiresAt: new Date(decoded.exp * 1000) };
  next();
};

module.exports = authMiddleware;
