const express = require("express");
const users = require("../controllers/users");
const authMiddleware = require("../middleware/authmiddleware");
const requireRole = require("../middleware/requireRole");
const upload = require("../middleware/upload");

const router = express.Router();

router.patch("/me", authMiddleware, users.updateMe);
router.post("/me/verification", authMiddleware, upload.verificationDoc, users.submitVerification);
router.get("/", authMiddleware, requireRole("admin"), users.listUsers);
router.patch("/:id/status", authMiddleware, requireRole("admin"), users.updateStatus);

module.exports = router;
