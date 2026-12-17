// How a claim is loaded and shown, depending on who is looking at it.
// Used by the claims controller and the admin controller.
const { CONTACT_RELEASED_STATUSES, CLAIM_SYSTEM_NOTES } = require("../config/constants");
const { isAdmin, sameId } = require("./permissions");

const ITEM_FIELDS = "ref type title category images status location date verificationQuestion";
const PERSON_FIELDS = "name isVerified email phone";

const populateClaim = (query) =>
  query
    .populate("item", ITEM_FIELDS)
    .populate("claimant", PERSON_FIELDS)
    .populate("finder", PERSON_FIELDS)
    .populate("history.by", "name")
    .populate("dispute.openedBy", "name")
    .populate("dispute.resolvedBy", "name");

// "local:proofs/abc.png" and "cloudinary:image:png:folder/id" both end up as "png"
const fileFormat = (key) => {
  const k = String(key);
  return (k.startsWith("cloudinary:") ? k.split(":")[2] : k.split(".").pop() || "").toLowerCase();
};

const person = (u) => (u ? { _id: u._id, name: u.name, isVerified: u.isVerified } : null);
const contact = (u) => (u ? { name: u.name, email: u.email, phone: u.phone } : null);
const nameRef = (u) => (u ? { _id: u._id, name: u.name } : null);

const serializeClaim = (claim, user) => {
  const isFinder = sameId(claim.finder, user.id);
  const isClaimant = sameId(claim.claimant, user.id);
  const viewerIsAdmin = isAdmin(user);
  const viewerRole = isClaimant ? "claimant" : isFinder ? "finder" : "admin";

  const out = {
    _id: claim._id,
    ref: claim.ref,
    status: claim.status,
    viewerRole,
    item: claim.item,
    claimant: person(claim.claimant),
    finder: person(claim.finder),
    answer: claim.answer,
    details: claim.details,
    proofFiles: claim.proofFiles.map((key, i) => ({
      index: i,
      url: `/api/claims/${claim.ref}/proof/${i}`,
      format: fileFormat(key),
    })),
    history: claim.history.map((h) => ({
      status: h.status,
      at: h.at,
      by: nameRef(h.by),
      note: h.note,
      automatic: Object.values(CLAIM_SYSTEM_NOTES).includes(h.note),
    })),
    createdAt: claim.createdAt,
    updatedAt: claim.updatedAt,
  };

  if (claim.dispute) {
    const d = claim.dispute;
    out.dispute = {
      openedBy: nameRef(d.openedBy),
      reason: d.reason,
      openedAt: d.openedAt,
      outcome: d.outcome,
      resolvedBy: nameRef(d.resolvedBy),
      resolvedAt: d.resolvedAt,
      resolutionNote: d.resolutionNote,
    };
    if (viewerIsAdmin) out.dispute.previousStatus = d.previousStatus;
  }

  // The claimant is never told whether their answer matched
  if (isFinder || viewerIsAdmin) out.answerMatches = claim.answerMatches;

  // Contact details are released to the other party only once the claim is approved
  if (viewerIsAdmin) {
    out.contacts = { claimant: contact(claim.claimant), finder: contact(claim.finder) };
  } else if (CONTACT_RELEASED_STATUSES.includes(claim.status)) {
    out.contact = contact(isClaimant ? claim.finder : claim.claimant);
  }

  return out;
};

module.exports = { populateClaim, serializeClaim };
