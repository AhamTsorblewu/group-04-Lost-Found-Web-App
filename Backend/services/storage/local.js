// Local disk storage.
//   public files  -> uploads/public/<folder>/<random>.<ext>, served at /uploads/...
//   private files -> uploads/private/<folder>/<random>.<ext>, never served statically
//
// A public file's address is stored as a site-relative path ("/uploads/items/<name>"), never with
// a host or port, so photos keep working when the app moves between machines, domains and
// environments. The browser resolves the path against the origin that serves the app (same-origin
// deployments), or the frontend adds the API's origin (split-origin: see fileUrl() in the frontend).
const crypto = require("crypto");
const fs = require("fs/promises");
const path = require("path");

const { settings } = require("../../config/settings");

// UPLOAD_DIR lets tests (or a deployment with a mounted disk) put files elsewhere
const ROOT = settings.uploadDir
  ? path.resolve(settings.uploadDir)
  : path.join(__dirname, "..", "..", "uploads");
const PUBLIC_DIR = path.join(ROOT, "public");
const PRIVATE_DIR = path.join(ROOT, "private");
const SAFE_SEGMENT = /^[a-z0-9-]+$/;
const SAFE_NAME = /^[a-f0-9]{32}\.(jpg|png|webp|pdf)$/;

// "/uploads/items/x.png" -> "items/x.png". Also reads the older form that carried a host
// ("http://localhost:3000/uploads/items/x.png"): only the path matters. null if it isn't ours.
const publicKeyOf = (url) => /^(?:https?:\/\/[^/]+)?\/uploads\/(.+)$/.exec(String(url))?.[1] ?? null;

const write = async (dir, folder, file) => {
  if (!SAFE_SEGMENT.test(folder)) throw new Error(`Invalid storage folder: ${folder}`);
  const name = crypto.randomBytes(16).toString("hex") + file.detected.ext;
  await fs.mkdir(path.join(dir, folder), { recursive: true });
  await fs.writeFile(path.join(dir, folder, name), file.buffer);
  return `${folder}/${name}`;
};

// Resolves "<folder>/<name>" inside dir, or null if it's malformed (blocks ../ tricks)
const resolveKey = (dir, relative) => {
  const [folder, name, ...rest] = String(relative).split("/");
  if (rest.length || !SAFE_SEGMENT.test(folder || "") || !SAFE_NAME.test(name || "")) return null;
  return path.join(dir, folder, name);
};

const unlinkQuietly = async (filePath) => {
  if (!filePath) return;
  await fs.unlink(filePath).catch((err) => {
    if (err.code !== "ENOENT") console.error("Failed to delete upload:", err.message);
  });
};

module.exports = {
  name: "local",
  publicDir: PUBLIC_DIR,

  async savePublic(file, folder) {
    return `/uploads/${await write(PUBLIC_DIR, folder, file)}`;
  },

  async savePrivate(file, folder) {
    return `local:${await write(PRIVATE_DIR, folder, file)}`;
  },

  async removePublic(url) {
    const key = publicKeyOf(url);
    if (key) await unlinkQuietly(resolveKey(PUBLIC_DIR, key)); // resolveKey refuses anything odd
  },

  async removePrivate(key) {
    if (!String(key).startsWith("local:")) return;
    await unlinkQuietly(resolveKey(PRIVATE_DIR, key.slice("local:".length)));
  },

  // Streams a private file to the response. Callers must check access first.
  async sendPrivate(res, key) {
    const filePath = String(key).startsWith("local:")
      ? resolveKey(PRIVATE_DIR, key.slice("local:".length))
      : null;
    if (!filePath) return res.status(404).json({ message: "File not found" });

    res.set("X-Content-Type-Options", "nosniff");
    res.set("Cache-Control", "private, no-store");
    res.set("Cross-Origin-Resource-Policy", "cross-origin"); // so the frontend can show it in <img>
    return res.sendFile(filePath, (err) => {
      if (err && !res.headersSent) res.status(404).json({ message: "File not found" });
    });
  },
};
