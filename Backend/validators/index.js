// Request schemas for every route, grouped by router. Used with middleware/validate.js.
const { z, text, optionalNote, objectId, idParams, oneOf, pagination } = require("./common");
const { CATEGORIES, TYPES, STATUSES: ITEM_STATUSES } = require("../models/item");
const { STATUSES: CLAIM_STATUSES } = require("../models/claim");

const PUBLIC_ITEM_STATUSES = ["active", "claimed", "returned"];
const VERIFICATION_STATUSES = ["none", "pending", "approved", "rejected"];
const MAX_PHOTOS = 5;

const email = z
  .string({ error: "email is required" })
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: "email must be a valid email address" }));

const phone = z
  .string({ error: "phone is required" })
  .trim()
  .regex(/^\+?[0-9][0-9 ()-]{6,19}$/, { error: "phone must be a valid phone number" });

// Required date that can't be in the future (allows a minute of clock skew)
const pastDate = (field) =>
  z
    .custom((v) => v !== undefined && v !== "", { error: `${field} is required` })
    .pipe(z.coerce.date({ error: `${field} must be a valid date` }))
    .refine((d) => d.getTime() <= Date.now() + 60 * 1000, { error: `${field} can't be in the future` });

const searchText = z.string().trim().max(100, { error: "Search text must be at most 100 characters" }).optional();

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
      name: text("name", 100),
      email,
      password: z
        .string({ error: "password is required" })
        .min(8, { error: "Password must be at least 8 characters" })
        .max(72, { error: "Password must be at most 72 characters" }),
      studentId: text("studentId", 30),
      programme: text("programme", 100),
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
        name: text("name", 100).optional(),
        phone: phone.optional(),
        programme: text("programme", 100).optional(),
      })
      .refine((b) => Object.values(b).some((v) => v !== undefined), {
        error: "Nothing to update. Editable fields: name, phone, programme",
      }),
  },
  updateStatus: {
    params: idParams,
    body: z.object({
      status: oneOf("status", ["active", "suspended"]),
      note: optionalNote(500),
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
      ...pagination(12, 50),
    }),
  },
  byId: { params: idParams },
  create: {
    body: z
      .object({
        type: oneOf("type", TYPES),
        title: text("title", 120),
        category: oneOf("category", CATEGORIES),
        description: text("description", 2000),
        location: text("location", 200),
        date: pastDate("date"),
        verificationQuestion: text("verificationQuestion", 300).optional(),
        verificationAnswer: text("verificationAnswer", 100).optional(),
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
      title: text("title", 120).optional(),
      category: oneOf("category", CATEGORIES).optional(),
      description: text("description", 2000).optional(),
      location: text("location", 200).optional(),
      date: pastDate("date").optional(),
      verificationQuestion: text("verificationQuestion", 300).optional(),
      verificationAnswer: text("verificationAnswer", 100).optional(),
      images: keepImages.refine((list) => !list || list.length <= MAX_PHOTOS, {
        error: `An item can have at most ${MAX_PHOTOS} photos`,
      }),
    }),
  },
  remove: { params: idParams, body: z.object({ reason: optionalNote(500) }) },
};

// ---------- claims ----------
const claims = {
  create: {
    params: idParams,
    body: z.object({ answer: text("answer", 300), details: text("details", 2000) }),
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
        .min(10, { error: "Please give a reason (at least 10 characters)" })
        .max(1000, { error: "reason must be at most 1000 characters" }),
    }),
  },
};

// ---------- notifications ----------
const notifications = {
  list: {
    query: z.object({ unread: oneOf("unread", ["true", "false"]).optional(), ...pagination(20, 50) }),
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
      ...pagination(20, 100),
    }),
  },
  claims: {
    query: z.object({ status: oneOf("status", CLAIM_STATUSES).optional(), q: searchText, ...pagination(20, 100) }),
  },
  resolve: {
    body: z.object({
      outcome: oneOf("outcome", ["approve", "reject", "dismiss"]),
      note: z
        .string({ error: "note is required" })
        .trim()
        .min(5, { error: "Explain the decision in a note (at least 5 characters)" })
        .max(1000, { error: "note must be at most 1000 characters" }),
    }),
  },
  users: {
    query: z.object({
      status: oneOf("status", ["active", "suspended"]).optional(),
      verification: oneOf("verification", VERIFICATION_STATUSES).optional(),
      role: oneOf("role", ["user", "admin"]).optional(),
      q: searchText,
      ...pagination(20, 100),
    }),
  },
  verifications: {
    query: z.object({ status: oneOf("status", VERIFICATION_STATUSES).default("pending") }),
  },
  verificationUser: { params: z.object({ userId: objectId("user id") }) },
  reviewVerification: {
    params: z.object({ userId: objectId("user id") }),
    body: z
      .object({ decision: oneOf("decision", ["approve", "reject"]), note: optionalNote(500) })
      .refine((b) => b.decision !== "reject" || b.note, {
        path: ["note"],
        error: "Tell the student why in a note, so they can fix it",
      }),
  },
  audit: {
    query: z.object({
      action: z.string().trim().max(100).optional(),
      targetType: oneOf("targetType", ["user", "item", "claim"]).optional(),
      actor: objectId("actor id").optional(),
      ...pagination(20, 100),
    }),
  },
};

module.exports = { auth, users, items, claims, notifications, admin };
