const express = require("express");
const auth = require("../controllers/auth");
const authMiddleware = require("../middleware/authmiddleware");
const validate = require("../middleware/validate");
const schemas = require("../validators").auth;

const router = express.Router();

router.post("/register", validate(schemas.register), auth.register);
router.post("/login", validate(schemas.login), auth.login);
router.post("/logout", authMiddleware, auth.logout);
router.get("/me", authMiddleware, auth.me);

module.exports = router;
