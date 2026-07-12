const router = require('express').Router();
const auth = require('../../middleware/auth');
const requireRole = require('../../middleware/rbac');
const ctrl = require('./audit.controller');

router.get('/', auth, ctrl.list);
router.post('/', auth, requireRole('ADMIN', 'ASSET_MANAGER'), ctrl.create);
router.get('/:id', auth, ctrl.get);
router.put('/:id/items/:assetId', auth, ctrl.markItem);
router.post('/:id/close', auth, requireRole('ADMIN', 'ASSET_MANAGER'), ctrl.close);

module.exports = router;
