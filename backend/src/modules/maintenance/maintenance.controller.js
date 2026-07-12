const { asyncHandler } = require('../../middleware/errorHandler');
const service = require('./maintenance.service');

exports.list = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await service.list(req.query, req.user) });
});

exports.create = asyncHandler(async (req, res) => {
  const request = await service.create(req.body, req.user);
  res.status(201).json({ success: true, data: request, message: 'Maintenance request raised' });
});

exports.approve = asyncHandler(async (req, res) => {
  const request = await service.approve(req.params.id, req.body, req.user);
  res.json({ success: true, data: request, message: 'Request approved — asset moved to Under Maintenance' });
});

exports.reject = asyncHandler(async (req, res) => {
  const request = await service.reject(req.params.id, req.body.reason, req.user);
  res.json({ success: true, data: request, message: 'Request rejected' });
});

exports.start = asyncHandler(async (req, res) => {
  const request = await service.start(req.params.id, req.user);
  res.json({ success: true, data: request, message: 'Work started' });
});

exports.resolve = asyncHandler(async (req, res) => {
  const request = await service.resolve(req.params.id, req.body, req.user);
  res.json({ success: true, data: request, message: 'Resolved — asset is available again' });
});
