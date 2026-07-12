const router = require('express').Router();
const auth = require('../../middleware/auth');
const requireRole = require('../../middleware/rbac');
const { asyncHandler } = require('../../middleware/errorHandler');
const service = require('./report.service');

const managers = requireRole('ADMIN', 'ASSET_MANAGER', 'DEPARTMENT_HEAD');

router.get('/utilization', auth, managers, asyncHandler(async (req, res) => {
  res.json({ success: true, data: await service.utilization() });
}));

router.get('/maintenance-frequency', auth, managers, asyncHandler(async (req, res) => {
  res.json({ success: true, data: await service.maintenanceFrequency() });
}));

router.get('/department-summary', auth, managers, asyncHandler(async (req, res) => {
  res.json({ success: true, data: await service.departmentSummary() });
}));

router.get('/booking-heatmap', auth, managers, asyncHandler(async (req, res) => {
  res.json({ success: true, data: await service.bookingHeatmap() });
}));

router.get('/export', auth, managers, asyncHandler(async (req, res) => {
  const { filename, csv } = await service.exportCsv(req.query.type);
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send(csv);
}));

module.exports = router;
