const jwt = require("jsonwebtoken");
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
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch (error) {
    return res.status(401).json({ message: "Invalid token" });
  }

  // Re-check the user on every request so deleted/suspended accounts and
  // role changes take effect immediately, not when the token expires.
  const user = await User.findById(decoded.id).select("role status isVerified");
  if (!user) {
    return res.status(401).json({ message: "Not authorized" });
  }
  if (user.status === "suspended") {
    return res
      .status(403)
      .json({ message: "This account has been suspended", code: "ACCOUNT_SUSPENDED" });
  }

  req.user = { id: String(user._id), role: user.role, isVerified: user.isVerified };
  next();
};

module.exports = authMiddleware;
