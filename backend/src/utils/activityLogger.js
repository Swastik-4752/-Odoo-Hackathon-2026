const prisma = require('../config/db');

// Fire-and-forget activity logging — never blocks or fails the main request.
function logActivity(actorId, action, entityType, entityId, meta = undefined) {
  prisma.activityLog
    .create({ data: { actorId, action, entityType, entityId, meta } })
    .catch((e) => console.error('[activityLog]', e.message));
}

module.exports = logActivity;
