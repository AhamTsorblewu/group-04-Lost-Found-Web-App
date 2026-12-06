const mongoose = require("mongoose");
const Item = require("../models/item");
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

// POST /api/items
module.exports.createItem = async (req, res) => {
  const { type, title, category, description, location, date, images } = req.body;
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
  if (images !== undefined && !(Array.isArray(images) && images.every((i) => typeof i === "string"))) {
    return res.status(400).json({ message: "images must be an array of URLs" });
  }

  const item = new Item({
    type,
    title,
    category,
    description,
    location,
    date,
    images,
    verificationQuestion,
    verificationAnswer,
    postedBy: req.user.id,
  });
  await item.save();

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

  if (Object.keys(updates).length === 0) {
    return res
      .status(400)
      .json({ message: `Nothing to update. Editable fields: ${EDITABLE_FIELDS.join(", ")}` });
  }
  if (item.type === "lost" && (updates.verificationQuestion || updates.verificationAnswer)) {
    return res.status(400).json({ message: "Lost items don't have a verification question" });
  }
  if (updates.verificationAnswer !== undefined && !String(updates.verificationAnswer).trim()) {
    return res.status(400).json({ message: "verificationAnswer can't be empty" });
  }
  if (
    updates.images !== undefined &&
    !(Array.isArray(updates.images) && updates.images.every((i) => typeof i === "string"))
  ) {
    return res.status(400).json({ message: "images must be an array of URLs" });
  }

  item.set(updates);
  await item.save(); // runs validators and re-hashes a changed answer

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

  item.status = "removed";
  await item.save({ validateBeforeSave: false }); // don't block removal on e.g. a now-invalid date
  return res.status(200).json({ message: "Item removed" });
};
