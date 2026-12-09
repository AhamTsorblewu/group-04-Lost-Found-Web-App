const mongoose = require("mongoose");
const Notification = require("../models/notification");

const toPositiveInt = (value, fallback) => {
  const n = Number.parseInt(value, 10);
  return Number.isInteger(n) && n > 0 ? n : fallback;
};

// GET /api/notifications?unread=true&page=&limit=
module.exports.listNotifications = async (req, res) => {
  const filter = { user: req.user.id };
  if (req.query.unread === "true") filter.read = false;

  const limit = Math.min(toPositiveInt(req.query.limit, 20), 50);
  const page = toPositiveInt(req.query.page, 1);

  const [notifications, total, unreadCount] = await Promise.all([
    Notification.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Notification.countDocuments(filter),
    Notification.countDocuments({ user: req.user.id, read: false }),
  ]);

  return res
    .status(200)
    .json({ notifications, total, page, pages: Math.ceil(total / limit), unreadCount });
};

// PATCH /api/notifications/:id/read
module.exports.markRead = async (req, res) => {
  const { id } = req.params;
  const notification = mongoose.isValidObjectId(id)
    ? await Notification.findOneAndUpdate(
        { _id: id, user: req.user.id }, // only your own
        { $set: { read: true } },
        { returnDocument: "after" }
      )
    : null;

  if (!notification) return res.status(404).json({ message: "Notification not found" });
  return res.status(200).json({ notification });
};

// PATCH /api/notifications/read-all
module.exports.markAllRead = async (req, res) => {
  const { modifiedCount } = await Notification.updateMany(
    { user: req.user.id, read: false },
    { $set: { read: true } }
  );
  return res.status(200).json({ message: "All notifications marked as read", updated: modifiedCount });
};
