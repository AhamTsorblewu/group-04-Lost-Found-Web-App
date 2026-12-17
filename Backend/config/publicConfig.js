// What the frontend is allowed to know about the rules of the application, served by
// GET /api/config. It holds no secrets: only the lists, limits and options that the forms and
// filters need, so the frontend never keeps its own copy of them.
const c = require("./constants");
const { settings } = require("./settings");

const publicConfig = () => ({
  categories: c.ITEM_CATEGORIES,
  itemTypes: c.ITEM_TYPES,
  itemStatuses: c.ITEM_STATUSES,
  claimStatuses: c.CLAIM_STATUSES,
  claimRules: {
    open: c.OPEN_CLAIM_STATUSES, // the finder can still decide
    disputable: c.DISPUTABLE_CLAIM_STATUSES, // either party can ask an admin to step in
  },
  limits: { ...c.LIMITS, phonePattern: c.PHONE_PATTERN },
  uploads: c.UPLOADS,
  pagination: { adminMax: c.PAGINATION.admin.max },
  account: {
    allowedEmailDomain: settings.allowedEmailDomain ?? null,
    requireVerification: settings.requireVerification,
  },
  campusLocations: settings.campusLocations,
});

module.exports = publicConfig;
