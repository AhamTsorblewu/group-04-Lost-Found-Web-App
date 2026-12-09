// Validates req.body / req.query / req.params against zod schemas and replaces them
// with the parsed (trimmed, coerced, defaulted) values. Unknown fields are dropped.
//
//   router.post("/", validate({ body: createItemSchema }), handler)
//
// On failure: 400 { message: "Validation failed", errors: [{ field, message }] }
const validate = (schemas) => (req, res, next) => {
  const errors = [];

  for (const part of ["params", "query", "body"]) {
    if (!schemas[part]) continue;
    const result = schemas[part].safeParse(req[part] ?? {});
    if (result.success) {
      // Express 5 makes req.query a getter, so define our own property instead of assigning
      Object.defineProperty(req, part, { value: result.data, writable: true, enumerable: true });
    } else {
      for (const issue of result.error.issues) {
        errors.push({ field: issue.path.join(".") || part, message: issue.message });
      }
    }
  }

  if (errors.length) {
    return res.status(400).json({ message: "Validation failed", errors });
  }
  next();
};

module.exports = validate;
