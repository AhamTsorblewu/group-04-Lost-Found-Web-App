const express = require("express");
const notifications = require("../controllers/notifications");
const authMiddleware = require("../middleware/authmiddleware");

const router = express.Router();

router.use(authMiddleware);

router.get("/", notifications.listNotifications);
router.patch("/read-all", notifications.markAllRead); // before /:id/read
router.patch("/:id/read", notifications.markRead);

module.exports = router;
