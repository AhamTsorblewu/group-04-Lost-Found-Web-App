// Request bodies/queries/params are validated (types, enums, lengths, dates) by
// validators/index.js before these run. What's left here are the rules that need the database.
const Item = require("../models/item");
const storage = require("../services/storage");
const claimService = require("../services/claimService");
const audit = require("../services/audit");
const { notify } = require("../services/notify");
const { PUBLIC_ITEM_STATUSES, RELATED_ITEMS_LIMIT, UPLOADS } = require("../config/constants");
const { isAdmin, sameId } = require("../utils/permissions");

const MAX_FILES = UPLOADS.maxPhotos;

// Fields the public may see about the poster
const POSTER_FIELDS = "name isVerified";
const EDITABLE_FIELDS = [
  "title",
  "category",
  "description",
  "location",
  "date",
  "verificationQuestion",
  "verificationAnswer",
];

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// ?q= matches part of a word too ("lap" finds a laptop), and listing references
const SEARCH_FIELDS = ["title", "description", "location", "category", "ref"];

const isOwnerOrAdmin = (item, user) => isAdmin(user) || sameId(item.postedBy, user.id);

// Loads an item the public may see, or sends 404 and returns null
const findVisibleItem = async (id, res) => {
  const item = await Item.findOne({ _id: id, status: { $ne: "removed" } }).populate("postedBy", POSTER_FIELDS);
  if (!item) res.status(404).json({ message: "Item not found" });
  return item;
};

// GET /api/items
module.exports.listItems = async (req, res) => {
  const { type, category, q, location, from, to, sort, status, page, limit } = req.query;
  const filter = { status: status === "all" ? { $in: PUBLIC_ITEM_STATUSES } : status };

  if (type) filter.type = type;
  if (category) filter.category = category;
  if (q) {
    const match = { $regex: escapeRegex(q), $options: "i" };
    filter.$or = SEARCH_FIELDS.map((field) => ({ [field]: match }));
  }
  if (location) filter.location = { $regex: escapeRegex(location), $options: "i" };
  if (from || to) {
    filter.date = {};
    if (from) filter.date.$gte = from;
    if (to) filter.date.$lte = to;
  }

  const direction = sort === "oldest" ? 1 : -1;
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

  const LIMIT = RELATED_ITEMS_LIMIT;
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
  const item = await Item.findById(req.params.id);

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

  if (Object.keys(updates).length === 0 && req.body.images === undefined && req.files.length === 0) {
    return res.status(400).json({
      message: `Nothing to update. Editable fields: ${EDITABLE_FIELDS.join(", ")}, images, or new "photos"`,
    });
  }
  if (item.type === "lost" && (updates.verificationQuestion || updates.verificationAnswer)) {
    return res.status(400).json({ message: "Lost items don't have a verification question" });
  }

  // `images` = which of the current photos to keep (and in what order).
  // New uploads in "photos" are added after them.
  const current = [...item.images];
  let kept = current;
  if (req.body.images !== undefined) {
    if (req.body.images.some((url) => !current.includes(url))) {
      return res
        .status(400)
        .json({ message: 'images can only keep existing photos. Upload new ones in "photos"' });
    }
    kept = [...new Set(req.body.images)];
  }
  if (kept.length + req.files.length > MAX_FILES) {
    return res.status(400).json({
      message: `An item can have at most ${MAX_FILES} photos (keeping ${kept.length}, adding ${req.files.length})`,
    });
  }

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

// DELETE /api/items/:id — owner or admin, soft delete. Body: { reason } (optional)
module.exports.deleteItem = async (req, res) => {
  const item = await Item.findById(req.params.id);

  if (!item || item.status === "removed") {
    return res.status(404).json({ message: "Item not found" });
  }
  if (!isOwnerOrAdmin(item, req.user)) {
    return res.status(403).json({ message: "You can only remove your own listings" });
  }

  const { reason } = req.body;
  const byAdmin = !sameId(item.postedBy, req.user.id); // isOwnerOrAdmin passed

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
