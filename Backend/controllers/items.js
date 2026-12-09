const mongoose = require("mongoose");
const Item = require("../models/item");
const storage = require("../services/storage");
const claimService = require("../services/claimService");
const audit = require("../services/audit");
const { notify } = require("../services/notify");
const { MAX_FILES } = require("../middleware/upload");
const { CATEGORIES, TYPES } = Item;

// Fields the public may see about the poster
const POSTER_FIELDS = "name isVerified";
const PUBLIC_STATUSES = ["active", "claimed", "returned"];
const EDITABLE_FIELDS = [
  "title",
  "category",
  "description",
  "location",
  "date",
  "images",
  "verificationQuestion",
  "verificationAnswer",
];

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const parseDate = (value) => {
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
};

const toPositiveInt = (value, fallback) => {
  const n = Number.parseInt(value, 10);
  return Number.isInteger(n) && n > 0 ? n : fallback;
};

// `images` may arrive as a JSON array, a JSON string (multipart) or repeated form fields
const parseUrlList = (value) => {
  if (value === undefined) return undefined;
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (trimmed === "") return [];
    if (trimmed.startsWith("[")) {
      try {
        value = JSON.parse(trimmed);
      } catch {
        return null;
      }
    } else {
      value = [trimmed];
    }
  }
  return Array.isArray(value) && value.every((v) => typeof v === "string") ? value : null;
};

const isOwnerOrAdmin = (item, user) =>
  user.role === "admin" || String(item.postedBy) === String(user.id);

// Loads an item the public may see, or sends 404 and returns null
const findVisibleItem = async (id, res) => {
  const item = mongoose.isValidObjectId(id)
    ? await Item.findOne({ _id: id, status: { $ne: "removed" } }).populate("postedBy", POSTER_FIELDS)
    : null;
  if (!item) res.status(404).json({ message: "Item not found" });
  return item;
};

// GET /api/items
module.exports.listItems = async (req, res) => {
  const { type, category, q, location, from, to, sort = "newest", status = "active" } = req.query;
  const filter = {};

  if (type !== undefined) {
    if (!TYPES.includes(type)) {
      return res.status(400).json({ message: `type must be one of: ${TYPES.join(", ")}` });
    }
    filter.type = type;
  }

  if (category !== undefined) {
    if (!CATEGORIES.includes(category)) {
      return res.status(400).json({ message: `category must be one of: ${CATEGORIES.join(", ")}` });
    }
    filter.category = category;
  }

  if (status === "all") {
    filter.status = { $in: PUBLIC_STATUSES };
  } else if (PUBLIC_STATUSES.includes(status)) {
    filter.status = status;
  } else {
    return res
      .status(400)
      .json({ message: `status must be one of: ${[...PUBLIC_STATUSES, "all"].join(", ")}` });
  }

  if (q && String(q).trim()) {
    filter.$text = { $search: String(q).trim() };
  }

  if (location && String(location).trim()) {
    filter.location = { $regex: escapeRegex(String(location).trim()), $options: "i" };
  }

  if (from !== undefined || to !== undefined) {
    filter.date = {};
    if (from !== undefined) {
      const d = parseDate(from);
      if (!d) return res.status(400).json({ message: "Invalid from date" });
      filter.date.$gte = d;
    }
    if (to !== undefined) {
      const d = parseDate(to);
      if (!d) return res.status(400).json({ message: "Invalid to date" });
      // A bare date like 2026-12-01 means "up to the end of that day"
      if (/^\d{4}-\d{2}-\d{2}$/.test(String(to))) d.setUTCHours(23, 59, 59, 999);
      filter.date.$lte = d;
    }
  }

  if (!["newest", "oldest"].includes(sort)) {
    return res.status(400).json({ message: "sort must be newest or oldest" });
  }
  const direction = sort === "oldest" ? 1 : -1;

  const limit = Math.min(toPositiveInt(req.query.limit, 12), 50);
  const page = toPositiveInt(req.query.page, 1);

  const [items, total] = await Promise.all([
    Item.find(filter)
      .sort({ createdAt: direction, _id: direction })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate("postedBy", POSTER_FIELDS),
    Item.countDocuments(filter),
  ]);

  return res.status(200).json({ items, total, page, pages: Math.ceil(total / limit) });
};

// GET /api/items/:id
module.exports.getItem = async (req, res) => {
  const item = await findVisibleItem(req.params.id, res);
  if (item) res.status(200).json({ item });
};

// GET /api/items/:id/related — same category first, then same type, active only
module.exports.getRelated = async (req, res) => {
  const item = await findVisibleItem(req.params.id, res);
  if (!item) return;

  const LIMIT = 3;
  const base = { _id: { $ne: item._id }, status: "active" };

  const related = await Item.find({ ...base, category: item.category })
    .sort({ createdAt: -1 })
    .limit(LIMIT)
    .populate("postedBy", POSTER_FIELDS);

  if (related.length < LIMIT) {
    const more = await Item.find({
      ...base,
      type: item.type,
      _id: { $nin: [item._id, ...related.map((r) => r._id)] },
    })
      .sort({ createdAt: -1 })
      .limit(LIMIT - related.length)
      .populate("postedBy", POSTER_FIELDS);
    related.push(...more);
  }

  return res.status(200).json({ items: related });
};

// GET /api/items/mine — My Posted Items (includes removed, so owners see history)
module.exports.getMine = async (req, res) => {
  const items = await Item.find({ postedBy: req.user.id }).sort({ createdAt: -1 });
  return res.status(200).json({ items });
};

// POST /api/items — JSON, or multipart with up to 5 files in field "photos"
module.exports.createItem = async (req, res) => {
  const { type, title, category, description, location, date } = req.body;
  const { verificationQuestion, verificationAnswer } = req.body;

  if (!TYPES.includes(type)) {
    return res.status(400).json({ message: 'type must be "lost" or "found"' });
  }
  if (!title || !category || !description || !location || !date) {
    return res
      .status(400)
      .json({ message: "title, category, description, location and date are required" });
  }
  if (type === "found" && (!verificationQuestion || !verificationAnswer)) {
    return res.status(400).json({
      message: "Found items need a verificationQuestion and verificationAnswer",
    });
  }
  if (req.body.images !== undefined) {
    return res
      .status(400)
      .json({ message: 'Photos must be uploaded as files in the multipart field "photos"' });
  }

  const item = new Item({
    type,
    title,
    category,
    description,
    location,
    date,
    verificationQuestion,
    verificationAnswer,
    postedBy: req.user.id,
  });

  // Validate before uploading, so a bad form doesn't leave orphaned files behind
  await item.validate();

  item.images = await storage.savePublicMany(req.files, "items");
  try {
    await item.save();
  } catch (err) {
    await storage.removePublicMany(item.images);
    throw err;
  }

  return res.status(201).json({ message: "Item posted", item });
};

// PATCH /api/items/:id — owner or admin
module.exports.updateItem = async (req, res) => {
  const { id } = req.params;
  const item = mongoose.isValidObjectId(id) ? await Item.findById(id) : null;

  if (!item || item.status === "removed") {
    return res.status(404).json({ message: "Item not found" });
  }
  if (!isOwnerOrAdmin(item, req.user)) {
    return res.status(403).json({ message: "You can only edit your own listings" });
  }
  if (item.status === "returned") {
    return res.status(400).json({ message: "Returned items can't be edited" });
  }
  if (req.body.type !== undefined && req.body.type !== item.type) {
    return res.status(400).json({ message: "type can't be changed. Post a new item instead" });
  }

  const updates = Object.fromEntries(
    EDITABLE_FIELDS.filter((f) => req.body[f] !== undefined).map((f) => [f, req.body[f]])
  );

  if (Object.keys(updates).length === 0 && req.files.length === 0) {
    return res.status(400).json({
      message: `Nothing to update. Editable fields: ${EDITABLE_FIELDS.join(", ")}, or new "photos"`,
    });
  }
  if (item.type === "lost" && (updates.verificationQuestion || updates.verificationAnswer)) {
    return res.status(400).json({ message: "Lost items don't have a verification question" });
  }
  if (updates.verificationAnswer !== undefined && !String(updates.verificationAnswer).trim()) {
    return res.status(400).json({ message: "verificationAnswer can't be empty" });
  }

  // `images` = which of the current photos to keep (and in what order).
  // New uploads in "photos" are added after them.
  const current = [...item.images];
  let kept = current;
  if (updates.images !== undefined) {
    kept = parseUrlList(updates.images);
    if (!kept) {
      return res.status(400).json({ message: "images must be a list of the item's current image URLs" });
    }
    if (kept.some((url) => !current.includes(url))) {
      return res
        .status(400)
        .json({ message: 'images can only keep existing photos. Upload new ones in "photos"' });
    }
    kept = [...new Set(kept)];
  }
  if (kept.length + req.files.length > MAX_FILES) {
    return res.status(400).json({
      message: `An item can have at most ${MAX_FILES} photos (keeping ${kept.length}, adding ${req.files.length})`,
    });
  }
  delete updates.images;

  item.set(updates);
  await item.validate(); // fail before uploading anything

  const added = await storage.savePublicMany(req.files, "items");
  item.images = [...kept, ...added];
  try {
    await item.save(); // re-hashes a changed answer
  } catch (err) {
    await storage.removePublicMany(added);
    throw err;
  }

  // Delete photos that were dropped, only once the item no longer points at them
  await storage.removePublicMany(current.filter((url) => !kept.includes(url)));

  return res.status(200).json({ message: "Item updated", item });
};

// DELETE /api/items/:id — owner or admin, soft delete
module.exports.deleteItem = async (req, res) => {
  const { id } = req.params;
  const item = mongoose.isValidObjectId(id) ? await Item.findById(id) : null;

  if (!item || item.status === "removed") {
    return res.status(404).json({ message: "Item not found" });
  }
  if (!isOwnerOrAdmin(item, req.user)) {
    return res.status(403).json({ message: "You can only remove your own listings" });
  }

  const reason = req.body.reason === undefined ? undefined : String(req.body.reason).trim();
  const byAdmin = String(item.postedBy) !== String(req.user.id); // isOwnerOrAdmin passed

  item.status = "removed";
  await item.save({ validateBeforeSave: false }); // don't block removal on e.g. a now-invalid date
  await claimService.rejectOpenClaimsForItem(item._id, "The listing was removed");

  await audit({
    actor: req.user.id,
    action: byAdmin ? "item.removed_by_admin" : "item.removed",
    targetType: "item",
    target: item._id,
    targetRef: item.ref,
    note: reason,
  });
  if (byAdmin) {
    await notify(
      item.postedBy,
      "listing_removed",
      `An admin removed your listing "${item.title}" (${item.ref})${reason ? `: ${reason}` : "."}`,
      "/my-items"
    );
  }
  return res.status(200).json({ message: "Item removed" });
};
