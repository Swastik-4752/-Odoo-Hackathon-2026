const prisma = require('../../config/db');
const ApiError = require('../../utils/apiError');
const { assertTransition } = require('../../utils/assetStateMachine');
const logActivity = require('../../utils/activityLogger');
const notify = require('../../utils/notify');

const allocInclude = {
  asset: { select: { id: true, name: true, assetTag: true, status: true } },
  employee: { select: { id: true, name: true, email: true } },
  department: { select: { id: true, name: true } },
};

exports.list = async (query, user) => {
  const where = {};
  if (query.status) where.status = query.status;
  if (query.employeeId) where.employeeId = query.employeeId;
  if (query.departmentId) where.departmentId = query.departmentId;
  if (user.role === 'EMPLOYEE') where.employeeId = user.id;
  if (user.role === 'DEPARTMENT_HEAD') where.departmentId = user.departmentId;

  const allocations = await prisma.allocation.findMany({
    where,
    include: allocInclude,
    orderBy: { allocatedAt: 'desc' },
  });

  const now = new Date();
  return allocations.map((a) => ({
    ...a,
    isOverdue: a.status === 'ACTIVE' && a.expectedReturn && a.expectedReturn < now,
  }));
};

exports.create = async ({ assetId, employeeId, departmentId, expectedReturn }, actor) => {
  if (!assetId || !employeeId) throw ApiError.badRequest('assetId and employeeId are required');
  if (expectedReturn && new Date(expectedReturn) < new Date()) {
    throw ApiError.badRequest('Expected return date must be in the future');
  }

  const [asset, employee] = await Promise.all([
    prisma.asset.findUnique({ where: { id: assetId } }),
    prisma.employee.findUnique({ where: { id: employeeId } }),
  ]);
  if (!asset) throw ApiError.notFound('Asset not found');
  if (!employee || !employee.isActive) throw ApiError.badRequest('Employee not found or inactive');

  // THE conflict rule: an already-allocated asset cannot be allocated again.
  if (asset.status === 'ALLOCATED') {
    const current = await prisma.allocation.findFirst({
      where: { assetId, status: 'ACTIVE' },
      include: { employee: { select: { id: true, name: true, email: true } } },
    });
    throw ApiError.conflict('Asset is already allocated', 'ASSET_CONFLICT', {
      currentHolder: current?.employee || null,
      allocationId: current?.id || null,
      hint: 'Raise a transfer request instead',
    });
  }
  assertTransition(asset.status, 'ALLOCATED');

  const [allocation] = await prisma.$transaction([
    prisma.allocation.create({
      data: {
        assetId,
        employeeId,
        departmentId: departmentId || employee.departmentId || null,
        expectedReturn: expectedReturn ? new Date(expectedReturn) : null,
      },
      include: allocInclude,
    }),
    prisma.asset.update({ where: { id: assetId }, data: { status: 'ALLOCATED' } }),
  ]);

  logActivity(actor.id, 'ALLOCATED_ASSET', 'Asset', assetId, { to: employee.name });
  notify(employeeId, 'ASSET_ASSIGNED', 'Asset assigned to you', `${asset.name} (${asset.assetTag}) has been allocated to you.`);
  return allocation;
};

exports.markReturned = async (id, { conditionOnReturn, notes }, actor) => {
  const allocation = await prisma.allocation.findUnique({ where: { id }, include: { asset: true, employee: true } });
  if (!allocation) throw ApiError.notFound('Allocation not found');
  if (allocation.status !== 'ACTIVE') throw ApiError.unprocessable('This allocation is already closed');
  if (!conditionOnReturn) throw ApiError.badRequest('Condition on return is required');

  assertTransition(allocation.asset.status, 'AVAILABLE');

  const [updated] = await prisma.$transaction([
    prisma.allocation.update({
      where: { id },
      data: { status: 'RETURNED', returnedAt: new Date(), conditionOnReturn, returnNotes: notes || null },
      include: allocInclude,
    }),
    prisma.asset.update({
      where: { id: allocation.assetId },
      data: { status: 'AVAILABLE', condition: conditionOnReturn },
    }),
  ]);

  logActivity(actor.id, 'RETURNED_ASSET', 'Asset', allocation.assetId, { from: allocation.employee.name, conditionOnReturn });
  notify(allocation.employeeId, 'ASSET_RETURNED', 'Return confirmed', `${allocation.asset.name} (${allocation.asset.assetTag}) has been checked back in.`);
  return updated;
};

// Employee-initiated return: the holder flags the allocation for check-in;
// an Asset Manager completes it via markReturned (condition capture stays with them).
exports.requestReturn = async (id, note, actor) => {
  const allocation = await prisma.allocation.findUnique({ where: { id }, include: { asset: true } });
  if (!allocation) throw ApiError.notFound('Allocation not found');
  if (allocation.status !== 'ACTIVE') throw ApiError.unprocessable('This allocation is already closed');
  if (allocation.employeeId !== actor.id && !['ADMIN', 'ASSET_MANAGER'].includes(actor.role)) {
    throw ApiError.forbidden('Only the current holder can request a return');
  }
  if (allocation.returnRequested) throw ApiError.conflict('A return has already been requested for this allocation', 'RETURN_PENDING');

  const updated = await prisma.allocation.update({
    where: { id },
    data: { returnRequested: true, returnRequestNote: note || null },
    include: allocInclude,
  });

  logActivity(actor.id, 'REQUESTED_RETURN', 'Allocation', id, { asset: allocation.asset.assetTag });
  const managers = await prisma.employee.findMany({ where: { role: { in: ['ASSET_MANAGER', 'ADMIN'] }, isActive: true }, select: { id: true } });
  managers.forEach((m) =>
    notify(m.id, 'ASSET_RETURNED', 'Return requested',
      `${actor.name} wants to return ${allocation.asset.name} (${allocation.asset.assetTag}). Check it in from Allocations.`)
  );
  return updated;
};

// ── Transfers ────────────────────────────────────────────

const transferInclude = {
  allocation: { include: { asset: { select: { id: true, name: true, assetTag: true } } } },
  requester: { select: { id: true, name: true } },
  targetEmployee: { select: { id: true, name: true, email: true } },
};

exports.listTransfers = async (query, user) => {
  const where = {};
  if (query.status) where.status = query.status;
  if (user.role === 'EMPLOYEE') {
    where.OR = [{ requesterId: user.id }, { targetEmployeeId: user.id }];
  }
  return prisma.transfer.findMany({ where, include: transferInclude, orderBy: { createdAt: 'desc' } });
};

exports.requestTransfer = async ({ allocationId, targetEmployeeId, reason }, actor) => {
  if (!allocationId || !targetEmployeeId) throw ApiError.badRequest('allocationId and targetEmployeeId are required');

  const allocation = await prisma.allocation.findUnique({ where: { id: allocationId }, include: { asset: true } });
  if (!allocation) throw ApiError.notFound('Allocation not found');
  if (allocation.status !== 'ACTIVE') throw ApiError.unprocessable('Only active allocations can be transferred');
  if (allocation.employeeId === targetEmployeeId) throw ApiError.badRequest('Asset is already held by this employee');

  const target = await prisma.employee.findUnique({ where: { id: targetEmployeeId } });
  if (!target || !target.isActive) throw ApiError.badRequest('Target employee not found or inactive');

  const pending = await prisma.transfer.findFirst({ where: { allocationId, status: 'REQUESTED' } });
  if (pending) throw ApiError.conflict('A transfer request for this allocation is already pending', 'TRANSFER_PENDING');

  const transfer = await prisma.transfer.create({
    data: { allocationId, requesterId: actor.id, targetEmployeeId, reason: reason || null },
    include: transferInclude,
  });

  logActivity(actor.id, 'REQUESTED_TRANSFER', 'Transfer', transfer.id, { asset: allocation.asset.assetTag, to: target.name });
  notify(targetEmployeeId, 'TRANSFER_REQUESTED', 'Transfer requested', `${allocation.asset.name} may be transferred to you (pending approval).`);
  return transfer;
};

exports.approveTransfer = async (id, actor) => {
  const transfer = await prisma.transfer.findUnique({
    where: { id },
    include: { allocation: { include: { asset: true } }, targetEmployee: true },
  });
  if (!transfer) throw ApiError.notFound('Transfer not found');
  if (transfer.status !== 'REQUESTED') throw ApiError.unprocessable(`Transfer is already ${transfer.status.toLowerCase()}`);
  if (transfer.allocation.status !== 'ACTIVE') throw ApiError.unprocessable('The underlying allocation is no longer active');

  // Close old allocation, open a new one for the target — history stays intact.
  const [updated] = await prisma.$transaction([
    prisma.transfer.update({
      where: { id },
      data: { status: 'COMPLETED', decidedById: actor.id },
      include: transferInclude,
    }),
    prisma.allocation.update({
      where: { id: transfer.allocationId },
      data: { status: 'RETURNED', returnedAt: new Date(), returnNotes: `Transferred to ${transfer.targetEmployee.name}` },
    }),
    prisma.allocation.create({
      data: {
        assetId: transfer.allocation.assetId,
        employeeId: transfer.targetEmployeeId,
        departmentId: transfer.targetEmployee.departmentId,
        expectedReturn: transfer.allocation.expectedReturn,
      },
    }),
  ]);

  logActivity(actor.id, 'APPROVED_TRANSFER', 'Transfer', id, { asset: transfer.allocation.asset.assetTag });
  notify(transfer.targetEmployeeId, 'TRANSFER_APPROVED', 'Transfer approved', `${transfer.allocation.asset.name} is now allocated to you.`);
  notify(transfer.requesterId, 'TRANSFER_APPROVED', 'Transfer approved', `Your transfer request for ${transfer.allocation.asset.name} was approved.`);
  return updated;
};

exports.rejectTransfer = async (id, reason, actor) => {
  const transfer = await prisma.transfer.findUnique({ where: { id }, include: { allocation: { include: { asset: true } } } });
  if (!transfer) throw ApiError.notFound('Transfer not found');
  if (transfer.status !== 'REQUESTED') throw ApiError.unprocessable(`Transfer is already ${transfer.status.toLowerCase()}`);

  const updated = await prisma.transfer.update({
    where: { id },
    data: { status: 'REJECTED', decidedById: actor.id, decisionNote: reason || null },
    include: transferInclude,
  });

  logActivity(actor.id, 'REJECTED_TRANSFER', 'Transfer', id);
  notify(transfer.requesterId, 'TRANSFER_REJECTED', 'Transfer rejected', `Your transfer request for ${transfer.allocation.asset.name} was rejected${reason ? `: ${reason}` : '.'}`);
  return updated;
};
