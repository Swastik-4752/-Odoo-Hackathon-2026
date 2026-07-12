const router = require('express').Router();
const auth = require('../../middleware/auth');
const { asyncHandler } = require('../../middleware/errorHandler');
const service = require('./dashboard.service');

router.get('/kpis', auth, asyncHandler(async (req, res) => {
  res.json({ success: true, data: await service.kpis(req.user) });
}));

module.exports = router;
