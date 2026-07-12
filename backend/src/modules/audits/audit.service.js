const prisma = require('../../config/db');
const ApiError = require('../../utils/apiError');
const { assertTransition, canTransition } = require('../../utils/assetStateMachine');
const logActivity = require('../../utils/activityLogger');
const notify = require('../../utils/notify');

exports.list = () =>
  prisma.auditCycle.findMany({
    include: {
      department: { select: { id: true, name: true } },
      assignments: { include: { auditor: { select: { id: true, name: true } } } },
      _count: { select: { items: true } },
    },
    orderBy: { createdAt: 'desc' },
  });

exports.create = async ({ name, scope, departmentId, location, startDate, endDate, auditorIds = [] }, actor) => {
  if (!name?.trim()) throw ApiError.badRequest('Audit name is required');
  if (!startDate || !endDate) throw ApiError.badRequest('Start and end dates are required');
  if (new Date(endDate) <= new Date(startDate)) throw ApiError.badRequest('End date must be after start date');
  if (!auditorIds.length) throw ApiError.badRequest('Assign at least one auditor');

  // Scope: which assets are covered — a department, a location, or everything.
  const assetWhere = { status: { notIn: ['DISPOSED', 'RETIRED'] } };
  if (departmentId) assetWhere.departmentId = departmentId;
  if (location) assetWhere.location = { contains: location, mode: 'insensitive' };
  const assets = await prisma.asset.findMany({ where: assetWhere, select: { id: true } });
  if (!assets.length) throw ApiError.badRequest('No assets match this audit scope');

  const cycle = await prisma.auditCycle.create({
    data: {
      name: name.trim(),
      scope: scope || (departmentId ? 'Department' : location ? `Location: ${location}` : 'Organization-wide'),
      departmentId: departmentId || null,
      startDate: new Date(startDate),
      endDate: new Date(endDate),
      createdById: actor.id,
      assignments: { create: auditorIds.map((auditorId) => ({ auditorId })) },
      items: { create: assets.map((a) => ({ assetId: a.id })) },
    },
    include: {
      assignments: { include: { auditor: { select: { id: true, name: true } } } },
      items: true,
    },
  });

  logActivity(actor.id, 'CREATED_AUDIT', 'AuditCycle', cycle.id, { name: cycle.name, assetCount: assets.length });
  auditorIds.forEach((aid) =>
    notify(aid, 'AUDIT_DISCREPANCY', 'Audit assigned', `You have been assigned as auditor on "${cycle.name}".`)
  );
  return cycle;
};

exports.get = async (id) => {
  const cycle = await prisma.auditCycle.findUnique({
    where: { id },
    include: {
      department: { select: { id: true, name: true } },
      assignments: { include: { auditor: { select: { id: true, name: true } } } },
      items: {
        include: { asset: { select: { id: true, name: true, assetTag: true, status: true, location: true } } },
        orderBy: { id: 'asc' },
      },
    },
  });
  if (!cycle) throw ApiError.notFound('Audit cycle not found');
  return cycle;
};

exports.markItem = async (cycleId, assetId, { mark, notes }, user) => {
  if (!['VERIFIED', 'MISSING', 'DAMAGED'].includes(mark)) {
    throw ApiError.badRequest('Mark must be VERIFIED, MISSING or DAMAGED');
  }

  const cycle = await prisma.auditCycle.findUnique({ where: { id: cycleId }, include: { assignments: true } });
  if (!cycle) throw ApiError.notFound('Audit cycle not found');
  if (cycle.status === 'CLOSED') throw ApiError.unprocessable('This audit cycle is closed');

  const isAuditor = cycle.assignments.some((a) => a.auditorId === user.id);
  if (!isAuditor && !['ADMIN', 'ASSET_MANAGER'].includes(user.role)) {
    throw ApiError.forbidden('Only assigned auditors can mark items in this cycle');
  }

  const item = await prisma.auditItem.findUnique({ where: { auditCycleId_assetId: { auditCycleId: cycleId, assetId } } });
  if (!item) throw ApiError.notFound('Asset is not part of this audit cycle');

  const updated = await prisma.$transaction(async (tx) => {
    const u = await tx.auditItem.update({
      where: { id: item.id },
      data: { mark, notes: notes || null, markedById: user.id, markedAt: new Date() },
      include: { asset: { select: { id: true, name: true, assetTag: true } } },
    });
    if (cycle.status === 'OPEN') {
      await tx.auditCycle.update({ where: { id: cycleId }, data: { status: 'IN_PROGRESS' } });
    }
    return u;
  });

  logActivity(user.id, 'MARKED_AUDIT_ITEM', 'AuditItem', updated.id, { asset: updated.asset.assetTag, mark });
  return updated;
};

exports.close = async (id, actor) => {
  const cycle = await prisma.auditCycle.findUnique({
    where: { id },
    include: { items: { include: { asset: true } } },
  });
  if (!cycle) throw ApiError.notFound('Audit cycle not found');
  if (cycle.status === 'CLOSED') throw ApiError.unprocessable('Audit cycle is already closed');

  const missing = cycle.items.filter((i) => i.mark === 'MISSING');
  const damaged = cycle.items.filter((i) => i.mark === 'DAMAGED');
  const unmarked = cycle.items.filter((i) => !i.mark);

  await prisma.$transaction(async (tx) => {
    // Missing assets become LOST (per the lifecycle: Any → Lost).
    for (const item of missing) {
      if (canTransition(item.asset.status, 'LOST')) {
        assertTransition(item.asset.status, 'LOST');
        await tx.asset.update({ where: { id: item.assetId }, data: { status: 'LOST' } });
        await tx.allocation.updateMany({
          where: { assetId: item.assetId, status: 'ACTIVE' },
          data: { status: 'RETURNED', returnedAt: new Date(), returnNotes: 'Marked LOST during audit' },
        });
      }
    }
    // Damaged assets get their condition downgraded.
    for (const item of damaged) {
      await tx.asset.update({ where: { id: item.assetId }, data: { condition: 'POOR' } });
    }
    await tx.auditCycle.update({ where: { id }, data: { status: 'CLOSED', closedAt: new Date() } });
  });

  logActivity(actor.id, 'CLOSED_AUDIT', 'AuditCycle', id, {
    missing: missing.length, damaged: damaged.length, unmarked: unmarked.length,
  });

  // Notify asset managers of discrepancies.
  if (missing.length || damaged.length) {
    const managers = await prisma.employee.findMany({ where: { role: { in: ['ASSET_MANAGER', 'ADMIN'] }, isActive: true } });
    managers.forEach((m) =>
      notify(m.id, 'AUDIT_DISCREPANCY', 'Audit discrepancies found',
        `"${cycle.name}" closed with ${missing.length} missing and ${damaged.length} damaged assets.`)
    );
  }

  return {
    discrepancyReport: {
      missing: missing.map((i) => ({ assetTag: i.asset.assetTag, name: i.asset.name, notes: i.notes })),
      damaged: damaged.map((i) => ({ assetTag: i.asset.assetTag, name: i.asset.name, notes: i.notes })),
      unmarked: unmarked.map((i) => ({ assetTag: i.asset.assetTag, name: i.asset.name })),
      verified: cycle.items.filter((i) => i.mark === 'VERIFIED').length,
    },
  };
};
