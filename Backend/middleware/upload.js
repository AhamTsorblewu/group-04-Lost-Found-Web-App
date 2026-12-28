// Multipart upload handling. Files are kept in memory, checked, and only then
// handed to services/storage by the controller.
//
//   router.post("/", authMiddleware, upload.itemPhotos, handler)  // field "photos", images only
//   router.post("/", authMiddleware, upload.claimProof, handler)  // field "proof", images or PDF
//   upload.verificationDoc                                         // field "document", 1 image or PDF
//
// Requests that aren't multipart pass straight through (req.files = []).
const multer = require("multer");
const { detectFileType } = require("../services/storage/fileType");
const { UPLOADS } = require("../config/constants");

const { maxFileBytes: MAX_FILE_SIZE, maxPhotos: MAX_FILES } = UPLOADS;

const badRequest = (message) => Object.assign(new Error(message), { status: 400 });

const build = (field, { types: allowedTypes, label }, maxFiles) => {
  const parser = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_FILE_SIZE, files: maxFiles, fields: 30 },
    // Quick reject on the declared type; the real check is on the bytes below.
    // Some clients label files they don't recognise as octet-stream, so let those through to it.
    fileFilter: (req, file, cb) => {
      if (allowedTypes.includes(file.mimetype) || file.mimetype === "application/octet-stream") {
        return cb(null, true);
      }
      cb(badRequest(`${file.originalname}: only ${label} files are allowed`));
    },
  }).array(field, maxFiles);

  const verifyContents = (req, res, next) => {
    req.files = req.files || [];
    for (const file of req.files) {
      const detected = detectFileType(file.buffer);
      if (!detected || !allowedTypes.includes(detected.mime)) {
        return next(badRequest(`${file.originalname}: file contents aren't a valid ${label} file`));
      }
      file.detected = detected;
    }
    // multer gives text fields a null-prototype object; make it a normal one
    req.body = { ...(req.body || {}) };
    next();
  };

  return [parser, verifyContents];
};

module.exports = {
  itemPhotos: build("photos", UPLOADS.photo, UPLOADS.maxPhotos),
  claimProof: build("proof", UPLOADS.proof, UPLOADS.maxProofFiles),
  verificationDoc: build("document", UPLOADS.proof, UPLOADS.maxVerificationFiles),
  MAX_FILES,
  MAX_FILE_SIZE,
};
