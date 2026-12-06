// Throw from services/controllers; the central error handler sends err.status + err.message
const httpError = (status, message) => Object.assign(new Error(message), { status });

module.exports = httpError;
