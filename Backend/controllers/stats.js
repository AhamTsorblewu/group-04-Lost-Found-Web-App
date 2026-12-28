const Item = require("../models/item");
const { ROLES } = require("../config/constants");
const User = require("../models/user");

// GET /api/stats — public numbers for the home page
module.exports.getStats = async (req, res) => {
  const [byTypeAndStatus, students] = await Promise.all([
    Item.aggregate([
      { $match: { status: { $ne: "removed" } } },
      { $group: { _id: { type: "$type", status: "$status" }, count: { $sum: 1 } } },
    ]),
    User.countDocuments({ role: ROLES.USER, status: "active" }),
  ]);

  const count = (match) =>
    byTypeAndStatus
      .filter(({ _id }) => Object.entries(match).every(([k, v]) => _id[k] === v))
      .reduce((sum, row) => sum + row.count, 0);

  return res.status(200).json({
    totalItems: count({}),
    lostItems: count({ type: "lost" }),
    foundItems: count({ type: "found" }),
    activeItems: count({ status: "active" }),
    itemsReunited: count({ status: "returned" }),
    students,
  });
};
