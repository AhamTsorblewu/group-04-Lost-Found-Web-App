const express = require("express");
const items = require("../controllers/items");
const authMiddleware = require("../middleware/authmiddleware");

const router = express.Router();

router.get("/", items.listItems);
router.get("/mine", authMiddleware, items.getMine); // must come before /:id
router.get("/:id", items.getItem);
router.get("/:id/related", items.getRelated);
router.post("/", authMiddleware, items.createItem);
router.patch("/:id", authMiddleware, items.updateItem);
router.delete("/:id", authMiddleware, items.deleteItem);

module.exports = router;
