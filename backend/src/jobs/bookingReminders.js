const prisma = require('../config/db');
const notify = require('../utils/notify');

// Fires a BOOKING_REMINDER once per booking, ~15 minutes before it starts.
// No cron dependency needed for a local demo — a simple interval is enough.
const REMINDER_WINDOW_MS = 15 * 60 * 1000;
const reminded = new Set();

async function checkReminders() {
  const now = new Date();
  const soon = new Date(now.getTime() + REMINDER_WINDOW_MS);

  const upcoming = await prisma.booking.findMany({
    where: { status: 'UPCOMING', startTime: { gte: now, lte: soon } },
    include: { asset: { select: { name: true, location: true } } },
  });

  for (const b of upcoming) {
    if (reminded.has(b.id)) continue;
    reminded.add(b.id);
    notify(
      b.employeeId,
      'BOOKING_REMINDER',
      'Booking starting soon',
      `${b.asset.name}${b.asset.location ? ` (${b.asset.location})` : ''} starts at ${b.startTime.toLocaleTimeString()}.`
    );
  }
}

function startBookingReminderJob() {
  checkReminders().catch((e) => console.error('[bookingReminders]', e.message));
  setInterval(() => checkReminders().catch((e) => console.error('[bookingReminders]', e.message)), 60 * 1000);
}

module.exports = startBookingReminderJob;
