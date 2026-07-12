const prisma = require('../../config/db');
const ApiError = require('../../utils/apiError');
const logActivity = require('../../utils/activityLogger');

const deptInclude = {
  head: { select: { id: true, name: true, email: true } },
  parent: { select: { id: true, name: true } },
  _count: { select: { employees: true, assets: true } },
};

// ── Departments ──────────────────────────────────────────

exports.listDepartments = () =>
  prisma.department.findMany({ include: deptInclude, orderBy: { name: 'asc' } });

exports.createDepartment = async ({ name, code, parentId, headId }, actor) => {
  if (!name?.trim() || !code?.trim()) throw ApiError.badRequest('Name and code are required');
  if (parentId) {
    const parent = await prisma.department.findUnique({ where: { id: parentId } });
    if (!parent) throw ApiError.badRequest('Parent department does not exist');
  }
  const dept = await prisma.department.create({
    data: { name: name.trim(), code: code.trim().toUpperCase(), parentId: parentId || null, headId: headId || null },
    include: deptInclude,
  });
  if (headId) await promoteHeadIfNeeded(headId);
  logActivity(actor.id, 'CREATED_DEPARTMENT', 'Department', dept.id, { name: dept.name });
  return dept;
};

exports.updateDepartment = async (id, { name, code, parentId, headId, isActive }, actor) => {
  const existing = await prisma.department.findUnique({ where: { id } });
  if (!existing) throw ApiError.notFound('Department not found');
  if (parentId === id) throw ApiError.badRequest('A department cannot be its own parent');

  const dept = await prisma.department.update({
    where: { id },
    data: {
      ...(name !== undefined && { name: name.trim() }),
      ...(code !== undefined && { code: code.trim().toUpperCase() }),
      ...(parentId !== undefined && { parentId: parentId || null }),
      ...(headId !== undefined && { headId: headId || null }),
      ...(isActive !== undefined && { isActive }),
    },
    include: deptInclude,
  });
  if (headId) await promoteHeadIfNeeded(headId);
  logActivity(actor.id, 'UPDATED_DEPARTMENT', 'Department', id);
  return dept;
};

// Assigning someone as head implies the DEPARTMENT_HEAD role (unless already senior).
async function promoteHeadIfNeeded(employeeId) {
  const emp = await prisma.employee.findUnique({ where: { id: employeeId } });
  if (emp && emp.role === 'EMPLOYEE') {
    await prisma.employee.update({ where: { id: employeeId }, data: { role: 'DEPARTMENT_HEAD' } });
  }
}

// ── Categories ───────────────────────────────────────────

exports.listCategories = () =>
  prisma.assetCategory.findMany({
    include: { _count: { select: { assets: true } } },
    orderBy: { name: 'asc' },
  });

exports.createCategory = async ({ name, description, customFields }, actor) => {
  if (!name?.trim()) throw ApiError.badRequest('Category name is required');
  const cat = await prisma.assetCategory.create({
    data: { name: name.trim(), description: description || null, customFields: customFields || null },
  });
  logActivity(actor.id, 'CREATED_CATEGORY', 'AssetCategory', cat.id, { name: cat.name });
  return cat;
};

exports.updateCategory = async (id, { name, description, customFields, isActive }, actor) => {
  const cat = await prisma.assetCategory.update({
    where: { id },
    data: {
      ...(name !== undefined && { name: name.trim() }),
      ...(description !== undefined && { description }),
      ...(customFields !== undefined && { customFields }),
      ...(isActive !== undefined && { isActive }),
    },
  });
  logActivity(actor.id, 'UPDATED_CATEGORY', 'AssetCategory', id);
  return cat;
};

// ── Employees ────────────────────────────────────────────

exports.listEmployees = async (query, user) => {
  const where = {};
  if (query.search) {
    where.OR = [
      { name: { contains: query.search, mode: 'insensitive' } },
      { email: { contains: query.search, mode: 'insensitive' } },
    ];
  }
  if (query.departmentId) where.departmentId = query.departmentId;
  if (query.role) where.role = query.role;
  // Department heads only see their own department's people
  if (user.role === 'DEPARTMENT_HEAD') where.departmentId = user.departmentId;

  return prisma.employee.findMany({
    where,
    select: {
      id: true, name: true, email: true, role: true, isActive: true, createdAt: true,
      department: { select: { id: true, name: true } },
    },
    orderBy: { name: 'asc' },
  });
};

exports.myAssets = (employeeId) =>
  prisma.allocation.findMany({
    where: { employeeId, status: 'ACTIVE' },
    include: { asset: { include: { category: true } } },
    orderBy: { allocatedAt: 'desc' },
  });

exports.updateEmployee = async (id, { departmentId, isActive }, actor) => {
  const emp = await prisma.employee.update({
    where: { id },
    data: {
      ...(departmentId !== undefined && { departmentId: departmentId || null }),
      ...(isActive !== undefined && { isActive }),
    },
    select: { id: true, name: true, email: true, role: true, isActive: true, departmentId: true },
  });
  logActivity(actor.id, 'UPDATED_EMPLOYEE', 'Employee', id);
  return emp;
};

exports.changeRole = async (id, role, actor) => {
  const VALID = ['EMPLOYEE', 'DEPARTMENT_HEAD', 'ASSET_MANAGER'];
  if (!VALID.includes(role)) {
    throw ApiError.badRequest(`Role must be one of: ${VALID.join(', ')} (ADMIN cannot be assigned)`);
  }
  if (id === actor.id) throw ApiError.badRequest('You cannot change your own role');

  const target = await prisma.employee.findUnique({ where: { id } });
  if (!target) throw ApiError.notFound('Employee not found');
  if (target.role === 'ADMIN') throw ApiError.forbidden('Admin accounts cannot be modified');

  const emp = await prisma.employee.update({
    where: { id },
    data: { role },
    select: { id: true, name: true, email: true, role: true },
  });
  logActivity(actor.id, 'CHANGED_ROLE', 'Employee', id, { newRole: role });
  return emp;
};
