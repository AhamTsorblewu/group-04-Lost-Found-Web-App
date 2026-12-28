// Request schemas for every route, grouped by router. Used with middleware/validate.js.
const { z, text, optionalNote, objectId, idParams, oneOf, pagination } = require("./common");
const {
  ROLES,
  USER_STATUSES,
  VERIFICATION_STATUSES,
  ITEM_TYPES: TYPES,
  ITEM_CATEGORIES: CATEGORIES,
  ITEM_STATUSES,
  PUBLIC_ITEM_STATUSES,
  CLAIM_STATUSES,
  DISPUTE_OUTCOMES,
  AUDIT_TARGET_TYPES,
  LIMITS,
  PHONE_PATTERN,
  UPLOADS,
  PAGINATION,
  CLOCK_SKEW_MS,
} = require("../config/constants");

const ROLE_VALUES = Object.values(ROLES);
const MAX_PHOTOS = UPLOADS.maxPhotos;

const email = z
  .string({ error: "email is required" })
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: "email must be a valid email address" }));

const phone = z
  .string({ error: "phone is required" })
  .trim()
  .regex(new RegExp(`^${PHONE_PATTERN}$`), { error: "phone must be a valid phone number" });

// Required date that can't be in the future (allows a little clock skew)
const pastDate = (field) =>
  z
    .custom((v) => v !== undefined && v !== "", { error: `${field} is required` })
    .pipe(z.coerce.date({ error: `${field} must be a valid date` }))
    .refine((d) => d.getTime() <= Date.now() + CLOCK_SKEW_MS, { error: `${field} can't be in the future` });

const searchText = z
  .string()
  .trim()
  .max(LIMITS.search, { error: `Search text must be at most ${LIMITS.search} characters` })
  .optional();

// `images` on edit = the current photo URLs to keep. Accepts a JSON array, a JSON string
// (multipart) or a single URL.
const parseUrlList = (value) => {
  if (typeof value !== "string") return value;
  const trimmed = value.trim();
  if (trimmed === "") return [];
  if (!trimmed.startsWith("[")) return [trimmed];
  try {
    return JSON.parse(trimmed);
  } catch {
    return null;
  }
};
const keepImages = z
  .preprocess(
    parseUrlList,
    z.array(z.string(), { error: "images must be a list of the item's current image URLs" })
  )
  .optional();

// ---------- auth ----------
const auth = {
  register: {
    body: z.object({
      name: text("name", LIMITS.name),
      email,
      password: z
        .string({ error: "password is required" })
        .min(LIMITS.passwordMin, { error: `Password must be at least ${LIMITS.passwordMin} characters` })
        .max(LIMITS.passwordMax, { error: `Password must be at most ${LIMITS.passwordMax} characters` }),
      studentId: text("studentId", LIMITS.studentId),
      programme: text("programme", LIMITS.programme),
      phone,
    }),
  },
  login: {
    body: z.object({
      email: z.string({ error: "email is required" }).trim().toLowerCase().min(1, { error: "email is required" }),
      password: z.string({ error: "password is required" }).min(1, { error: "password is required" }),
    }),
  },
};

// ---------- users ----------
const users = {
  updateMe: {
    body: z
      .object({
        name: text("name", LIMITS.name).optional(),
        phone: phone.optional(),
        programme: text("programme", LIMITS.programme).optional(),
      })
      .refine((b) => Object.values(b).some((v) => v !== undefined), {
        error: "Nothing to update. Editable fields: name, phone, programme",
      }),
  },
  updateStatus: {
    params: idParams,
    body: z.object({
      status: oneOf("status", USER_STATUSES),
      note: optionalNote(LIMITS.shortNote),
    }),
  },
};

// ---------- items ----------
const items = {
  list: {
    query: z.object({
      type: oneOf("type", TYPES).optional(),
      category: oneOf("category", CATEGORIES).optional(),
      status: oneOf("status", [...PUBLIC_ITEM_STATUSES, "all"]).default("active"),
      q: searchText,
      location: searchText,
      from: z.coerce.date({ error: "from must be a valid date" }).optional(),
      to: z
        .string()
        .trim()
        .refine((s) => !Number.isNaN(new Date(s).getTime()), { error: "to must be a valid date" })
        .transform((s) => {
          const d = new Date(s);
          // A bare date like 2026-12-01 means "up to the end of that day"
          if (/^\d{4}-\d{2}-\d{2}$/.test(s)) d.setUTCHours(23, 59, 59, 999);
          return d;
        })
        .optional(),
      sort: oneOf("sort", ["newest", "oldest"]).default("newest"),
      ...pagination(PAGINATION.items.default, PAGINATION.items.max),
    }),
  },
  byId: { params: idParams },
  create: {
    body: z
      .object({
        type: oneOf("type", TYPES),
        title: text("title", LIMITS.itemTitle),
        category: oneOf("category", CATEGORIES),
        description: text("description", LIMITS.itemDescription),
        location: text("location", LIMITS.itemLocation),
        date: pastDate("date"),
        verificationQuestion: text("verificationQuestion", LIMITS.verificationQuestion).optional(),
        verificationAnswer: text("verificationAnswer", LIMITS.verificationAnswer).optional(),
        images: z
          .never({ error: 'Photos must be uploaded as files in the multipart field "photos"' })
          .optional(),
      })
      .superRefine((b, ctx) => {
        if (b.type !== "found") return;
        for (const field of ["verificationQuestion", "verificationAnswer"]) {
          if (!b[field]) {
            ctx.addIssue({ code: "custom", path: [field], message: `Found items need a ${field}` });
          }
        }
      }),
  },
  update: {
    params: idParams,
    body: z.object({
      type: oneOf("type", TYPES).optional(), // only to reject a change; see controller
      title: text("title", LIMITS.itemTitle).optional(),
      category: oneOf("category", CATEGORIES).optional(),
      description: text("description", LIMITS.itemDescription).optional(),
      location: text("location", LIMITS.itemLocation).optional(),
      date: pastDate("date").optional(),
      verificationQuestion: text("verificationQuestion", LIMITS.verificationQuestion).optional(),
      verificationAnswer: text("verificationAnswer", LIMITS.verificationAnswer).optional(),
      images: keepImages.refine((list) => !list || list.length <= MAX_PHOTOS, {
        error: `An item can have at most ${MAX_PHOTOS} photos`,
      }),
    }),
  },
  remove: { params: idParams, body: z.object({ reason: optionalNote(LIMITS.shortNote) }) },
};

// ---------- claims ----------
const claims = {
  create: {
    params: idParams,
    body: z.object({
      answer: text("answer", LIMITS.claimAnswer),
      details: text("details", LIMITS.claimDetails),
    }),
  },
  list: { query: z.object({ status: oneOf("status", CLAIM_STATUSES).optional() }) },
  proof: { params: z.object({ ref: z.string(), index: z.coerce.number().int().min(0) }) },
  review: {
    body: z.object({ decision: oneOf("decision", ["approve", "reject"]), note: optionalNote() }),
  },
  returned: { body: z.object({ note: optionalNote() }) },
  dispute: {
    body: z.object({
      reason: z
        .string({ error: "reason is required" })
        .trim()
        .min(LIMITS.disputeReasonMin, {
          error: `Please give a reason (at least ${LIMITS.disputeReasonMin} characters)`,
        })
        .max(LIMITS.note, { error: `reason must be at most ${LIMITS.note} characters` }),
    }),
  },
};

// ---------- notifications ----------
const notifications = {
  list: {
    query: z.object({ unread: oneOf("unread", ["true", "false"]).optional(), ...pagination(PAGINATION.notifications.default, PAGINATION.notifications.max),
    }),
  },
  byId: { params: idParams },
};

// ---------- admin ----------
const admin = {
  items: {
    query: z.object({
      type: oneOf("type", TYPES).optional(),
      category: oneOf("category", CATEGORIES).optional(),
      status: oneOf("status", ITEM_STATUSES).optional(),
      q: searchText,
      ...pagination(PAGINATION.admin.default, PAGINATION.admin.max),
    }),
  },
  claims: {
    query: z.object({ status: oneOf("status", CLAIM_STATUSES).optional(), q: searchText, ...pagination(PAGINATION.admin.default, PAGINATION.admin.max) }),
  },
  resolve: {
    body: z.object({
      outcome: oneOf("outcome", DISPUTE_OUTCOMES),
      note: z
        .string({ error: "note is required" })
        .trim()
        .min(LIMITS.resolutionNoteMin, {
          error: `Explain the decision in a note (at least ${LIMITS.resolutionNoteMin} characters)`,
        })
        .max(LIMITS.note, { error: `note must be at most ${LIMITS.note} characters` }),
    }),
  },
  users: {
    query: z.object({
      status: oneOf("status", USER_STATUSES).optional(),
      verification: oneOf("verification", VERIFICATION_STATUSES).optional(),
      role: oneOf("role", ROLE_VALUES).optional(),
      q: searchText,
      ...pagination(PAGINATION.admin.default, PAGINATION.admin.max),
    }),
  },
  verifications: {
    query: z.object({ status: oneOf("status", VERIFICATION_STATUSES).default("pending") }),
  },
  verificationUser: { params: z.object({ userId: objectId("user id") }) },
  reviewVerification: {
    params: z.object({ userId: objectId("user id") }),
    body: z
      .object({ decision: oneOf("decision", ["approve", "reject"]), note: optionalNote(LIMITS.shortNote) })
      .refine((b) => b.decision !== "reject" || b.note, {
        path: ["note"],
        error: "Tell the student why in a note, so they can fix it",
      }),
  },
  audit: {
    query: z.object({
      action: z.string().trim().max(LIMITS.search).optional(),
      targetType: oneOf("targetType", AUDIT_TARGET_TYPES).optional(),
      actor: objectId("actor id").optional(),
      ...pagination(PAGINATION.admin.default, PAGINATION.admin.max),
    }),
  },
};

module.exports = { auth, users, items, claims, notifications, admin };
