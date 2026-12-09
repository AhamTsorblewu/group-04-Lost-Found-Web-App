const express = require("express");
const items = require("../controllers/items");
const claims = require("../controllers/claims");
const authMiddleware = require("../middleware/authmiddleware");
const requireVerified = require("../middleware/requireVerified");
const upload = require("../middleware/upload");
const validate = require("../middleware/validate");
const { items: schemas, claims: claimSchemas } = require("../validators");

const router = express.Router();

router.get("/", validate(schemas.list), items.listItems);
router.get("/mine", authMiddleware, items.getMine); // must come before /:id
router.get("/:id", validate(schemas.byId), items.getItem);
router.get("/:id/related", validate(schemas.byId), items.getRelated);
// Auth runs before upload, so anonymous requests are rejected without reading files.
// Upload runs before validate, because multipart text fields are only parsed by multer.
router.post("/", authMiddleware, requireVerified, upload.itemPhotos, validate(schemas.create), items.createItem);
router.patch("/:id", authMiddleware, upload.itemPhotos, validate(schemas.update), items.updateItem);
router.delete("/:id", authMiddleware, validate(schemas.remove), items.deleteItem);
router.post(
  "/:id/claims",
  authMiddleware,
  requireVerified,
  upload.claimProof,
  validate(claimSchemas.create),
  claims.createClaim
);

module.exports = router;
