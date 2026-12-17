// Application-wide rules that are the same in every environment. They are NOT environment
// variables: changing one changes what the product allows, so it is a code change that is
// reviewed and tested. Anything that differs per deployment lives in config/settings.js instead.
//
// The frontend does not copy these. It reads the ones it needs from GET /api/config
// (see config/publicConfig.js), so a limit or a list is only ever written down once.

const ROLES = Object.freeze({ USER: "user", ADMIN: "admin" });
const USER_STATUSES = ["active", "suspended"];
const VERIFICATION_STATUSES = ["none", "pending", "approved", "rejected"];

const ITEM_TYPES = ["lost", "found"];
const ITEM_STATUSES = ["active", "claimed", "returned", "removed"];
// What the public may see. "removed" listings are visible to nobody but admins.
const PUBLIC_ITEM_STATUSES = ["active", "claimed", "returned"];
const ITEM_CATEGORIES = [
  "Electronics",
  "ID Cards",
  "Bags",
  "Clothing",
  "Books",
  "Keys",
  "Accessories",
  "Other",
];

// Order is the order of the claim's life, and is the order the UI lists them in
const CLAIM_STATUSES = ["Pending", "Under Review", "Approved", "Rejected", "Disputed", "Returned"];
// Claims the finder can still decide on
const OPEN_CLAIM_STATUSES = ["Pending", "Under Review"];
// Claims either party can ask an admin to step in on
const DISPUTABLE_CLAIM_STATUSES = ["Pending", "Under Review", "Approved", "Rejected"];
// Once a claim is in one of these, the two parties see each other's contact details
const CONTACT_RELEASED_STATUSES = ["Approved", "Returned"];
// Notes the system writes into a claim's history by itself. They are flagged as `automatic` in the
// API, so the timeline can leave out what adds nothing instead of matching on the wording.
const CLAIM_SYSTEM_NOTES = {
  submitted: "Claim submitted",
  underReview: "The finder is reviewing your claim",
};
const DISPUTE_OUTCOMES = ["approve", "reject", "dismiss"];

// The kinds of in-app notification. The frontend has a title and an icon for each of them
// (Frontend/src/lib/notifications.ts); a test keeps the two lists equal.
const NOTIFICATION_TYPES = [
  "claim_received", // finder: someone claimed your item
  "claim_under_review", // claimant: the finder opened your claim
  "claim_approved",
  "claim_rejected",
  "claim_returned",
  "dispute_opened", // the other party + admins
  "dispute_resolved", // both parties
  "listing_removed", // owner: an admin removed your listing
  "verification_approved",
  "verification_rejected",
];

const AUDIT_TARGET_TYPES = ["user", "item", "claim"];

// Human-readable reference numbers: FND-24001, LST-24002, CLM-10001. The numbers continue from
// `start`, so existing references never change.
const REFS = {
  found: { prefix: "FND", start: 24001 },
  lost: { prefix: "LST", start: 24001 },
  claim: { prefix: "CLM", start: 10001 },
};

// Field limits. Both the API (validators/) and the models enforce them, and the forms in the
// frontend read them from GET /api/config so the two can't drift apart.
const LIMITS = {
  name: 100,
  studentId: 30,
  programme: 100,
  phone: 20,
  passwordMin: 8,
  passwordMax: 72, // bcrypt only uses the first 72 bytes
  itemTitle: 120,
  itemDescription: 2000,
  itemLocation: 200,
  verificationQuestion: 300,
  verificationAnswer: 100,
  claimAnswer: 300,
  claimDetails: 2000,
  disputeReasonMin: 10,
  resolutionNoteMin: 5,
  note: 1000, // reasons and decision notes
  shortNote: 500, // listing removal reason, verification note, user status note
  search: 100,
};

// An HTML `pattern` and, anchored, the server's check: one definition for both
const PHONE_PATTERN = "\\+?[0-9][0-9 \\(\\)\\-]{6,19}";

const UPLOADS = {
  maxFileBytes: 10 * 1024 * 1024,
  maxPhotos: 5, // per listing
  maxProofFiles: 5, // per claim
  maxVerificationFiles: 1,
  photo: { types: ["image/jpeg", "image/png", "image/webp"], label: "JPG, PNG or WebP" },
  proof: {
    types: ["image/jpeg", "image/png", "image/webp", "application/pdf"],
    label: "JPG, PNG, WebP or PDF",
  },
};

const PAGINATION = {
  items: { default: 12, max: 50 },
  notifications: { default: 20, max: 50 },
  admin: { default: 20, max: 100 },
};

const RELATED_ITEMS_LIMIT = 3;
// The admin overview's "last N days" figures and chart
const ACTIVITY_DAYS = 7;
// Forgiveness for a phone whose clock is a little fast when it sends "today"
const CLOCK_SKEW_MS = 60 * 1000;
const BCRYPT_ROUNDS = 10;
const DEFAULT_SESSION_TTL_HOURS = 12;

// Suggestions for the "campus location" filter. They are only suggestions: the field accepts any
// text. A deployment for another campus overrides them with CAMPUS_LOCATIONS (see settings.js).
const DEFAULT_CAMPUS_LOCATIONS = [
  "Balme Library",
  "JQB",
  "Night Market",
  "Commonwealth Hall",
  "Legon Hall",
  "Akuafo Hall",
  "Mensah Sarbah Hall",
  "Volta Hall",
  "Great Hall",
  "Central Cafeteria",
];

module.exports = {
  ROLES,
  USER_STATUSES,
  VERIFICATION_STATUSES,
  ITEM_TYPES,
  ITEM_STATUSES,
  PUBLIC_ITEM_STATUSES,
  ITEM_CATEGORIES,
  CLAIM_STATUSES,
  OPEN_CLAIM_STATUSES,
  DISPUTABLE_CLAIM_STATUSES,
  CONTACT_RELEASED_STATUSES,
  CLAIM_SYSTEM_NOTES,
  DISPUTE_OUTCOMES,
  AUDIT_TARGET_TYPES,
  NOTIFICATION_TYPES,
  REFS,
  LIMITS,
  PHONE_PATTERN,
  UPLOADS,
  PAGINATION,
  RELATED_ITEMS_LIMIT,
  ACTIVITY_DAYS,
  CLOCK_SKEW_MS,
  BCRYPT_ROUNDS,
  DEFAULT_SESSION_TTL_HOURS,
  DEFAULT_CAMPUS_LOCATIONS,
};
