const { asyncHandler } = require('../../middleware/errorHandler');
const service = require('./booking.service');

exports.list = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await service.list(req.query, req.user) });
});

exports.create = asyncHandler(async (req, res) => {
  const booking = await service.create(req.body, req.user);
  res.status(201).json({ success: true, data: booking, message: 'Booking confirmed' });
});

exports.cancel = asyncHandler(async (req, res) => {
  const booking = await service.cancel(req.params.id, req.user);
  res.json({ success: true, data: booking, message: 'Booking cancelled' });
});

exports.reschedule = asyncHandler(async (req, res) => {
  const booking = await service.reschedule(req.params.id, req.body, req.user);
  res.json({ success: true, data: booking, message: 'Booking rescheduled' });
});
