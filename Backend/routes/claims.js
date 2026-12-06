const express = require("express");
const claims = require("../controllers/claims");
const authMiddleware = require("../middleware/authmiddleware");

const router = express.Router();

// Submitting a claim lives in routes/items.js: POST /api/items/:id/claims
router.use(authMiddleware);

router.get("/mine", claims.getMine);
router.get("/received", claims.getReceived);
router.get("/:ref", claims.getClaim);
router.get("/:ref/proof/:index", claims.getProofFile);
router.patch("/:ref/review", claims.reviewClaim);
router.patch("/:ref/returned", claims.markReturned);
router.post("/:ref/dispute", claims.openDispute);

module.exports = router;
