const AuditEvent = require("../models/AuditEvent");

async function recordAuditEvent({
  actor,
  action,
  targetType,
  targetId,
  summary,
  reason = "",
  metadata = {},
}) {
  if (!actor?._id || !targetId) return null;
  try {
    return await AuditEvent.create({
      actorId: actor._id,
      actorRole: actor.role,
      action,
      targetType,
      targetId,
      summary,
      reason,
      metadata,
    });
  } catch (error) {
    console.error(JSON.stringify({
      level: "error",
      event: "audit_event_failed",
      action,
      targetType,
      targetId: String(targetId),
      message: error.message,
    }));
    return null;
  }
}

module.exports = { recordAuditEvent };
