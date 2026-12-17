// Creates notifications. Best effort: a failed notification is logged, never
// thrown, so it can't undo or break the action that triggered it.
const Notification = require("../models/notification");
const { ROLES } = require("../config/constants");
const User = require("../models/user");

const notify = async (userId, type, message, link) => {
  if (!userId) return;
  try {
    await Notification.create({ user: userId, type, message, link });
  } catch (err) {
    console.error(`Failed to create ${type} notification:`, err.message);
  }
};

const notifyMany = (userIds, type, message, link) =>
  Promise.all([...new Set(userIds.map(String))].map((id) => notify(id, type, message, link)));

const notifyAdmins = async (type, message, link) => {
  try {
    const admins = await User.find({ role: ROLES.ADMIN, status: "active" }).select("_id");
    await notifyMany(
      admins.map((a) => a._id),
      type,
      message,
      link
    );
  } catch (err) {
    console.error(`Failed to notify admins (${type}):`, err.message);
  }
};

module.exports = { notify, notifyMany, notifyAdmins };
