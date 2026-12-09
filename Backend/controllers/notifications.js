// Queries/params are validated by validators/index.js before these run.
const Notification = require("../models/notification");

// GET /api/notifications?unread=true&page=&limit=
module.exports.listNotifications = async (req, res) => {
  const { unread, page, limit } = req.query;
  const filter = { user: req.user.id };
  if (unread === "true") filter.read = false;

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
  const notification = await Notification.findOneAndUpdate(
    { _id: req.params.id, user: req.user.id }, // only your own
    { $set: { read: true } },
    { returnDocument: "after" }
  );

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
