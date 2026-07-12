const { asyncHandler } = require('../../middleware/errorHandler');
const service = require('./asset.service');

exports.list = asyncHandler(async (req, res) => {
  const result = await service.list(req.query, req.user);
  res.json({ success: true, ...result });
});

exports.create = asyncHandler(async (req, res) => {
  const asset = await service.create(req.body, req.user);
  res.status(201).json({ success: true, data: asset, message: `Asset registered with tag ${asset.assetTag}` });
});

exports.get = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await service.get(req.params.id) });
});

exports.update = asyncHandler(async (req, res) => {
  const asset = await service.update(req.params.id, req.body, req.user);
  res.json({ success: true, data: asset, message: 'Asset updated' });
});

exports.history = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await service.history(req.params.id) });
});

exports.qrcode = asyncHandler(async (req, res) => {
  const png = await service.qrcodePng(req.params.id);
  res.set('Content-Type', 'image/png');
  res.send(png);
});

exports.lookupByCode = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await service.lookupByCode(req.params.code) });
});
