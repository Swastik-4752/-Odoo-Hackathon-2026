const router = require('express').Router();
const auth = require('../../middleware/auth');
const requireRole = require('../../middleware/rbac');
const ctrl = require('./allocation.controller');

router.get('/', auth, ctrl.listTransfers);
router.post('/', auth, ctrl.requestTransfer);
router.put('/:id/approve', auth, requireRole('ASSET_MANAGER', 'ADMIN', 'DEPARTMENT_HEAD'), ctrl.approveTransfer);
router.put('/:id/reject', auth, requireRole('ASSET_MANAGER', 'ADMIN', 'DEPARTMENT_HEAD'), ctrl.rejectTransfer);

module.exports = router;
