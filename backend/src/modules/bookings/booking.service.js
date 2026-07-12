const prisma = require('../../config/db');
const ApiError = require('../../utils/apiError');
const logActivity = require('../../utils/activityLogger');
const notify = require('../../utils/notify');

const bookingInclude = {
  asset: { select: { id: true, name: true, assetTag: true, location: true } },
  employee: { select: { id: true, name: true } },
};

// Booking status is time-derived; recompute on read so it is always fresh
// without needing a cron job.
function deriveStatus(b, now = new Date()) {
  if (b.status === 'CANCELLED') return 'CANCELLED';
  if (b.endTime <= now) return 'COMPLETED';
  if (b.startTime <= now) return 'ONGOING';
  return 'UPCOMING';
}

exports.list = async (query, user) => {
  const where = {};
  if (query.assetId) where.assetId = query.assetId;
  if (query.employeeId) where.employeeId = query.employeeId;
  if (query.mine === 'true') where.employeeId = user.id;

  const bookings = await prisma.booking.findMany({
    where,
    include: bookingInclude,
    orderBy: { startTime: 'desc' },
  });

  const now = new Date();
  let result = bookings.map((b) => ({ ...b, status: deriveStatus(b, now) }));
  if (query.status) result = result.filter((b) => b.status === query.status);
  return result;
};

async function assertNoOverlap(assetId, startTime, endTime, excludeId = null) {
  // Classic interval overlap: existing.start < new.end AND existing.end > new.start
  const conflict = await prisma.booking.findFirst({
    where: {
      assetId,
      status: { not: 'CANCELLED' },
      endTime: { gt: startTime },
      startTime: { lt: endTime },
      ...(excludeId ? { id: { not: excludeId } } : {}),
    },
    include: { employee: { select: { name: true } } },
  });
  if (conflict) {
    throw ApiError.conflict('Time slot overlaps with an existing booking', 'BOOKING_CONFLICT', {
      conflict: { startTime: conflict.startTime, endTime: conflict.endTime, bookedBy: conflict.employee.name },
    });
  }
}

function parseWindow({ startTime, endTime }) {
  if (!startTime || !endTime) throw ApiError.badRequest('startTime and endTime are required');
  const start = new Date(startTime);
  const end = new Date(endTime);
  if (isNaN(start) || isNaN(end)) throw ApiError.badRequest('Invalid date format');
  if (end <= start) throw ApiError.badRequest('End time must be after start time');
  if (end < new Date()) throw ApiError.badRequest('Cannot book a slot in the past');
  return { start, end };
}

exports.create = async (body, actor) => {
  const { assetId, purpose } = body;
  if (!assetId) throw ApiError.badRequest('assetId is required');
  const { start, end } = parseWindow(body);

  const asset = await prisma.asset.findUnique({ where: { id: assetId } });
  if (!asset) throw ApiError.notFound('Asset not found');
  if (!asset.isBookable) throw ApiError.badRequest('This asset is not a bookable shared resource');
  if (['LOST', 'RETIRED', 'DISPOSED', 'UNDER_MAINTENANCE'].includes(asset.status)) {
    throw ApiError.unprocessable(`Asset is ${asset.status.toLowerCase().replace('_', ' ')} and cannot be booked`);
  }

  // Check + create atomically so two simultaneous requests can't both pass.
  const booking = await prisma.$transaction(async (tx) => {
    const conflict = await tx.booking.findFirst({
      where: { assetId, status: { not: 'CANCELLED' }, endTime: { gt: start }, startTime: { lt: end } },
      include: { employee: { select: { name: true } } },
    });
    if (conflict) {
      throw ApiError.conflict('Time slot overlaps with an existing booking', 'BOOKING_CONFLICT', {
        conflict: { startTime: conflict.startTime, endTime: conflict.endTime, bookedBy: conflict.employee.name },
      });
    }
    return tx.booking.create({
      data: { assetId, employeeId: actor.id, startTime: start, endTime: end, purpose: purpose || null },
      include: bookingInclude,
    });
  }, { isolationLevel: 'Serializable' });

  logActivity(actor.id, 'CREATED_BOOKING', 'Booking', booking.id, { asset: asset.assetTag });
  notify(actor.id, 'BOOKING_CONFIRMED', 'Booking confirmed', `${asset.name} booked from ${start.toLocaleString()} to ${end.toLocaleString()}.`);
  return { ...booking, status: deriveStatus(booking) };
};

async function loadOwnBooking(id, user) {
  const booking = await prisma.booking.findUnique({ where: { id }, include: bookingInclude });
  if (!booking) throw ApiError.notFound('Booking not found');
  const canManage = ['ADMIN', 'ASSET_MANAGER'].includes(user.role) || booking.employeeId === user.id;
  if (!canManage) throw ApiError.forbidden('You can only manage your own bookings');
  return booking;
}

exports.cancel = async (id, user) => {
  const booking = await loadOwnBooking(id, user);
  if (booking.status === 'CANCELLED') throw ApiError.unprocessable('Booking is already cancelled');
  if (booking.endTime <= new Date()) throw ApiError.unprocessable('Cannot cancel a completed booking');

  const updated = await prisma.booking.update({ where: { id }, data: { status: 'CANCELLED' }, include: bookingInclude });
  logActivity(user.id, 'CANCELLED_BOOKING', 'Booking', id);
  notify(booking.employeeId, 'BOOKING_CANCELLED', 'Booking cancelled', `Your booking for ${booking.asset.name} was cancelled.`);
  return updated;
};

exports.reschedule = async (id, body, user) => {
  const booking = await loadOwnBooking(id, user);
  if (booking.status === 'CANCELLED') throw ApiError.unprocessable('Cancelled bookings cannot be rescheduled');
  const { start, end } = parseWindow(body);

  await assertNoOverlap(booking.assetId, start, end, id);

  const updated = await prisma.booking.update({
    where: { id },
    data: { startTime: start, endTime: end },
    include: bookingInclude,
  });
  logActivity(user.id, 'RESCHEDULED_BOOKING', 'Booking', id);
  return { ...updated, status: deriveStatus(updated) };
};
