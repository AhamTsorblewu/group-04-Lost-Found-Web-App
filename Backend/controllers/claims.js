const Claim = require("../models/claim");
const claimService = require("../services/claimService");
const storage = require("../services/storage");

const { STATUSES } = Claim;
const CONTACT_RELEASED = ["Approved", "Returned"];
const ITEM_FIELDS = "ref type title category images status location date verificationQuestion";
const PERSON_FIELDS = "name isVerified email phone";

const populateClaim = (query) =>
  query
    .populate("item", ITEM_FIELDS)
    .populate("claimant", PERSON_FIELDS)
    .populate("finder", PERSON_FIELDS)
    .populate("history.by", "name");

const person = (u) => (u ? { _id: u._id, name: u.name, isVerified: u.isVerified } : null);
const contact = (u) => (u ? { name: u.name, email: u.email, phone: u.phone } : null);

// Shapes a populated claim for whoever is looking at it
const serializeClaim = (claim, user) => {
  const id = String(user.id);
  const isFinder = String(claim.finder?._id ?? claim.finder) === id;
  const isClaimant = String(claim.claimant?._id ?? claim.claimant) === id;
  const isAdmin = user.role === "admin";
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
    proofFiles: claim.proofFiles.map((_, i) => ({ index: i, url: `/api/claims/${claim.ref}/proof/${i}` })),
    history: claim.history.map((h) => ({
      status: h.status,
      at: h.at,
      by: h.by ? { _id: h.by._id, name: h.by.name } : null,
      note: h.note,
    })),
    createdAt: claim.createdAt,
    updatedAt: claim.updatedAt,
  };

  // The claimant is never told whether their answer matched
  if (isFinder || isAdmin) out.answerMatches = claim.answerMatches;

  // Contact details are released to the other party only once the claim is approved
  if (isAdmin) {
    out.contacts = { claimant: contact(claim.claimant), finder: contact(claim.finder) };
  } else if (CONTACT_RELEASED.includes(claim.status)) {
    out.contact = contact(isClaimant ? claim.finder : claim.claimant);
  }

  return out;
};

const parseStatusFilter = (status, res) => {
  if (status === undefined) return {};
  if (!STATUSES.includes(status)) {
    res.status(400).json({ message: `status must be one of: ${STATUSES.join(", ")}` });
    return null;
  }
  return { status };
};

const sendClaim = async (res, claimId, user, code = 200, message) => {
  const claim = await populateClaim(Claim.findById(claimId));
  return res.status(code).json({ ...(message && { message }), claim: serializeClaim(claim, user) });
};

// POST /api/items/:id/claims — multipart: answer, details, up to 5 files in "proof"
module.exports.createClaim = async (req, res) => {
  const answer = String(req.body.answer ?? "").trim();
  const details = String(req.body.details ?? "").trim();

  if (!answer || !details) {
    return res.status(400).json({ message: "answer and details are required" });
  }

  const claim = await claimService.createClaim({
    itemId: req.params.id,
    user: req.user,
    answer,
    details,
    files: req.files,
  });
  return sendClaim(res, claim._id, req.user, 201, "Claim submitted");
};

// GET /api/claims/mine — My Claims
module.exports.getMine = async (req, res) => {
  const statusFilter = parseStatusFilter(req.query.status, res);
  if (!statusFilter) return;

  const claims = await populateClaim(
    Claim.find({ claimant: req.user.id, ...statusFilter }).sort({ createdAt: -1 })
  );
  return res.status(200).json({ claims: claims.map((c) => serializeClaim(c, req.user)) });
};

// GET /api/claims/received — claims on items I posted
module.exports.getReceived = async (req, res) => {
  const statusFilter = parseStatusFilter(req.query.status, res);
  if (!statusFilter) return;

  const claims = await populateClaim(
    Claim.find({ finder: req.user.id, ...statusFilter }).sort({ createdAt: -1 })
  );
  return res.status(200).json({ claims: claims.map((c) => serializeClaim(c, req.user)) });
};

// GET /api/claims/:ref — detail + timeline. The finder opening it marks it Under Review.
module.exports.getClaim = async (req, res) => {
  let claim = await claimService.findClaimFor(req.params.ref, req.user);
  claim = await claimService.markUnderReview(claim, req.user);
  return sendClaim(res, claim._id, req.user);
};

// GET /api/claims/:ref/proof/:index — a private proof file (claimant / finder / admin)
module.exports.getProofFile = async (req, res) => {
  const claim = await claimService.findClaimFor(req.params.ref, req.user);
  const index = Number(req.params.index);

  if (!Number.isInteger(index) || index < 0 || index >= claim.proofFiles.length) {
    return res.status(404).json({ message: "File not found" });
  }
  return storage.sendPrivate(res, claim.proofFiles[index]);
};

// PATCH /api/claims/:ref/review — finder: { decision: "approve" | "reject", note }
module.exports.reviewClaim = async (req, res) => {
  const { decision } = req.body;
  const note = req.body.note === undefined ? undefined : String(req.body.note).trim();

  if (!["approve", "reject"].includes(decision)) {
    return res.status(400).json({ message: 'decision must be "approve" or "reject"' });
  }

  const claim = await claimService.findClaimFor(req.params.ref, req.user);
  const updated = await claimService.reviewClaim({
    claim,
    user: req.user,
    decision,
    note: note || (decision === "approve" ? "Claim approved" : "Claim rejected"),
  });
  return sendClaim(res, updated._id, req.user, 200, `Claim ${updated.status.toLowerCase()}`);
};

// PATCH /api/claims/:ref/returned — finder, after handing the item over
module.exports.markReturned = async (req, res) => {
  const note = req.body.note === undefined ? undefined : String(req.body.note).trim();
  const claim = await claimService.findClaimFor(req.params.ref, req.user);
  const updated = await claimService.markReturned({ claim, user: req.user, note });
  return sendClaim(res, updated._id, req.user, 200, "Marked as returned");
};

// POST /api/claims/:ref/dispute — claimant or finder: { reason }
module.exports.openDispute = async (req, res) => {
  const reason = String(req.body.reason ?? "").trim();
  if (reason.length < 10) {
    return res.status(400).json({ message: "Please give a reason (at least 10 characters)" });
  }

  const claim = await claimService.findClaimFor(req.params.ref, req.user);
  const updated = await claimService.openDispute({ claim, user: req.user, reason });
  return sendClaim(res, updated._id, req.user, 200, "Dispute opened. An admin will review it");
};
