const { asyncHandler } = require('../../middleware/errorHandler');
const service = require('./audit.service');

exports.list = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await service.list() });
});

exports.create = asyncHandler(async (req, res) => {
  const cycle = await service.create(req.body, req.user);
  res.status(201).json({ success: true, data: cycle, message: `Audit cycle opened with ${cycle.items.length} assets in scope` });
});

exports.get = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await service.get(req.params.id) });
});

exports.markItem = asyncHandler(async (req, res) => {
  const item = await service.markItem(req.params.id, req.params.assetId, req.body, req.user);
  res.json({ success: true, data: item, message: `Asset marked ${item.mark}` });
});

exports.close = asyncHandler(async (req, res) => {
  const result = await service.close(req.params.id, req.user);
  res.json({ success: true, data: result, message: 'Audit cycle closed' });
});
