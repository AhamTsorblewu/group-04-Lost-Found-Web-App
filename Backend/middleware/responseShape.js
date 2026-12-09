// Gives every JSON response the same shape, so the frontend can always do the same thing:
//
//   success (2xx/3xx): { message?, data: { ...everything else } }
//   failure (4xx/5xx): { message, errors?, code? }      (sent as-is by handlers / errorHandler)
//
// Handlers keep writing res.json({ message, item }) and this turns it into
// { message, data: { item } }.
const responseShape = (req, res, next) => {
  const json = res.json.bind(res);

  res.json = (body) => {
    const isPlainObject = body !== null && typeof body === "object" && !Array.isArray(body);
    if (res.statusCode >= 400 || !isPlainObject || "data" in body) return json(body);

    const { message, ...data } = body;
    return json(message === undefined ? { data } : { message, data });
  };

  next();
};

module.exports = responseShape;
