// Records entries in the audit log. Best effort, like notifications: logged on
// failure, never thrown.
//
//   audit({ actor: req.user.id, action: "user.suspended", targetType: "user", target: user._id,
//           targetRef: user.email, note })
const AuditLog = require("../models/auditLog");

const audit = async ({ actor = null, action, targetType, target, targetRef, note }) => {
  try {
    await AuditLog.create({ actor, action, targetType, target, targetRef, note });
  } catch (err) {
    console.error(`Failed to write audit log (${action}):`, err.message);
  }
};

module.exports = audit;
