const { asyncHandler } = require('../../middleware/errorHandler');
const service = require('./org.service');

exports.listDepartments = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await service.listDepartments() });
});

exports.createDepartment = asyncHandler(async (req, res) => {
  const dept = await service.createDepartment(req.body, req.user);
  res.status(201).json({ success: true, data: dept, message: 'Department created' });
});

exports.updateDepartment = asyncHandler(async (req, res) => {
  const dept = await service.updateDepartment(req.params.id, req.body, req.user);
  res.json({ success: true, data: dept, message: 'Department updated' });
});

exports.listCategories = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await service.listCategories() });
});

exports.createCategory = asyncHandler(async (req, res) => {
  const cat = await service.createCategory(req.body, req.user);
  res.status(201).json({ success: true, data: cat, message: 'Category created' });
});

exports.updateCategory = asyncHandler(async (req, res) => {
  const cat = await service.updateCategory(req.params.id, req.body, req.user);
  res.json({ success: true, data: cat, message: 'Category updated' });
});

exports.listEmployees = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await service.listEmployees(req.query, req.user) });
});

exports.myAssets = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await service.myAssets(req.user.id) });
});

exports.updateEmployee = asyncHandler(async (req, res) => {
  const emp = await service.updateEmployee(req.params.id, req.body, req.user);
  res.json({ success: true, data: emp, message: 'Employee updated' });
});

exports.changeRole = asyncHandler(async (req, res) => {
  const emp = await service.changeRole(req.params.id, req.body.role, req.user);
  res.json({ success: true, data: emp, message: `Role changed to ${emp.role}` });
});
