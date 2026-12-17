// Detects a file's real type from its first bytes ("magic numbers"),
// so a renamed .html or .exe can't pass as an image.

const SIGNATURES = [
  { mime: "image/jpeg", ext: ".jpg", test: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  {
    mime: "image/png",
    ext: ".png",
    test: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  },
  {
    mime: "image/webp",
    ext: ".webp",
    test: (b) => b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WEBP",
  },
  { mime: "application/pdf", ext: ".pdf", test: (b) => b.toString("ascii", 0, 5) === "%PDF-" },
];

// Which types each kind of upload accepts is decided in config/constants.js
const { UPLOADS } = require("../../config/constants");

const IMAGE_TYPES = UPLOADS.photo.types;
const PROOF_TYPES = UPLOADS.proof.types;

// Returns { mime, ext } or null if the buffer isn't one of the supported types
const detectFileType = (buffer) => {
  if (!buffer || buffer.length < 12) return null;
  const match = SIGNATURES.find((s) => s.test(buffer));
  return match ? { mime: match.mime, ext: match.ext } : null;
};

module.exports = { detectFileType, IMAGE_TYPES, PROOF_TYPES };
