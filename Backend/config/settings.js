// Every setting that can differ between deployments, read from environment variables in one place.
// Each one is documented in .env.example.
//
// Rules that are the same everywhere (limits, status lists, ...) are not here: see constants.js.
const { DEFAULT_CAMPUS_LOCATIONS, DEFAULT_SESSION_TTL_HOURS } = require("./constants");

// Settings are read from `env` each time they are used, not once at start-up. By default `env` is
// the live process.env, so tests can change it between requests; checkEnv passes its own object
// to check a configuration in advance.
const createSettings = (env = process.env) => {
  const raw = (name) => env[name]?.trim() || undefined;

  // A whole number. An unset variable gives the default; one that is set but is not a whole
  // number is an error, instead of quietly falling back (a typo in RATE_LIMIT_MAX used to turn
  // the limit back to its default without a word).
  const wholeNumber = (name, fallback, min = 1) => {
    const value = raw(name);
    if (value === undefined) return fallback;
    if (!/^\d+$/.test(value) || Number(value) < min) {
      throw new Error(`${name} must be a whole number of at least ${min} (it is "${value}")`);
    }
    return Number(value);
  };

  const flag = (name) => {
    const value = raw(name)?.toLowerCase();
    if (value === undefined || value === "false") return false;
    if (value === "true") return true;
    throw new Error(`${name} must be "true" or "false" (it is "${raw(name)}")`);
  };

  const list = (name, fallback) => {
    const value = raw(name);
    return value
      ? value
          .split(",")
          .map((part) => part.trim())
          .filter(Boolean)
      : fallback;
  };

  return {
    get nodeEnv() {
      return raw("NODE_ENV") || "development";
    },
    get isProduction() {
      return env.NODE_ENV === "production";
    },
    get port() {
      return wholeNumber("PORT", 3000);
    },
    get mongodbUri() {
      return raw("MONGODB_URI");
    },
    get jwtSecret() {
      return env.JWT_SECRET;
    },
    // How long a sign-in lasts, for both the token and the cookie
    get sessionTtlHours() {
      return wholeNumber("SESSION_TTL_HOURS", DEFAULT_SESSION_TTL_HOURS);
    },

    // Origin of the frontend, when it is served from a different origin than the API. A browser's
    // Origin header never ends in "/", so a trailing slash would match nothing and CORS would
    // fail with no hint why. Unset means no cross-origin access at all.
    get clientUrl() {
      return raw("CLIENT_URL")?.replace(/\/+$/, "");
    },
    // "1" or "2" (proxies in front of the app), or "true"/"false"; unset means none, except in
    // production, where it is 1
    get trustProxy() {
      const value = raw("TRUST_PROXY");
      if (value === undefined) return this.isProduction ? 1 : false;
      if (value === "true" || value === "false") return value === "true";
      return /^\d+$/.test(value) ? Number(value) : value;
    },

    // Registration: only addresses at this domain, e.g. "st.ug.edu.gh". Unset = any address.
    get allowedEmailDomain() {
      return raw("ALLOWED_EMAIL_DOMAIN")?.toLowerCase().replace(/^@+/, "");
    },
    // Whether unverified students may post and claim. Off unless "true".
    get requireVerification() {
      return flag("REQUIRE_VERIFICATION");
    },

    get rateLimits() {
      return {
        api: wholeNumber("RATE_LIMIT_MAX", 1500), // per address per 15 minutes, the whole API
        failedLogins: wholeNumber("AUTH_RATE_LIMIT_MAX", 10), // per account and address per 15 minutes
        registrations: wholeNumber("REGISTER_RATE_LIMIT_MAX", 20), // per address per hour
      };
    },

    get storageDriver() {
      return (raw("STORAGE_DRIVER") || "local").toLowerCase();
    },
    get uploadDir() {
      return raw("UPLOAD_DIR");
    },
    get cloudinaryUrl() {
      return raw("CLOUDINARY_URL");
    },

    // Suggestions for the campus-location filter (a comma-separated list)
    get campusLocations() {
      return list("CAMPUS_LOCATIONS", DEFAULT_CAMPUS_LOCATIONS);
    },
  };
};

const settings = createSettings();

// Reads the numeric and true/false settings once, so that a bad value is reported by name.
// Returns a list of messages (empty when everything is fine).
const settingProblems = (of = settings) => {
  const problems = [];
  const reads = [() => of.port, () => of.sessionTtlHours, () => of.rateLimits, () => of.requireVerification];
  for (const read of reads) {
    try {
      read();
    } catch (error) {
      problems.push(error.message);
    }
  }
  return problems;
};

module.exports = { settings, createSettings, settingProblems };
