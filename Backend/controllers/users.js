// Request bodies/params are validated by validators/index.js before these run.
const { ROLES } = require("../config/constants");
const User = require("../models/user");
const audit = require("../services/audit");
const storage = require("../services/storage");
const { sameId } = require("../utils/permissions");

// PATCH /api/users/me — name, phone, programme (the schema drops any other field)
module.exports.updateMe = async (req, res) => {
  const user = await User.findByIdAndUpdate(req.user.id, req.body, {
    returnDocument: "after",
    runValidators: true,
  });
  return res.status(200).json({ message: "Profile updated", user });
};

// GET /api/users — admin: list all users (password is select:false)
module.exports.listUsers = async (req, res) => {
  const users = await User.find().sort({ createdAt: -1 });
  return res.status(200).json({ users });
};

// PATCH /api/users/:id/status — admin: suspend / reactivate
module.exports.updateStatus = async (req, res) => {
  const { id } = req.params;
  const { status, note } = req.body;

  if (sameId(id, req.user.id)) {
    return res.status(400).json({ message: "You can't change your own status" });
  }

  const user = await User.findByIdAndUpdate(id, { status }, { returnDocument: "after" });
  if (!user) {
    return res.status(404).json({ message: "User not found" });
  }

  await audit({
    actor: req.user.id,
    action: status === "suspended" ? "user.suspended" : "user.reactivated",
    targetType: "user",
    target: user._id,
    targetRef: user.email,
    note,
  });
  return res.status(200).json({ message: `User ${status}`, user });
};

// POST /api/users/me/verification — multipart, one file (student ID photo or PDF) in "document"
module.exports.submitVerification = async (req, res) => {
  const file = req.files[0];
  if (!file) {
    return res.status(400).json({ message: 'Upload a photo or PDF of your student ID in the field "document"' });
  }

  const user = await User.findById(req.user.id);
  if (user.role === ROLES.ADMIN) {
    return res.status(400).json({ message: "Admins don't need student verification" });
  }
  if (user.isVerified) {
    return res.status(400).json({ message: "Your account is already verified" });
  }
  if (user.verification?.status === "pending") {
    return res.status(409).json({ message: "Your verification is already waiting for review" });
  }

  const oldDocument = user.verification?.document;
  const document = await storage.savePrivate(file, "verifications");

  // Only update if nobody else changed the status meanwhile (e.g. a double submit)
  const updated = await User.findOneAndUpdate(
    { _id: user._id, "verification.status": { $ne: "pending" }, isVerified: false },
    { $set: { verification: { status: "pending", document, submittedAt: new Date() } } },
    { returnDocument: "after" }
  );
  if (!updated) {
    await storage.removePrivate(document);
    return res.status(409).json({ message: "Your verification is already waiting for review" });
  }
  if (oldDocument) await storage.removePrivate(oldDocument);

  return res.status(200).json({ message: "Submitted. An admin will review your student ID", user: updated });
};
