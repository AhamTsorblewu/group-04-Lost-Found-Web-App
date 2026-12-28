// 404 for any request that didn't match a route
const { UPLOADS } = require("../config/constants");

const notFound = (req, res) => {
  res.status(404).json({ message: `Not found: ${req.method} ${req.originalUrl}` });
};

// Central error handler. Express 5 forwards errors thrown in async handlers here.
// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  // Mongoose schema validation failed
  if (err.name === "ValidationError") {
    return res.status(400).json({
      message: "Validation failed",
      errors: Object.values(err.errors).map((e) => e.message),
    });
  }

  // Bad ObjectId or wrong type in a query
  if (err.name === "CastError") {
    return res.status(400).json({ message: `Invalid ${err.path}` });
  }

  // Unique index violation (e.g. email or studentId already taken)
  if (err.code === 11000) {
    const field = Object.keys(err.keyValue || {})[0] || "field";
    return res.status(409).json({ message: `That ${field} is already in use` });
  }

  // Upload limits (file too big, too many files, wrong field name...)
  if (err.name === "MulterError") {
    const messages = {
      LIMIT_FILE_SIZE: `Each file must be ${UPLOADS.maxFileBytes / 1024 / 1024} MB or smaller`,
      LIMIT_FILE_COUNT: "Too many files",
      LIMIT_UNEXPECTED_FILE: `Unexpected file field "${err.field}"`,
    };
    return res.status(400).json({ message: messages[err.code] || err.message });
  }

  // Body bigger than the limit set in app.js
  if (err.type === "entity.too.large") {
    return res.status(413).json({ message: "Request body is too large" });
  }

  // Malformed JSON body
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ message: "Malformed JSON body" });
  }

  const status = err.status || err.statusCode || 500;

  if (status >= 500) {
    console.error(err);
  }

  res.status(status).json({
    message: status >= 500 ? "Internal Server Error" : err.message,
  });
};

module.exports = { notFound, errorHandler };
