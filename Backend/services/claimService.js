// All claim state changes live here, so rules (and later notifications and the
// audit log) are in one place. Controllers only parse input and shape output.
//
// Status flow:
//   Pending -> Under Review (finder opens it) -> Approved -> Returned
//                                             \-> Rejected
//   Any of Pending / Under Review / Approved / Rejected -> Disputed (admin resolves, Phase 5)
const mongoose = require("mongoose");
const Claim = require("../models/claim");
const Item = require("../models/item");
const storage = require("./storage");
const httpError = require("../utils/httpError");

const { OPEN_STATUSES } = Claim;
const DISPUTABLE_STATUSES = ["Pending", "Under Review", "Approved", "Rejected"];

const historyEntry = (status, by, note) => ({ status, by: by || null, note, at: new Date() });

// Atomically move a claim from one of `from` to `to`. Returns the updated claim or null
// if it was no longer in one of `from` (someone else changed it first).
const transition = (claimId, from, to, by, note) =>
  Claim.findOneAndUpdate(
    { _id: claimId, status: { $in: from } },
    { $set: { status: to }, $push: { history: historyEntry(to, by, note) } },
    { returnDocument: "after" }
  );

const conflict = () => httpError(409, "This claim was changed by someone else. Reload and try again");

// Loads a claim by ref if `user` is the claimant, the finder or an admin; otherwise 404
// (not 403, so refs can't be probed).
const findClaimFor = async (ref, user) => {
  if (!/^CLM-\d+$/i.test(String(ref))) throw httpError(404, "Claim not found");
  const claim = await Claim.findOne({ ref: String(ref).toUpperCase() });
  if (!claim) throw httpError(404, "Claim not found");

  const isParty = [String(claim.claimant), String(claim.finder)].includes(String(user.id));
  if (!isParty && user.role !== "admin") throw httpError(404, "Claim not found");
  return claim;
};

const requireFinder = (claim, user) => {
  if (String(claim.finder) !== String(user.id)) {
    throw httpError(403, "Only the person who found the item can do this");
  }
};

// POST /api/items/:id/claims
const createClaim = async ({ itemId, user, answer, details, files }) => {
  const item = mongoose.isValidObjectId(itemId)
    ? await Item.findById(itemId).select("+verificationAnswer")
    : null;

  if (!item || item.status === "removed") throw httpError(404, "Item not found");
  if (item.type !== "found") throw httpError(400, "Only found items can be claimed");
  if (item.status !== "active") throw httpError(409, "This item is no longer open for claims");
  if (String(item.postedBy) === String(user.id)) {
    throw httpError(400, "You can't claim an item you posted");
  }
  if (await Claim.exists({ item: item._id, claimant: user.id })) {
    throw httpError(409, "You have already claimed this item");
  }

  const claim = new Claim({
    item: item._id,
    claimant: user.id,
    finder: item.postedBy,
    answer,
    answerMatches: await item.checkVerificationAnswer(answer),
    details,
    history: [historyEntry("Pending", user.id, "Claim submitted")],
  });
  await claim.validate(); // before uploading anything

  claim.proofFiles = await storage.savePrivateMany(files, "proofs");
  try {
    await claim.save();
  } catch (err) {
    await storage.removePrivateMany(claim.proofFiles);
    if (err.code === 11000 && err.keyPattern?.item) {
      throw httpError(409, "You have already claimed this item"); // lost a race with a double submit
    }
    throw err;
  }
  return claim;
};

// The finder opening a claim moves it from Pending to Under Review
const markUnderReview = async (claim, user) => {
  if (claim.status !== "Pending" || String(claim.finder) !== String(user.id)) return claim;
  return (
    (await transition(claim._id, ["Pending"], "Under Review", user.id, "The finder is reviewing your claim")) ||
    (await Claim.findById(claim._id))
  );
};

// PATCH /api/claims/:ref/review
const reviewClaim = async ({ claim, user, decision, note }) => {
  requireFinder(claim, user);
  if (!OPEN_STATUSES.includes(claim.status)) {
    throw httpError(409, `A claim that is ${claim.status} can't be reviewed`);
  }

  if (decision === "reject") {
    const updated = await transition(claim._id, OPEN_STATUSES, "Rejected", user.id, note);
    if (!updated) throw conflict();
    return updated;
  }

  // Approve: reserve the item first, so two claims can never both be approved
  const item = await Item.findOneAndUpdate(
    { _id: claim.item, status: "active" },
    { $set: { status: "claimed" } },
    { returnDocument: "after" }
  );
  if (!item) throw httpError(409, "This item is no longer available");

  const approved = await transition(claim._id, OPEN_STATUSES, "Approved", user.id, note);
  if (!approved) {
    await Item.updateOne({ _id: claim.item, status: "claimed" }, { $set: { status: "active" } });
    throw conflict();
  }

  // Every other open claim on the item is rejected
  await Claim.updateMany(
    { item: claim.item, _id: { $ne: claim._id }, status: { $in: OPEN_STATUSES } },
    {
      $set: { status: "Rejected" },
      $push: { history: historyEntry("Rejected", null, "Another claim for this item was approved") },
    }
  );

  return approved;
};

// PATCH /api/claims/:ref/returned
const markReturned = async ({ claim, user, note }) => {
  requireFinder(claim, user);
  if (claim.status !== "Approved") {
    throw httpError(409, "Only an approved claim can be marked as returned");
  }

  const updated = await transition(
    claim._id,
    ["Approved"],
    "Returned",
    user.id,
    note || "Item handed back to its owner"
  );
  if (!updated) throw conflict();

  await Item.updateOne({ _id: claim.item }, { $set: { status: "returned" } });
  return updated;
};

// POST /api/claims/:ref/dispute
const openDispute = async ({ claim, user, reason }) => {
  const isParty = [String(claim.claimant), String(claim.finder)].includes(String(user.id));
  if (!isParty) throw httpError(403, "Only the claimant or the finder can open a dispute");
  if (!DISPUTABLE_STATUSES.includes(claim.status)) {
    throw httpError(409, `A claim that is ${claim.status} can't be disputed`);
  }

  const updated = await transition(claim._id, DISPUTABLE_STATUSES, "Disputed", user.id, reason);
  if (!updated) throw conflict();
  return updated;
};

// When a listing is removed, its undecided claims are closed
const rejectOpenClaimsForItem = (itemId, note) =>
  Claim.updateMany(
    { item: itemId, status: { $in: OPEN_STATUSES } },
    { $set: { status: "Rejected" }, $push: { history: historyEntry("Rejected", null, note) } }
  );

module.exports = {
  rejectOpenClaimsForItem,
  findClaimFor,
  createClaim,
  markUnderReview,
  reviewClaim,
  markReturned,
  openDispute,
};
