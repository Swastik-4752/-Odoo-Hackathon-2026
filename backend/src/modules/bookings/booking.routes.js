const router = require('express').Router();
const auth = require('../../middleware/auth');
const ctrl = require('./booking.controller');

router.get('/', auth, ctrl.list);
router.post('/', auth, ctrl.create);
router.put('/:id/cancel', auth, ctrl.cancel);
router.put('/:id/reschedule', auth, ctrl.reschedule);

module.exports = router;
