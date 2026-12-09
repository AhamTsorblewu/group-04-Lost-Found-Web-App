const express = require("express");
const items = require("../controllers/items");
const claims = require("../controllers/claims");
const authMiddleware = require("../middleware/authmiddleware");
const upload = require("../middleware/upload");
const requireVerified = require("../middleware/requireVerified");

const router = express.Router();

router.get("/", items.listItems);
router.get("/mine", authMiddleware, items.getMine); // must come before /:id
router.get("/:id", items.getItem);
router.get("/:id/related", items.getRelated);
// Auth runs before upload, so anonymous requests are rejected without reading files
router.post("/", authMiddleware, requireVerified, upload.itemPhotos, items.createItem);
router.patch("/:id", authMiddleware, upload.itemPhotos, items.updateItem);
router.delete("/:id", authMiddleware, items.deleteItem);
router.post("/:id/claims", authMiddleware, requireVerified, upload.claimProof, claims.createClaim);

module.exports = router;
