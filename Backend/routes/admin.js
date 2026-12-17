const { ROLES } = require("../config/constants");
const express = require("express");
const admin = require("../controllers/admin");
const items = require("../controllers/items");
const users = require("../controllers/users");
const authMiddleware = require("../middleware/authmiddleware");
const requireRole = require("../middleware/requireRole");
const validate = require("../middleware/validate");
const { admin: schemas, items: itemSchemas, users: userSchemas } = require("../validators");

const router = express.Router();

router.use(authMiddleware, requireRole(ROLES.ADMIN));

router.get("/stats", admin.getStats);

router.get("/items", validate(schemas.items), admin.listItems);
router.delete("/items/:id", validate(itemSchemas.remove), items.deleteItem); // owner is notified; body { reason }

router.get("/claims", validate(schemas.claims), admin.listClaims); // ?status=Disputed for the disputes screen
router.patch("/claims/:ref/resolve", validate(schemas.resolve), admin.resolveDispute);
// Claim detail for admins: GET /api/claims/:ref

router.get("/users", validate(schemas.users), admin.listUsers);
router.patch("/users/:id/status", validate(userSchemas.updateStatus), users.updateStatus); // same as PATCH /api/users/:id/status

router.get("/verifications", validate(schemas.verifications), admin.listVerifications);
router.get("/verifications/:userId/document", validate(schemas.verificationUser), admin.getVerificationDocument);
router.patch("/verifications/:userId", validate(schemas.reviewVerification), admin.reviewVerification);

router.get("/audit", validate(schemas.audit), admin.listAudit);

module.exports = router;
