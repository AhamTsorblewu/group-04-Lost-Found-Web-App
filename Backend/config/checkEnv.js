// Start-up checks for settings that are easy to get wrong and silent when you do.
// index.js prints the warnings and refuses to start on an error.
//   - Everywhere: a number or true/false setting that can't be read is an error that names it.
//   - Production only: weak or missing production settings. Development and the tests are not
//     held to these.
const { createSettings, settingProblems } = require("./settings");

const MIN_SECRET_LENGTH = 32;

const checkEnv = (env = process.env) => {
  const errors = settingProblems(createSettings(env));
  const warnings = [];
  if (env.NODE_ENV !== "production") return { errors, warnings };

  // (index.js already refuses to start without MONGODB_URI)
  if (/\/\/[^/]*(localhost|127\.0\.0\.1)/i.test(env.MONGODB_URI || "")) {
    warnings.push("MONGODB_URI points at this machine. Is that really the production database?");
  }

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
  if (driver === "local" && !env.UPLOAD_DIR) {
    warnings.push(
      "STORAGE_DRIVER=local without UPLOAD_DIR: uploads go into the app folder and are lost whenever the host rebuilds or restarts it. Use STORAGE_DRIVER=cloudinary, or mount a persistent disk and set UPLOAD_DIR."
    );
  }

  // The silent default is the easiest way to get the rate limits wrong
  if (!env.TRUST_PROXY?.trim()) {
    warnings.push(
      "TRUST_PROXY is not set, so it defaults to 1 (one proxy in front of the app). Set it to match your hosting: 0 if the app is reached directly, 1 behind one reverse proxy or platform router, 2 behind a CDN plus a router. Too high lets visitors forge their IP past the rate limits; too low makes everyone share one limit."
    );
  }

  if (env.TRUST_PROXY === "true") {
    warnings.push(
      'TRUST_PROXY=true trusts every X-Forwarded-For entry, so a client can pick its own IP and slip past the rate limits. Use the number of proxies in front of the app (for example 1).'
    );
  }

  // Open registration is the default, and the default is easy to forget about
  if (!env.ALLOWED_EMAIL_DOMAIN?.trim()) {
    warnings.push(
      "ALLOWED_EMAIL_DOMAIN is not set, so anyone with any email address can register. Set it (for example st.ug.edu.gh) to restrict registration to the university."
    );
  }
  if (!env.REQUIRE_VERIFICATION?.trim()) {
    warnings.push(
      "REQUIRE_VERIFICATION is not set, so unverified students can post and claim. Set it to true to require an approved student ID first, or to false to confirm that this is intended."
    );
  }

  return { errors, warnings };
};

module.exports = checkEnv;
