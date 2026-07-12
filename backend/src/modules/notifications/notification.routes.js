const router = require('express').Router();
const auth = require('../../middleware/auth');
const { asyncHandler } = require('../../middleware/errorHandler');
const prisma = require('../../config/db');

router.get('/', auth, asyncHandler(async (req, res) => {
  const notifications = await prisma.notification.findMany({
    where: { employeeId: req.user.id },
    orderBy: { createdAt: 'desc' },
    take: 50,
  });
  const unread = await prisma.notification.count({ where: { employeeId: req.user.id, isRead: false } });
  res.json({ success: true, data: notifications, unread });
}));

router.put('/read-all', auth, asyncHandler(async (req, res) => {
  await prisma.notification.updateMany({ where: { employeeId: req.user.id, isRead: false }, data: { isRead: true } });
  res.json({ success: true, message: 'All notifications marked read' });
}));

router.put('/:id/read', auth, asyncHandler(async (req, res) => {
  await prisma.notification.updateMany({
    where: { id: req.params.id, employeeId: req.user.id }, // scoped so users can't touch others' notifications
    data: { isRead: true },
  });
  res.json({ success: true, message: 'Marked read' });
}));

module.exports = router;
