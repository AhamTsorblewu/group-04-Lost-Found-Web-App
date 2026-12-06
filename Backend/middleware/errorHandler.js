// 404 for any request that didn't match a route
const notFound = (req, res) => {
  res.status(404).json({ message: `Not found: ${req.method} ${req.originalUrl}` });
};

// Central error handler. Express 5 forwards errors thrown in async handlers here.
// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  const status = err.status || err.statusCode || 500;

  if (status >= 500) {
    console.error(err);
  }

  res.status(status).json({
    message: status >= 500 ? "Internal Server Error" : err.message,
  });
};

module.exports = { notFound, errorHandler };
