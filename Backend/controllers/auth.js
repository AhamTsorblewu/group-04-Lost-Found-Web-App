// Request bodies are validated (and trimmed/lowercased) by validators/index.js before these run.
const bcrypt = require("bcrypt");
const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const { BCRYPT_ROUNDS, ROLES } = require("../config/constants");
const { settings } = require("../config/settings");
const RevokedToken = require("../models/revokedToken");
const User = require("../models/user");

const isProd = settings.isProduction;

// Same options for setting and clearing, or the browser won't clear it
const cookieOptions = {
  httpOnly: true,
  secure: isProd,
  sameSite: isProd ? "none" : "lax",
};

// Used when the email doesn't exist, so a login takes the same time either way
const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", BCRYPT_ROUNDS);

const isAllowedEmail = (email) => {
  const domain = settings.allowedEmailDomain;
  return !domain || email.endsWith(`@${domain}`);
};

module.exports.register = async (req, res) => {
  const { name, email, password, studentId, programme, phone } = req.body;

  if (!isAllowedEmail(email)) {
    return res
      .status(400)
      .json({ message: `Email must be a @${settings.allowedEmailDomain} address` });
  }

  const existing = await User.findOne({ $or: [{ email }, { studentId }] });
  if (existing) {
    return res.status(409).json({ message: "An account with that email or student ID already exists" });
  }

  const user = await User.create({
    name,
    email,
    password: await bcrypt.hash(password, BCRYPT_ROUNDS),
    role: ROLES.USER,
    studentId,
    programme,
    phone,
  });

  return res.status(201).json({ message: "User registered successfully", user });
};

module.exports.login = async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email }).select("+password");
  const passwordOk = await bcrypt.compare(password, user ? user.password : DUMMY_HASH);

  if (!user || !passwordOk) {
    return res.status(401).json({ message: "Invalid email or password" });
  }

  if (user.status === "suspended") {
    return res
      .status(403)
      .json({ message: "This account has been suspended", code: "ACCOUNT_SUSPENDED" });
  }

  // The jwtid lets logout revoke this one token (see models/revokedToken.js)
  const ttlHours = settings.sessionTtlHours;
  const token = jwt.sign({ id: user._id, role: user.role }, settings.jwtSecret, {
    expiresIn: `${ttlHours}h`,
    jwtid: crypto.randomUUID(),
  });

  // The token travels only in the httpOnly cookie. It is deliberately not in the response body,
  // where a script could read it.
  res.cookie("token", token, { ...cookieOptions, maxAge: ttlHours * 60 * 60 * 1000 });
  return res.status(200).json({ message: "User logged in successfully", user });
};

// Revokes the token this request came with, so a copy of it stops working at once, then clears
// the cookie. Other sessions of the same user (another device) are not affected.
module.exports.logout = async (req, res) => {
  await RevokedToken.updateOne(
    { jti: req.session.jti },
    { $setOnInsert: { expiresAt: req.session.expiresAt } },
    { upsert: true }
  );
  res.clearCookie("token", cookieOptions);
  return res.status(200).json({ message: "User logged out successfully" });
};

module.exports.me = async (req, res) => {
  const user = await User.findById(req.user.id);
  return res.status(200).json({ user });
};
