// Cloudinary storage, for deployment. Enable with STORAGE_DRIVER=cloudinary and
// CLOUDINARY_URL=cloudinary://<api_key>:<api_secret>@<cloud_name> (from the Cloudinary dashboard).
//   public files  -> normal delivery URLs
//   private files -> uploaded as type "authenticated"; served through short-lived signed links
const crypto = require("crypto");
const { v2: cloudinary } = require("cloudinary");

if (!require("../../config/settings").settings.cloudinaryUrl) {
  throw new Error("STORAGE_DRIVER=cloudinary needs CLOUDINARY_URL to be set");
}
cloudinary.config({ secure: true }); // credentials are read from CLOUDINARY_URL

const ROOT_FOLDER = "findit";
const SIGNED_LINK_SECONDS = 5 * 60;

// Cloudinary keeps PDFs as "raw" files. For those the file extension is part of the public id
// (that is how Cloudinary names raw files), and they are downloaded by that id alone, without a
// separate format. Images are the other way round: the id has no extension and the format is
// given separately.
const isRaw = (file) => file.detected.mime === "application/pdf";

const upload = (file, folder, type) =>
  new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: `${ROOT_FOLDER}/${folder}`,
        public_id: crypto.randomBytes(16).toString("hex") + (isRaw(file) ? file.detected.ext : ""),
        resource_type: isRaw(file) ? "raw" : "image",
        type,
      },
      (err, result) => (err ? reject(err) : resolve(result))
    );
    stream.end(file.buffer);
  });

// Private keys look like: cloudinary:<resource_type>:<format>:<public_id>
// (the format is kept for the frontend, which shows PDFs and images differently)
const parseKey = (key) => {
  const [driver, resourceType, format, ...rest] = String(key).split(":");
  if (driver !== "cloudinary" || !rest.length) return null;
  return { resourceType, format, publicId: rest.join(":") };
};

module.exports = {
  name: "cloudinary",

  async savePublic(file, folder) {
    const result = await upload(file, folder, "upload");
    return result.secure_url;
  },

  async savePrivate(file, folder) {
    const r = await upload(file, folder, "authenticated");
    return `cloudinary:${r.resource_type}:${r.format || file.detected.ext.slice(1)}:${r.public_id}`;
  },

  async removePublic(url) {
    // .../image/upload/v1712345678/findit/items/abc123.jpg -> findit/items/abc123
    const match = String(url).match(/\/image\/upload\/(?:v\d+\/)?(.+)\.[a-z0-9]+$/i);
    if (!match || !match[1].startsWith(`${ROOT_FOLDER}/`)) return;
    await cloudinary.uploader
      .destroy(match[1], { resource_type: "image" })
      .catch((err) => console.error("Failed to delete upload:", err.message));
  },

  async removePrivate(key) {
    const parsed = parseKey(key);
    if (!parsed) return;
    await cloudinary.uploader
      .destroy(parsed.publicId, { resource_type: parsed.resourceType, type: "authenticated" })
      .catch((err) => console.error("Failed to delete upload:", err.message));
  },

  // Redirects to a signed link that expires in a few minutes. Callers must check access first.
  async sendPrivate(res, key) {
    const parsed = parseKey(key);
    if (!parsed) return res.status(404).json({ message: "File not found" });

    const format = parsed.resourceType === "raw" ? undefined : parsed.format;
    const url = cloudinary.utils.private_download_url(parsed.publicId, format, {
      resource_type: parsed.resourceType,
      type: "authenticated",
      expires_at: Math.floor(Date.now() / 1000) + SIGNED_LINK_SECONDS,
    });
    res.set("Cache-Control", "private, no-store");
    return res.redirect(url);
  },
};
