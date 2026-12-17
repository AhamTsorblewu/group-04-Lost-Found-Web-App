const { ROLES } = require("../config/constants");
const express = require("express");
const users = require("../controllers/users");
const authMiddleware = require("../middleware/authmiddleware");
const requireRole = require("../middleware/requireRole");
const upload = require("../middleware/upload");
const validate = require("../middleware/validate");
const schemas = require("../validators").users;

const router = express.Router();

router.patch("/me", authMiddleware, validate(schemas.updateMe), users.updateMe);
router.post("/me/verification", authMiddleware, upload.verificationDoc, users.submitVerification);
router.get("/", authMiddleware, requireRole(ROLES.ADMIN), users.listUsers);
router.patch("/:id/status", authMiddleware, requireRole(ROLES.ADMIN), validate(schemas.updateStatus), users.updateStatus);

module.exports = router;
