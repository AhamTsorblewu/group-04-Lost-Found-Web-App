// Building blocks shared by the route schemas
const mongoose = require("mongoose");
const { z } = require("zod");
const { LIMITS } = require("../config/constants");

// Required text: trimmed, not empty, capped
const text = (field, max) =>
  z
    .string({ error: `${field} is required` })
    .trim()
    .min(1, { error: `${field} is required` })
    .max(max, { error: `${field} must be at most ${max} characters` });

// Optional free-text note: trimmed; empty becomes undefined
const optionalNote = (max = LIMITS.note) =>
  z
    .string()
    .trim()
    .max(max, { error: `Must be at most ${max} characters` })
    .optional()
    .transform((v) => v || undefined);

const objectId = (field = "id") =>
  z.string().refine((v) => mongoose.isValidObjectId(v), { error: `Invalid ${field}` });

const idParams = z.object({ id: objectId() });

const oneOf = (field, values) =>
  z.enum(values, { error: `${field} must be one of: ${values.join(", ")}` });

// ?page=&limit= with defaults and a cap
const pagination = (defaultLimit, maxLimit) => ({
  page: z.coerce.number({ error: "page must be a number" }).int().min(1, { error: "page must be 1 or more" }).default(1),
  limit: z.coerce
    .number({ error: "limit must be a number" })
    .int()
    .min(1, { error: "limit must be 1 or more" })
    .max(maxLimit, { error: `limit must be at most ${maxLimit}` })
    .default(defaultLimit),
});

module.exports = { z, text, optionalNote, objectId, idParams, oneOf, pagination };
