const router = require('express').Router();
const auth = require('../../middleware/auth');
const requireRole = require('../../middleware/rbac');
const ctrl = require('./asset.controller');

router.get('/', auth, ctrl.list);
router.post('/', auth, requireRole('ASSET_MANAGER', 'ADMIN'), ctrl.create);
router.get('/:id', auth, ctrl.get);
router.put('/:id', auth, requireRole('ASSET_MANAGER', 'ADMIN'), ctrl.update);
router.get('/:id/history', auth, ctrl.history);
router.get('/:id/qrcode', auth, ctrl.qrcode);
router.get('/lookup/:code', auth, ctrl.lookupByCode);

module.exports = router;
