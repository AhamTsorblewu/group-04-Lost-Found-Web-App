const mongoose = require("mongoose");
const User = require("../models/user");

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

  const user = await User.findByIdAndUpdate(id, { status }, { returnDocument: "after" });
  if (!user) {
    return res.status(404).json({ message: "User not found" });
  }
  return res.status(200).json({ message: `User ${status}`, user });
};
