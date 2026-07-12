const router = require('express').Router();
const auth = require('../../middleware/auth');
const requireRole = require('../../middleware/rbac');
const ctrl = require('./allocation.controller');

router.get('/', auth, ctrl.list);
router.post('/', auth, requireRole('ASSET_MANAGER', 'ADMIN', 'DEPARTMENT_HEAD'), ctrl.create);
router.post('/:id/return', auth, requireRole('ASSET_MANAGER', 'ADMIN'), ctrl.markReturned);
router.post('/:id/request-return', auth, ctrl.requestReturn); // holder-initiated

module.exports = router;
