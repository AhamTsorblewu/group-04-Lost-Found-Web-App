const express = require("express");
const admin = require("../controllers/admin");
const items = require("../controllers/items");
const users = require("../controllers/users");
const authMiddleware = require("../middleware/authmiddleware");
const requireRole = require("../middleware/requireRole");

const router = express.Router();

router.use(authMiddleware, requireRole("admin"));

router.get("/stats", admin.getStats);

router.get("/items", admin.listItems);
router.delete("/items/:id", items.deleteItem); // same soft delete; owner is notified, body { reason }

router.get("/claims", admin.listClaims); // ?status=Disputed for the disputes screen
router.patch("/claims/:ref/resolve", admin.resolveDispute);
// Claim detail for admins: GET /api/claims/:ref

router.get("/users", admin.listUsers);
router.patch("/users/:id/status", users.updateStatus); // same as PATCH /api/users/:id/status

router.get("/verifications", admin.listVerifications);
router.get("/verifications/:userId/document", admin.getVerificationDocument);
router.patch("/verifications/:userId", admin.reviewVerification);

router.get("/audit", admin.listAudit);

module.exports = router;
