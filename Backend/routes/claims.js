const express = require("express");
const claims = require("../controllers/claims");
const authMiddleware = require("../middleware/authmiddleware");
const validate = require("../middleware/validate");
const schemas = require("../validators").claims;

const router = express.Router();

// Submitting a claim lives in routes/items.js: POST /api/items/:id/claims
router.use(authMiddleware);

router.get("/mine", validate(schemas.list), claims.getMine);
router.get("/received", validate(schemas.list), claims.getReceived);
router.get("/:ref", claims.getClaim);
router.get("/:ref/proof/:index", validate(schemas.proof), claims.getProofFile);
router.patch("/:ref/review", validate(schemas.review), claims.reviewClaim);
router.patch("/:ref/returned", validate(schemas.returned), claims.markReturned);
router.post("/:ref/dispute", validate(schemas.dispute), claims.openDispute);

module.exports = router;
