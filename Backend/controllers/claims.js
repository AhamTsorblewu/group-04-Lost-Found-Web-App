// Request bodies/queries are validated by validators/index.js before these run.
// The claim rules themselves live in services/claimService.js.
const Claim = require("../models/claim");
const claimService = require("../services/claimService");
const storage = require("../services/storage");
const { populateClaim, serializeClaim } = require("../utils/claimView");

const sendClaim = async (res, claimId, user, code = 200, message) => {
  const claim = await populateClaim(Claim.findById(claimId));
  return res.status(code).json({ ...(message && { message }), claim: serializeClaim(claim, user) });
};

const listClaims = async (req, res, filter) => {
  if (req.query.status) filter.status = req.query.status;
  const claims = await populateClaim(Claim.find(filter).sort({ createdAt: -1 }));
  return res.status(200).json({ claims: claims.map((c) => serializeClaim(c, req.user)) });
};

// POST /api/items/:id/claims — multipart: answer, details, up to 5 files in "proof"
module.exports.createClaim = async (req, res) => {
  const claim = await claimService.createClaim({
    itemId: req.params.id,
    user: req.user,
    answer: req.body.answer,
    details: req.body.details,
    files: req.files,
  });
  return sendClaim(res, claim._id, req.user, 201, "Claim submitted");
};

// GET /api/claims/mine — My Claims
module.exports.getMine = (req, res) => listClaims(req, res, { claimant: req.user.id });

// GET /api/claims/received — claims on items I posted
module.exports.getReceived = (req, res) => listClaims(req, res, { finder: req.user.id });

// GET /api/claims/:ref — detail + timeline. The finder opening it marks it Under Review.
module.exports.getClaim = async (req, res) => {
  let claim = await claimService.findClaimFor(req.params.ref, req.user);
  claim = await claimService.markUnderReview(claim, req.user);
  return sendClaim(res, claim._id, req.user);
};

// GET /api/claims/:ref/proof/:index — a private proof file (claimant / finder / admin)
module.exports.getProofFile = async (req, res) => {
  const claim = await claimService.findClaimFor(req.params.ref, req.user);
  const key = claim.proofFiles[req.params.index];
  if (!key) return res.status(404).json({ message: "File not found" });
  return storage.sendPrivate(res, key);
};

// PATCH /api/claims/:ref/review — finder: { decision: "approve" | "reject", note }
module.exports.reviewClaim = async (req, res) => {
  const { decision, note } = req.body;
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
  const claim = await claimService.findClaimFor(req.params.ref, req.user);
  const updated = await claimService.markReturned({ claim, user: req.user, note: req.body.note });
  return sendClaim(res, updated._id, req.user, 200, "Marked as returned");
};

// POST /api/claims/:ref/dispute — claimant or finder: { reason }
module.exports.openDispute = async (req, res) => {
  const claim = await claimService.findClaimFor(req.params.ref, req.user);
  const updated = await claimService.openDispute({ claim, user: req.user, reason: req.body.reason });
  return sendClaim(res, updated._id, req.user, 200, "Dispute opened. An admin will review it");
};
