// All claim state changes live here, so the rules, notifications and audit log
// are in one place. Controllers only parse input and shape output.
//
// Status flow:
//   Pending -> Under Review (finder opens it) -> Approved -> Returned
//                                             \-> Rejected
//   Pending / Under Review / Approved / Rejected -> Disputed -> (admin) Approved / Rejected / back
const mongoose = require("mongoose");
const Claim = require("../models/claim");
const Item = require("../models/item");
const storage = require("./storage");
const audit = require("./audit");
const { notify, notifyAdmins } = require("./notify");
const httpError = require("../utils/httpError");
const {
  REFS,
  DISPUTABLE_CLAIM_STATUSES: DISPUTABLE_STATUSES,
  CLAIM_SYSTEM_NOTES,
} = require("../config/constants");
const { isAdmin, sameId } = require("../utils/permissions");

const { OPEN_STATUSES } = Claim;
const CLAIM_REF = new RegExp(`^${REFS.claim.prefix}-\\d+$`, "i");

const historyEntry = (status, by, note) => ({ status, by: by || null, note, at: new Date() });
const claimLink = (ref) => `/claims/${ref}`;

const auditClaim = (claim, actor, action, note) =>
  audit({ actor, action, targetType: "claim", target: claim._id, targetRef: claim.ref, note });

const itemTitle = async (itemId) => (await Item.findById(itemId).select("title"))?.title || "an item";

// Atomically move a claim from one of `from` to `to`. Returns the updated claim or null
// if it was no longer in one of `from` (someone else changed it first).
const transition = (claimId, from, to, by, note, extraSet = {}) =>
  Claim.findOneAndUpdate(
    { _id: claimId, status: { $in: from } },
    { $set: { status: to, ...extraSet }, $push: { history: historyEntry(to, by, note) } },
    { returnDocument: "after" }
  );

const conflict = () => httpError(409, "This claim was changed by someone else. Reload and try again");

// Rejects other undecided claims on an item and tells each claimant
const rejectOthers = async (itemId, exceptClaimId, note, title) => {
  const others = await Claim.find({
    item: itemId,
    _id: { $ne: exceptClaimId },
    status: { $in: OPEN_STATUSES },
  }).select("_id ref claimant");

  for (const other of others) {
    const rejected = await transition(other._id, OPEN_STATUSES, "Rejected", null, note);
    if (rejected) {
      await notify(
        rejected.claimant,
        "claim_rejected",
        `Your claim ${rejected.ref} for "${title}" was closed: ${note}`,
        claimLink(rejected.ref)
      );
      await auditClaim(rejected, null, "claim.rejected", note);
    }
  }
};

// Loads a claim by ref if `user` is the claimant, the finder or an admin; otherwise 404
// (not 403, so refs can't be probed).
const findClaimFor = async (ref, user) => {
  if (!CLAIM_REF.test(String(ref))) throw httpError(404, "Claim not found");
  const claim = await Claim.findOne({ ref: String(ref).toUpperCase() });
  if (!claim) throw httpError(404, "Claim not found");

  const isParty = sameId(claim.claimant, user.id) || sameId(claim.finder, user.id);
  if (!isParty && !isAdmin(user)) throw httpError(404, "Claim not found");
  return claim;
};

const requireFinder = (claim, user) => {
  if (!sameId(claim.finder, user.id)) {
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
  if (sameId(item.postedBy, user.id)) {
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
    history: [historyEntry("Pending", user.id, CLAIM_SYSTEM_NOTES.submitted)],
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

  await notify(
    item.postedBy,
    "claim_received",
    `Someone claimed "${item.title}" (${claim.ref}). Review it to approve or reject.`,
    claimLink(claim.ref)
  );
  await auditClaim(claim, user.id, "claim.submitted");
  return claim;
};

// The finder opening a claim moves it from Pending to Under Review
const markUnderReview = async (claim, user) => {
  if (claim.status !== "Pending" || !sameId(claim.finder, user.id)) return claim;

  const updated = await transition(
    claim._id,
    ["Pending"],
    "Under Review",
    user.id,
    CLAIM_SYSTEM_NOTES.underReview
  );
  if (!updated) return Claim.findById(claim._id);

  await notify(
    updated.claimant,
    "claim_under_review",
    `The finder is reviewing your claim ${updated.ref} for "${await itemTitle(updated.item)}".`,
    claimLink(updated.ref)
  );
  return updated;
};

// PATCH /api/claims/:ref/review
const reviewClaim = async ({ claim, user, decision, note }) => {
  requireFinder(claim, user);
  if (!OPEN_STATUSES.includes(claim.status)) {
    throw httpError(409, `A claim that is ${claim.status} can't be reviewed`);
  }
  const title = await itemTitle(claim.item);

  if (decision === "reject") {
    const updated = await transition(claim._id, OPEN_STATUSES, "Rejected", user.id, note);
    if (!updated) throw conflict();
    await notify(
      updated.claimant,
      "claim_rejected",
      `Your claim ${updated.ref} for "${title}" was rejected. You can open a dispute if you think this is wrong.`,
      claimLink(updated.ref)
    );
    await auditClaim(updated, user.id, "claim.rejected", note);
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

  await notify(
    approved.claimant,
    "claim_approved",
    `Your claim ${approved.ref} for "${title}" was approved! Open it to see the finder's contact details.`,
    claimLink(approved.ref)
  );
  await auditClaim(approved, user.id, "claim.approved", note);
  await rejectOthers(claim.item, claim._id, "Another claim for this item was approved", title);

  return approved;
};

// PATCH /api/claims/:ref/returned
const markReturned = async ({ claim, user, note }) => {
  requireFinder(claim, user);
  if (claim.status !== "Approved") {
    throw httpError(409, "Only an approved claim can be marked as returned");
  }

  // Only an item still being held can be handed back: a listing that was removed meanwhile
  // must stay removed (not reappear as "returned")
  const item = await Item.findOneAndUpdate(
    { _id: claim.item, status: "claimed" },
    { $set: { status: "returned" } },
    { returnDocument: "after" }
  );
  if (!item) throw httpError(409, "This listing was removed, so it can't be marked as returned");

  const updated = await transition(
    claim._id,
    ["Approved"],
    "Returned",
    user.id,
    note || "Item handed back to its owner"
  );
  if (!updated) {
    await Item.updateOne({ _id: claim.item, status: "returned" }, { $set: { status: "claimed" } });
    throw conflict();
  }

  await notify(
    updated.claimant,
    "claim_returned",
    `"${await itemTitle(updated.item)}" has been marked as returned to you (${updated.ref}).`,
    claimLink(updated.ref)
  );
  await auditClaim(updated, user.id, "claim.returned", note);
  return updated;
};

// POST /api/claims/:ref/dispute
const openDispute = async ({ claim, user, reason }) => {
  const isClaimant = sameId(claim.claimant, user.id);
  const isFinder = sameId(claim.finder, user.id);
  if (!isClaimant && !isFinder) {
    throw httpError(403, "Only the claimant or the finder can open a dispute");
  }
  if (!DISPUTABLE_STATUSES.includes(claim.status)) {
    throw httpError(409, `A claim that is ${claim.status} can't be disputed`);
  }

  const updated = await transition(claim._id, [claim.status], "Disputed", user.id, reason, {
    dispute: { openedBy: user.id, reason, openedAt: new Date(), previousStatus: claim.status },
  });
  if (!updated) throw conflict();

  const title = await itemTitle(updated.item);
  const otherParty = isClaimant ? updated.finder : updated.claimant;
  await notify(
    otherParty,
    "dispute_opened",
    `A dispute was opened on claim ${updated.ref} for "${title}". An admin will review it.`,
    claimLink(updated.ref)
  );
  await notifyAdmins(
    "dispute_opened",
    `New dispute on claim ${updated.ref} for "${title}".`,
    `/admin/claims/${updated.ref}`
  );
  await auditClaim(updated, user.id, "dispute.opened", reason);
  return updated;
};

// PATCH /api/admin/claims/:ref/resolve
//   approve -> the claimant gets the item (any other approved claim on it is rejected)
//   reject  -> the claim is rejected; if it was holding the item, the item is reopened
//   dismiss -> the dispute is dropped and the claim goes back to its previous status
const resolveDispute = async ({ claim, admin, outcome, note }) => {
  if (claim.status !== "Disputed") throw httpError(409, "This claim is not disputed");

  const previous = claim.dispute?.previousStatus;
  const item = await Item.findById(claim.item);
  if (!item) throw httpError(404, "The item for this claim no longer exists");

  let target;
  if (outcome === "approve") {
    if (item.status === "returned") {
      throw httpError(409, "This item was already handed over to someone else. Resolve it offline");
    }
    if (item.status === "removed") throw httpError(409, "This listing was removed");
    target = "Approved";
  } else if (outcome === "reject") {
    target = "Rejected";
  } else {
    target = previous;
    // A claim can't go back to being undecided if the item has gone to someone else meanwhile
    if (OPEN_STATUSES.includes(previous) && item.status !== "active") target = "Rejected";
    // ...and can't go back to Approved if another claim was approved meanwhile
    if (
      previous === "Approved" &&
      (await Claim.exists({ item: item._id, _id: { $ne: claim._id }, status: { $in: ["Approved", "Returned"] } }))
    ) {
      target = "Rejected";
    }
  }

  const resolution = {
    "dispute.outcome": outcome,
    "dispute.resolvedBy": admin.id,
    "dispute.resolvedAt": new Date(),
    "dispute.resolutionNote": note,
  };
  const updated = await transition(
    claim._id,
    ["Disputed"],
    target,
    admin.id,
    `Dispute resolved by an admin: ${note}`,
    resolution
  );
  if (!updated) throw conflict();

  const title = item.title;
  if (target === "Approved") {
    // This claimant now holds the item; anyone else who held it loses it
    const displaced = await Claim.find({
      item: item._id,
      _id: { $ne: claim._id },
      status: "Approved",
    }).select("_id");
    for (const other of displaced) {
      const rejected = await transition(other._id, ["Approved"], "Rejected", admin.id, `An admin awarded this item to another claimant: ${note}`);
      if (rejected) {
        await notify(rejected.claimant, "claim_rejected", `Your claim ${rejected.ref} for "${title}" was rejected after an admin review.`, claimLink(rejected.ref));
        await auditClaim(rejected, admin.id, "claim.rejected", "Displaced by dispute resolution");
      }
    }
    await Item.updateOne({ _id: item._id }, { $set: { status: "claimed" } });
    await rejectOthers(item._id, claim._id, "Another claim for this item was approved", title);
  } else if (previous === "Approved" && target === "Rejected" && item.status === "claimed") {
    // This claim was holding the item; reopen it unless someone else holds it
    const holder = await Claim.exists({ item: item._id, status: "Approved" });
    if (!holder) await Item.updateOne({ _id: item._id, status: "claimed" }, { $set: { status: "active" } });
  }

  const message = `The dispute on claim ${updated.ref} for "${title}" was resolved: the claim is now ${target}.`;
  await notify(updated.claimant, "dispute_resolved", message, claimLink(updated.ref));
  await notify(updated.finder, "dispute_resolved", message, claimLink(updated.ref));
  await auditClaim(updated, admin.id, `dispute.resolved.${outcome}`, note);
  return updated;
};

// When a listing is removed, its undecided claims are closed
const rejectOpenClaimsForItem = async (itemId, note) => {
  await rejectOthers(itemId, null, note, await itemTitle(itemId));
};

module.exports = {
  rejectOpenClaimsForItem,
  findClaimFor,
  createClaim,
  markUnderReview,
  reviewClaim,
  markReturned,
  openDispute,
  resolveDispute,
};
