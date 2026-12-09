const mongoose = require("mongoose");
const User = require("../models/user");
const audit = require("../services/audit");
const storage = require("../services/storage");

const EDITABLE_FIELDS = ["name", "phone", "programme"];

// PATCH /api/users/me — update own profile (only whitelisted fields)
module.exports.updateMe = async (req, res) => {
  const updates = {};
  for (const field of EDITABLE_FIELDS) {
    if (req.body[field] !== undefined) {
      const value = String(req.body[field]).trim();
      if (!value) {
        return res.status(400).json({ message: `${field} cannot be empty` });
      }
      updates[field] = value;
    }
  }

  if (Object.keys(updates).length === 0) {
    return res
      .status(400)
      .json({ message: `Nothing to update. Editable fields: ${EDITABLE_FIELDS.join(", ")}` });
  }

  const user = await User.findByIdAndUpdate(req.user.id, updates, {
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
  const { status } = req.body;

  if (!["active", "suspended"].includes(status)) {
    return res.status(400).json({ message: 'status must be "active" or "suspended"' });
  }
  if (!mongoose.isValidObjectId(id)) {
    return res.status(400).json({ message: "Invalid user id" });
  }
  if (id === String(req.user.id)) {
    return res.status(400).json({ message: "You can't change your own status" });
  }

  const note = req.body.note === undefined ? undefined : String(req.body.note).trim();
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
  if (user.role === "admin") {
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
