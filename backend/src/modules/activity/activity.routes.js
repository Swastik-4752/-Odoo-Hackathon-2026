const router = require('express').Router();
const auth = require('../../middleware/auth');
const requireRole = require('../../middleware/rbac');
const { asyncHandler } = require('../../middleware/errorHandler');
const prisma = require('../../config/db');

router.get('/', auth, requireRole('ADMIN', 'ASSET_MANAGER'), asyncHandler(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page) || 1);
  const limit = Math.min(100, parseInt(req.query.limit) || 30);

  const where = {};
  if (req.query.entityType) where.entityType = req.query.entityType;
  if (req.query.actorId) where.actorId = req.query.actorId;
  if (req.query.from || req.query.to) {
    where.createdAt = {
      ...(req.query.from ? { gte: new Date(req.query.from) } : {}),
      ...(req.query.to ? { lte: new Date(req.query.to) } : {}),
    };
  }

  const [data, total] = await Promise.all([
    prisma.activityLog.findMany({
      where,
      include: { actor: { select: { id: true, name: true, role: true } } },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.activityLog.count({ where }),
  ]);

  res.json({ success: true, data, total, page, pages: Math.ceil(total / limit) });
}));

module.exports = router;
