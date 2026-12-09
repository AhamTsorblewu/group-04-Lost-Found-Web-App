const express = require("express");
const notifications = require("../controllers/notifications");
const authMiddleware = require("../middleware/authmiddleware");
const validate = require("../middleware/validate");
const schemas = require("../validators").notifications;

const router = express.Router();

router.use(authMiddleware);

router.get("/", validate(schemas.list), notifications.listNotifications);
router.patch("/read-all", notifications.markAllRead); // before /:id/read
router.patch("/:id/read", validate(schemas.byId), notifications.markRead);

module.exports = router;
