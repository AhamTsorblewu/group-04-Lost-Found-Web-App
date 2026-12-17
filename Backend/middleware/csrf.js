// CSRF protection for cookie sessions.
//
// In production the session cookie is SameSite=None (the site and the API can live on different
// origins), so a page on another site could make the browser attach it to a request. Browsers
// never let a cross-site page add a custom header without a CORS preflight, and CORS only
// allows CLIENT_URL, so requiring one on every state-changing request closes that hole.
//
// Requests that carry their own credentials (an Authorization header) aren't affected: a
// browser doesn't attach those by itself. Only requests that arrive with the session cookie
// need to prove they came from our own frontend.
const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);
const HEADER = "x-requested-with";

const csrf = (req, res, next) => {
  if (SAFE_METHODS.has(req.method)) return next();
  if (!req.cookies?.token || req.headers.authorization) return next();
  if (req.headers[HEADER]) return next();
  return res.status(403).json({
    message: "This request didn't come from the app's own frontend",
    code: "CSRF_REJECTED",
  });
};

module.exports = csrf;
