const { asyncHandler } = require('../../middleware/errorHandler');
const service = require('./allocation.service');

exports.list = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await service.list(req.query, req.user) });
});

exports.create = asyncHandler(async (req, res) => {
  const allocation = await service.create(req.body, req.user);
  res.status(201).json({ success: true, data: allocation, message: 'Asset allocated' });
});

exports.markReturned = asyncHandler(async (req, res) => {
  const allocation = await service.markReturned(req.params.id, req.body, req.user);
  res.json({ success: true, data: allocation, message: 'Asset returned and available again' });
});

exports.requestReturn = asyncHandler(async (req, res) => {
  const allocation = await service.requestReturn(req.params.id, req.body.note, req.user);
  res.json({ success: true, data: allocation, message: 'Return requested — an Asset Manager will check the asset in' });
});

exports.listTransfers = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await service.listTransfers(req.query, req.user) });
});

exports.requestTransfer = asyncHandler(async (req, res) => {
  const transfer = await service.requestTransfer(req.body, req.user);
  res.status(201).json({ success: true, data: transfer, message: 'Transfer requested — pending approval' });
});

exports.approveTransfer = asyncHandler(async (req, res) => {
  const transfer = await service.approveTransfer(req.params.id, req.user);
  res.json({ success: true, data: transfer, message: 'Transfer approved and asset re-allocated' });
});

exports.rejectTransfer = asyncHandler(async (req, res) => {
  const transfer = await service.rejectTransfer(req.params.id, req.body.reason, req.user);
  res.json({ success: true, data: transfer, message: 'Transfer rejected' });
});
