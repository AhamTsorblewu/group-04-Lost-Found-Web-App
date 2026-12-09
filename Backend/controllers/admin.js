// Admin-only endpoints. Mounted behind authMiddleware + requireRole("admin").
const mongoose = require("mongoose");
const AuditLog = require("../models/auditLog");
const Claim = require("../models/claim");
const Item = require("../models/item");
const User = require("../models/user");
const audit = require("../services/audit");
const claimService = require("../services/claimService");
const { notify } = require("../services/notify");
const storage = require("../services/storage");
const { populateClaim, serializeClaim } = require("../utils/claimView");

const { CATEGORIES, TYPES, STATUSES: ITEM_STATUSES } = Item;
const { STATUSES: CLAIM_STATUSES } = Claim;
const VERIFICATION_STATUSES = ["none", "pending", "approved", "rejected"];

const toPositiveInt = (value, fallback) => {
  const n = Number.parseInt(value, 10);
  return Number.isInteger(n) && n > 0 ? n : fallback;
};
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const paging = (query) => {
  const limit = Math.min(toPositiveInt(query.limit, 20), 100);
  const page = toPositiveInt(query.page, 1);
  return { limit, page, skip: (page - 1) * limit };
};

// Adds `key: value` to filter if value is allowed; returns an error message otherwise
const addEnumFilter = (filter, key, value, allowed) => {
  if (value === undefined) return null;
  if (!allowed.includes(value)) return `${key} must be one of: ${allowed.join(", ")}`;
  filter[key] = value;
  return null;
};

// Turns aggregate [{ _id: "x", count }] into { x: count } with every key present
const countsBy = (rows, keys) =>
  Object.fromEntries(keys.map((k) => [k, rows.find((r) => r._id === k)?.count || 0]));

// GET /api/admin/stats — dashboard numbers
module.exports.getStats = async (req, res) => {
  const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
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
    User.aggregate([{ $match: { role: "user" } }, ...groupBy("status")]),
    User.countDocuments({ role: "user", isVerified: true }),
    User.countDocuments({ "verification.status": "pending" }),
    Item.aggregate(groupBy("status")),
    Item.aggregate([{ $match: { status: { $ne: "removed" } } }, ...groupBy("type")]),
    Claim.aggregate(groupBy("status")),
    Item.countDocuments({ createdAt: { $gte: since } }),
    Claim.countDocuments({ createdAt: { $gte: since } }),
    Claim.countDocuments({ history: { $elemMatch: { status: "Returned", at: { $gte: since } } } }),
  ]);

  const users = countsBy(usersByStatus, ["active", "suspended"]);
  const claims = countsBy(claimsByStatus, CLAIM_STATUSES);

  return res.status(200).json({
    users: { total: users.active + users.suspended, ...users, verified, pendingVerifications },
    items: { byStatus: countsBy(itemsByStatus, ITEM_STATUSES), byType: countsBy(itemsByType, TYPES) },
    claims: { byStatus: claims, openDisputes: claims.Disputed },
    last7Days: { newItems, newClaims, itemsReturned: returnedThisWeek },
  });
};

// GET /api/admin/items?type=&category=&status=&q=&page=&limit= — includes removed listings
module.exports.listItems = async (req, res) => {
  const filter = {};
  const error =
    addEnumFilter(filter, "type", req.query.type, TYPES) ||
    addEnumFilter(filter, "category", req.query.category, CATEGORIES) ||
    addEnumFilter(filter, "status", req.query.status, ITEM_STATUSES);
  if (error) return res.status(400).json({ message: error });

  const q = String(req.query.q ?? "").trim();
  if (q) {
    const re = { $regex: escapeRegex(q), $options: "i" };
    filter.$or = [{ title: re }, { ref: re }, { location: re }];
  }

  const { limit, page, skip } = paging(req.query);
  const [items, total] = await Promise.all([
    Item.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .populate("postedBy", "name email isVerified status"),
    Item.countDocuments(filter),
  ]);
  return res.status(200).json({ items, total, page, pages: Math.ceil(total / limit) });
};

// GET /api/admin/claims?status=&q=&page=&limit= — status=Disputed for the disputes screen
module.exports.listClaims = async (req, res) => {
  const filter = {};
  const error = addEnumFilter(filter, "status", req.query.status, CLAIM_STATUSES);
  if (error) return res.status(400).json({ message: error });

  const q = String(req.query.q ?? "").trim();
  if (q) filter.ref = { $regex: escapeRegex(q), $options: "i" };

  const { limit, page, skip } = paging(req.query);
  // Disputes: oldest first, so the longest-waiting get handled first
  const sort = filter.status === "Disputed" ? { "dispute.openedAt": 1 } : { createdAt: -1, _id: -1 };

  const [claims, total] = await Promise.all([
    populateClaim(Claim.find(filter).sort(sort).skip(skip).limit(limit)),
    Claim.countDocuments(filter),
  ]);
  return res.status(200).json({
    claims: claims.map((c) => serializeClaim(c, req.user)),
    total,
    page,
    pages: Math.ceil(total / limit),
  });
};

// PATCH /api/admin/claims/:ref/resolve — { outcome: "approve" | "reject" | "dismiss", note }
module.exports.resolveDispute = async (req, res) => {
  const { outcome } = req.body;
  const note = String(req.body.note ?? "").trim();

  if (!["approve", "reject", "dismiss"].includes(outcome)) {
    return res.status(400).json({ message: 'outcome must be "approve", "reject" or "dismiss"' });
  }
  if (note.length < 5) {
    return res.status(400).json({ message: "Explain the decision in a note (at least 5 characters)" });
  }

  const claim = await claimService.findClaimFor(req.params.ref, req.user);
  const updated = await claimService.resolveDispute({ claim, admin: req.user, outcome, note });

  const populated = await populateClaim(Claim.findById(updated._id));
  return res
    .status(200)
    .json({ message: `Dispute resolved: claim is now ${updated.status}`, claim: serializeClaim(populated, req.user) });
};

// GET /api/admin/users?status=&verification=&q=&page=&limit=
module.exports.listUsers = async (req, res) => {
  const filter = {};
  let error = addEnumFilter(filter, "status", req.query.status, ["active", "suspended"]);
  if (!error && req.query.verification !== undefined) {
    if (!VERIFICATION_STATUSES.includes(req.query.verification)) {
      error = `verification must be one of: ${VERIFICATION_STATUSES.join(", ")}`;
    } else {
      filter["verification.status"] = req.query.verification;
    }
  }
  if (!error && req.query.role !== undefined) error = addEnumFilter(filter, "role", req.query.role, ["user", "admin"]);
  if (error) return res.status(400).json({ message: error });

  const q = String(req.query.q ?? "").trim();
  if (q) {
    const re = { $regex: escapeRegex(q), $options: "i" };
    filter.$or = [{ name: re }, { email: re }, { studentId: re }];
  }

  const { limit, page, skip } = paging(req.query);
  const [users, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit),
    User.countDocuments(filter),
  ]);
  return res.status(200).json({ users, total, page, pages: Math.ceil(total / limit) });
};

// GET /api/admin/verifications?status=pending — the verification queue (oldest first)
module.exports.listVerifications = async (req, res) => {
  const status = req.query.status ?? "pending";
  if (!VERIFICATION_STATUSES.includes(status)) {
    return res.status(400).json({ message: `status must be one of: ${VERIFICATION_STATUSES.join(", ")}` });
  }
  const users = await User.find({ role: "user", "verification.status": status })
    .sort({ "verification.submittedAt": 1 })
    .populate("verification.reviewedBy", "name");
  return res.status(200).json({ users });
};

const findStudent = async (id, res) => {
  const user = mongoose.isValidObjectId(id) ? await User.findById(id) : null;
  if (!user || user.role !== "user") {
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
  const { decision } = req.body;
  const note = req.body.note === undefined ? undefined : String(req.body.note).trim();

  if (!["approve", "reject"].includes(decision)) {
    return res.status(400).json({ message: 'decision must be "approve" or "reject"' });
  }
  if (decision === "reject" && !note) {
    return res.status(400).json({ message: "Tell the student why in a note, so they can fix it" });
  }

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
  const filter = {};
  const error = addEnumFilter(filter, "targetType", req.query.targetType, ["user", "item", "claim"]);
  if (error) return res.status(400).json({ message: error });

  if (req.query.action) {
    // "claim" matches claim.approved, claim.rejected...; "claim.approved" matches exactly
    filter.action = { $regex: `^${escapeRegex(String(req.query.action))}(\\.|$)` };
  }
  if (req.query.actor !== undefined) {
    if (!mongoose.isValidObjectId(req.query.actor)) return res.status(400).json({ message: "Invalid actor id" });
    filter.actor = req.query.actor;
  }

  const { limit, page, skip } = paging(req.query);
  const [entries, total] = await Promise.all([
    AuditLog.find(filter).sort({ at: -1, _id: -1 }).skip(skip).limit(limit).populate("actor", "name email role"),
    AuditLog.countDocuments(filter),
  ]);
  return res.status(200).json({ entries, total, page, pages: Math.ceil(total / limit) });
};
