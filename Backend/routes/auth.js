const express = require("express");
const auth = require("../controllers/auth");
const authMiddleware = require("../middleware/authmiddleware");

const router = express.Router();

router.post("/register", auth.register);
router.post("/login", auth.login);
router.post("/logout", authMiddleware, auth.logout);
router.get("/me", authMiddleware, auth.me);

module.exports = router;
