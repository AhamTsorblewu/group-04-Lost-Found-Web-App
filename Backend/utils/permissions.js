// Role checks used by controllers and services, so "who counts as an admin" is decided in one
// place. Route-level protection is middleware/requireRole.js; these are for the checks that
// depend on the record (the owner of an item, a party to a claim, ...).
const { ROLES } = require("../config/constants");

const isAdmin = (user) => user?.role === ROLES.ADMIN;
const sameId = (a, b) => String(a?._id ?? a) === String(b?._id ?? b);

module.exports = { isAdmin, sameId };
