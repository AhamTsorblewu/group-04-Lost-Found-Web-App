const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const User = require("../models/user");

const TOKEN_TTL_HOURS = 12;
const isProd = process.env.NODE_ENV === "production";

// Same options for setting and clearing, or the browser won't clear it
const cookieOptions = {
  httpOnly: true,
  secure: isProd,
  sameSite: isProd ? "none" : "lax",
};

// Used when the email doesn't exist, so a login takes the same time either way
const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", 10);

const isAllowedEmail = (email) => {
  const domain = process.env.ALLOWED_EMAIL_DOMAIN;
  return !domain || email.endsWith(`@${domain.toLowerCase()}`);
};

module.exports.register = async (req, res) => {
  const { name, email, password, studentId, programme, phone } = req.body;

  if (!name || !email || !password || !studentId || !programme || !phone) {
    return res.status(400).json({ message: "All fields are required" });
  }

  const normalisedEmail = String(email).toLowerCase().trim();

  if (!isAllowedEmail(normalisedEmail)) {
    return res
      .status(400)
      .json({ message: `Email must be a @${process.env.ALLOWED_EMAIL_DOMAIN} address` });
  }

  if (String(password).length < 8) {
    return res.status(400).json({ message: "Password must be at least 8 characters" });
  }

  const existing = await User.findOne({
    $or: [{ email: normalisedEmail }, { studentId: String(studentId).trim() }],
  });
  if (existing) {
    return res.status(409).json({ message: "An account with that email or student ID already exists" });
  }

  const user = await User.create({
    name,
    email: normalisedEmail,
    password: await bcrypt.hash(String(password), 10),
    role: "user",
    studentId,
    programme,
    phone,
  });

  return res.status(201).json({ message: "User registered successfully", user });
};

module.exports.login = async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ message: "Email and password are required" });
  }

  const user = await User.findOne({ email: String(email).toLowerCase().trim() }).select("+password");
  const passwordOk = await bcrypt.compare(String(password), user ? user.password : DUMMY_HASH);

  if (!user || !passwordOk) {
    return res.status(401).json({ message: "Invalid email or password" });
  }

  if (user.status === "suspended") {
    return res.status(403).json({ message: "This account has been suspended" });
  }

  const token = jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: `${TOKEN_TTL_HOURS}h`,
  });

  res.cookie("token", token, { ...cookieOptions, maxAge: TOKEN_TTL_HOURS * 60 * 60 * 1000 });
  return res.status(200).json({ message: "User logged in successfully", token, user });
};

module.exports.logout = async (req, res) => {
  res.clearCookie("token", cookieOptions);
  return res.status(200).json({ message: "User logged out successfully" });
};

module.exports.me = async (req, res) => {
  const user = await User.findById(req.user.id);
  return res.status(200).json({ user });
};
