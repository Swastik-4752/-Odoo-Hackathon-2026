const prisma = require('../config/db');

// Fire-and-forget in-app notification creation.
function notify(employeeId, type, title, message) {
  if (!employeeId) return;
  prisma.notification
    .create({ data: { employeeId, type, title, message } })
    .catch((e) => console.error('[notify]', e.message));
}

module.exports = notify;
