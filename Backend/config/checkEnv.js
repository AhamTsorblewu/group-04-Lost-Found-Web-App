// Start-up checks for production settings that are easy to get wrong and silent when you do.
// index.js prints the warnings and refuses to start on an error. Outside production nothing is
// checked, so local development and the tests are unaffected.
const MIN_SECRET_LENGTH = 32;

const checkEnv = (env = process.env) => {
  const errors = [];
  const warnings = [];
  if (env.NODE_ENV !== "production") return { errors, warnings };

  // Anyone who can guess this can sign a token for any user, including an admin
  if ((env.JWT_SECRET || "").length < MIN_SECRET_LENGTH) {
    errors.push(
      `JWT_SECRET must be at least ${MIN_SECRET_LENGTH} characters in production. Generate one: node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`
    );
  }

  if (!env.CLIENT_URL?.trim()) {
    warnings.push(
      "CLIENT_URL is not set, so browsers on another origin are refused. Fine if the app and the API are served from one origin; otherwise set it to the frontend's origin."
    );
  }

  const driver = (env.STORAGE_DRIVER || "local").toLowerCase();
  if (driver === "local") {
    if (!env.UPLOAD_DIR) {
      warnings.push(
        "STORAGE_DRIVER=local without UPLOAD_DIR: uploads go into the app folder and are lost whenever the host rebuilds or restarts it. Use STORAGE_DRIVER=cloudinary, or mount a persistent disk and set UPLOAD_DIR."
      );
    }
    if (!env.SERVER_URL?.trim()) {
      warnings.push(
        "STORAGE_DRIVER=local without SERVER_URL: photo URLs are saved in the database as http://localhost:<port>/... and will never load for visitors. Set SERVER_URL to the public origin before anyone posts."
      );
    }
  }

  if (env.TRUST_PROXY === "true") {
    warnings.push(
      'TRUST_PROXY=true trusts every X-Forwarded-For entry, so a client can pick its own IP and slip past the rate limits. Use the number of proxies in front of the app (for example 1).'
    );
  }

  return { errors, warnings };
};

module.exports = checkEnv;
