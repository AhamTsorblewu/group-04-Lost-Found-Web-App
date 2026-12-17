// Admin-only endpoints. Mounted behind authMiddleware + requireRole("admin").
// Queries/bodies/params are validated by validators/index.js before these run.
const AuditLog = require("../models/auditLog");
const Claim = require("../models/claim");
const Item = require("../models/item");
const User = require("../models/user");
const audit = require("../services/audit");
const claimService = require("../services/claimService");
const { notify } = require("../services/notify");
const storage = require("../services/storage");
const { populateClaim, serializeClaim } = require("../utils/claimView");
const {
  ROLES,
  USER_STATUSES,
  ITEM_TYPES: TYPES,
  ITEM_STATUSES,
  CLAIM_STATUSES,
  ACTIVITY_DAYS,
} = require("../config/constants");

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const contains = (q) => ({ $regex: escapeRegex(q), $options: "i" });

// Runs a paginated find + count and sends { [key]: docs, total, page, pages }
const sendPage = async (res, key, model, filter, { page, limit }, { sort, populate, map } = {}) => {
  let query = model.find(filter).sort(sort || { createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit);
  if (populate) query = populate(query);
  const [docs, total] = await Promise.all([query, model.countDocuments(filter)]);
  return res.status(200).json({ [key]: map ? docs.map(map) : docs, total, page, pages: Math.ceil(total / limit) });
};

// Turns aggregate [{ _id: "x", count }] into { x: count } with every key present
const countsBy = (rows, keys) =>
  Object.fromEntries(keys.map((k) => [k, rows.find((r) => r._id === k)?.count || 0]));

const DAY_MS = 24 * 60 * 60 * 1000;
const dayKey = (date) => date.toISOString().slice(0, 10);

// Items posted and claims returned on each of the last ACTIVITY_DAYS UTC days (today last),
// zeros included
const dailyActivity = async () => {
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const from = new Date(today.getTime() - (ACTIVITY_DAYS - 1) * DAY_MS);
  const perDay = (field) => ({ $dateToString: { format: "%Y-%m-%d", date: field, timezone: "UTC" } });

  const [posted, returned] = await Promise.all([
    Item.aggregate([
      { $match: { createdAt: { $gte: from } } },
      { $group: { _id: perDay("$createdAt"), count: { $sum: 1 } } },
    ]),
    Claim.aggregate([
      { $unwind: "$history" },
      { $match: { "history.status": "Returned", "history.at": { $gte: from } } },
      { $group: { _id: perDay("$history.at"), count: { $sum: 1 } } },
    ]),
  ]);

  return Array.from({ length: ACTIVITY_DAYS }, (_, i) => {
    const date = dayKey(new Date(from.getTime() + i * DAY_MS));
    return {
      date,
      posted: posted.find((r) => r._id === date)?.count || 0,
      returned: returned.find((r) => r._id === date)?.count || 0,
    };
  });
};

// GET /api/admin/stats — dashboard numbers
module.exports.getStats = async (req, res) => {
  const since = new Date(Date.now() - ACTIVITY_DAYS * DAY_MS);
  const groupBy = (field) => [{ $group: { _id: `$${field}`, count: { $sum: 1 } } }];

  const [
    usersByStatus,
    verified,
    pendingVerifications,
    itemsByStatus,
    itemsByType,
    claimsByStatus,
    newItems,
    newClaims,
    returnedThisWeek,
  ] = await Promise.all([
    User.aggregate([{ $match: { role: ROLES.USER } }, ...groupBy("status")]),
    User.countDocuments({ role: ROLES.USER, isVerified: true }),
    User.countDocuments({ "verification.status": "pending" }),
    Item.aggregate(groupBy("status")),
    Item.aggregate([{ $match: { status: { $ne: "removed" } } }, ...groupBy("type")]),
    Claim.aggregate(groupBy("status")),
    Item.countDocuments({ createdAt: { $gte: since } }),
    Claim.countDocuments({ createdAt: { $gte: since } }),
    Claim.countDocuments({ history: { $elemMatch: { status: "Returned", at: { $gte: since } } } }),
  ]);

  const users = countsBy(usersByStatus, USER_STATUSES);
  const claims = countsBy(claimsByStatus, CLAIM_STATUSES);

  return res.status(200).json({
    users: { total: users.active + users.suspended, ...users, verified, pendingVerifications },
    items: { byStatus: countsBy(itemsByStatus, ITEM_STATUSES), byType: countsBy(itemsByType, TYPES) },
    claims: { byStatus: claims, openDisputes: claims.Disputed },
    // "last7Days" is the name the API has always used; windowDays is the actual length
    last7Days: { newItems, newClaims, itemsReturned: returnedThisWeek },
    windowDays: ACTIVITY_DAYS,
    daily: await dailyActivity(),
  });
};

// GET /api/admin/items?type=&category=&status=&q=&page=&limit= — includes removed listings
module.exports.listItems = async (req, res) => {
  const { type, category, status, q } = req.query;
  const filter = {};
  if (type) filter.type = type;
  if (category) filter.category = category;
  if (status) filter.status = status;
  if (q) filter.$or = [{ title: contains(q) }, { ref: contains(q) }, { location: contains(q) }];

  return sendPage(res, "items", Item, filter, req.query, {
    populate: (query) => query.populate("postedBy", "name email isVerified status"),
  });
};

// GET /api/admin/claims?status=&q=&page=&limit= — status=Disputed for the disputes screen
module.exports.listClaims = async (req, res) => {
  const { status, q } = req.query;
  const filter = {};
  if (status) filter.status = status;
  if (q) filter.ref = contains(q);

  return sendPage(res, "claims", Claim, filter, req.query, {
    // Disputes: oldest first, so the longest-waiting get handled first
    sort: status === "Disputed" ? { "dispute.openedAt": 1 } : undefined,
    populate: populateClaim,
    map: (c) => serializeClaim(c, req.user),
  });
};

// PATCH /api/admin/claims/:ref/resolve — { outcome: "approve" | "reject" | "dismiss", note }
module.exports.resolveDispute = async (req, res) => {
  const { outcome, note } = req.body;
  const claim = await claimService.findClaimFor(req.params.ref, req.user);
  const updated = await claimService.resolveDispute({ claim, admin: req.user, outcome, note });

  const populated = await populateClaim(Claim.findById(updated._id));
  return res
    .status(200)
    .json({ message: `Dispute resolved: claim is now ${updated.status}`, claim: serializeClaim(populated, req.user) });
};

// GET /api/admin/users?status=&verification=&role=&q=&page=&limit=
module.exports.listUsers = async (req, res) => {
  const { status, verification, role, q } = req.query;
  const filter = {};
  if (status) filter.status = status;
  if (verification) filter["verification.status"] = verification;
  if (role) filter.role = role;
  if (q) filter.$or = [{ name: contains(q) }, { email: contains(q) }, { studentId: contains(q) }];

  return sendPage(res, "users", User, filter, req.query);
};

// GET /api/admin/verifications?status=pending — the verification queue (oldest first)
module.exports.listVerifications = async (req, res) => {
  const users = await User.find({ role: ROLES.USER, "verification.status": req.query.status })
    .sort({ "verification.submittedAt": 1 })
    .populate("verification.reviewedBy", "name");
  return res.status(200).json({ users });
};

const findStudent = async (id, res) => {
  const user = await User.findById(id);
  if (!user || user.role !== ROLES.USER) {
    res.status(404).json({ message: "User not found" });
    return null;
  }
  return user;
};

// GET /api/admin/verifications/:userId/document — the uploaded student ID (private file)
module.exports.getVerificationDocument = async (req, res) => {
  const user = await findStudent(req.params.userId, res);
  if (!user) return;
  if (!user.verification?.document) return res.status(404).json({ message: "No document uploaded" });
  return storage.sendPrivate(res, user.verification.document);
};

// PATCH /api/admin/verifications/:userId — { decision: "approve" | "reject", note }
module.exports.reviewVerification = async (req, res) => {
  const { decision, note } = req.body;
  const user = await findStudent(req.params.userId, res);
  if (!user) return;

  const approved = decision === "approve";
  const updated = await User.findOneAndUpdate(
    { _id: user._id, "verification.status": "pending" },
    {
      $set: {
        isVerified: approved,
        "verification.status": approved ? "approved" : "rejected",
        "verification.reviewedBy": req.user.id,
        "verification.reviewedAt": new Date(),
        "verification.note": note,
      },
    },
    { returnDocument: "after" }
  );
  if (!updated) return res.status(409).json({ message: "This user has no verification waiting for review" });

  await notify(
    updated._id,
    approved ? "verification_approved" : "verification_rejected",
    approved
      ? "Your student ID was verified. Your profile now shows a verified badge."
      : `Your student ID verification was rejected: ${note}. You can upload a new one.`,
    "/profile"
  );
  await audit({
    actor: req.user.id,
    action: approved ? "verification.approved" : "verification.rejected",
    targetType: "user",
    target: updated._id,
    targetRef: updated.email,
    note,
  });
  return res.status(200).json({ message: `Verification ${updated.verification.status}`, user: updated });
};

// GET /api/admin/audit?action=&targetType=&actor=&page=&limit=
module.exports.listAudit = async (req, res) => {
  const { action, targetType, actor } = req.query;
  const filter = {};
  if (targetType) filter.targetType = targetType;
  if (actor) filter.actor = actor;
  // "claim" matches claim.approved, claim.rejected...; "claim.approved" matches exactly
  if (action) filter.action = { $regex: `^${escapeRegex(action)}(\\.|$)` };

  return sendPage(res, "entries", AuditLog, filter, req.query, {
    sort: { at: -1, _id: -1 },
    populate: (query) => query.populate("actor", "name email role"),
  });
};
