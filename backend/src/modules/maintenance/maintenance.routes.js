const router = require('express').Router();
const auth = require('../../middleware/auth');
const requireRole = require('../../middleware/rbac');
const ctrl = require('./maintenance.controller');

router.get('/', auth, ctrl.list);
router.post('/', auth, ctrl.create);
router.put('/:id/approve', auth, requireRole('ASSET_MANAGER', 'ADMIN'), ctrl.approve);
router.put('/:id/reject', auth, requireRole('ASSET_MANAGER', 'ADMIN'), ctrl.reject);
router.put('/:id/start', auth, requireRole('ASSET_MANAGER', 'ADMIN'), ctrl.start);
router.put('/:id/resolve', auth, requireRole('ASSET_MANAGER', 'ADMIN'), ctrl.resolve);

module.exports = router;
