const router = require('express').Router();
const auth = require('../../middleware/auth');
const requireRole = require('../../middleware/rbac');
const ctrl = require('./org.controller');

// Departments
router.get('/departments', auth, ctrl.listDepartments);
router.post('/departments', auth, requireRole('ADMIN'), ctrl.createDepartment);
router.put('/departments/:id', auth, requireRole('ADMIN'), ctrl.updateDepartment);

// Asset categories
router.get('/categories', auth, ctrl.listCategories);
router.post('/categories', auth, requireRole('ADMIN'), ctrl.createCategory);
router.put('/categories/:id', auth, requireRole('ADMIN'), ctrl.updateCategory);

// Employee directory
router.get('/employees', auth, requireRole('ADMIN', 'ASSET_MANAGER', 'DEPARTMENT_HEAD'), ctrl.listEmployees);
router.get('/employees/me/assets', auth, ctrl.myAssets);
router.put('/employees/:id', auth, requireRole('ADMIN'), ctrl.updateEmployee);
router.put('/employees/:id/role', auth, requireRole('ADMIN'), ctrl.changeRole);

module.exports = router;
