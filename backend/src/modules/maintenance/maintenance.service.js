const prisma = require('../../config/db');
const ApiError = require('../../utils/apiError');
const { assertTransition } = require('../../utils/assetStateMachine');
const logActivity = require('../../utils/activityLogger');
const notify = require('../../utils/notify');

const mIncl = {
  asset: { select: { id: true, name: true, assetTag: true, status: true } },
  raisedBy: { select: { id: true, name: true } },
};

exports.list = async (query, user) => {
  const where = {};
  if (query.status) where.status = query.status;
  if (query.assetId) where.assetId = query.assetId;
  if (query.priority) where.priority = query.priority;
  if (user.role === 'EMPLOYEE') where.raisedById = user.id;

  return prisma.maintenanceRequest.findMany({ where, include: mIncl, orderBy: { createdAt: 'desc' } });
};

exports.create = async ({ assetId, issue, priority, photoUrl }, actor) => {
  if (!assetId) throw ApiError.badRequest('assetId is required');
  if (!issue?.trim()) throw ApiError.badRequest('Issue description is required');
  if (priority && !['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].includes(priority)) {
    throw ApiError.badRequest('Invalid priority');
  }

  const asset = await prisma.asset.findUnique({ where: { id: assetId } });
  if (!asset) throw ApiError.notFound('Asset not found');
  if (['LOST', 'RETIRED', 'DISPOSED'].includes(asset.status)) {
    throw ApiError.unprocessable(`Cannot raise maintenance for a ${asset.status.toLowerCase()} asset`);
  }

  const open = await prisma.maintenanceRequest.findFirst({
    where: { assetId, status: { in: ['PENDING', 'APPROVED', 'IN_PROGRESS'] } },
  });
  if (open) throw ApiError.conflict('An open maintenance request already exists for this asset', 'MAINTENANCE_OPEN');

  const request = await prisma.maintenanceRequest.create({
    data: { assetId, raisedById: actor.id, issue: issue.trim(), priority: priority || 'MEDIUM', photoUrl: photoUrl || null },
    include: mIncl,
  });

  logActivity(actor.id, 'RAISED_MAINTENANCE', 'MaintenanceRequest', request.id, { asset: asset.assetTag });
  return request;
};

async function load(id) {
  const request = await prisma.maintenanceRequest.findUnique({ where: { id }, include: { asset: true, raisedBy: true } });
  if (!request) throw ApiError.notFound('Maintenance request not found');
  return request;
}

exports.approve = async (id, { technicianName }, actor) => {
  const request = await load(id);
  if (request.status !== 'PENDING') throw ApiError.unprocessable(`Request is already ${request.status.toLowerCase()}`);

  assertTransition(request.asset.status, 'UNDER_MAINTENANCE');

  const [updated] = await prisma.$transaction([
    prisma.maintenanceRequest.update({
      where: { id },
      data: { status: technicianName ? 'IN_PROGRESS' : 'APPROVED', technicianName: technicianName || null, decidedById: actor.id },
      include: mIncl,
    }),
    prisma.asset.update({ where: { id: request.assetId }, data: { status: 'UNDER_MAINTENANCE' } }),
  ]);

  logActivity(actor.id, 'APPROVED_MAINTENANCE', 'MaintenanceRequest', id, { asset: request.asset.assetTag });
  notify(request.raisedById, 'MAINTENANCE_APPROVED', 'Maintenance approved', `Your request for ${request.asset.name} was approved${technicianName ? ` — technician: ${technicianName}` : '.'}`);
  return updated;
};

exports.reject = async (id, reason, actor) => {
  const request = await load(id);
  if (request.status !== 'PENDING') throw ApiError.unprocessable(`Request is already ${request.status.toLowerCase()}`);

  const updated = await prisma.maintenanceRequest.update({
    where: { id },
    data: { status: 'REJECTED', rejectionReason: reason || null, decidedById: actor.id },
    include: mIncl,
  });

  logActivity(actor.id, 'REJECTED_MAINTENANCE', 'MaintenanceRequest', id);
  notify(request.raisedById, 'MAINTENANCE_REJECTED', 'Maintenance rejected', `Your request for ${request.asset.name} was rejected${reason ? `: ${reason}` : '.'}`);
  return updated;
};

exports.start = async (id, actor) => {
  const request = await load(id);
  if (request.status !== 'APPROVED') throw ApiError.unprocessable('Only approved requests can be started');

  const updated = await prisma.maintenanceRequest.update({
    where: { id },
    data: { status: 'IN_PROGRESS' },
    include: mIncl,
  });
  logActivity(actor.id, 'STARTED_MAINTENANCE', 'MaintenanceRequest', id);
  return updated;
};

exports.resolve = async (id, { resolutionNotes }, actor) => {
  const request = await load(id);
  if (!['APPROVED', 'IN_PROGRESS'].includes(request.status)) {
    throw ApiError.unprocessable('Only approved or in-progress requests can be resolved');
  }

  // Where does the asset go after repair? Back to the holder if an active
  // allocation exists, otherwise back to the available pool.
  const activeAllocation = await prisma.allocation.findFirst({ where: { assetId: request.assetId, status: 'ACTIVE' } });
  const nextStatus = activeAllocation ? 'ALLOCATED' : 'AVAILABLE';
  assertTransition(request.asset.status, nextStatus);

  const [updated] = await prisma.$transaction([
    prisma.maintenanceRequest.update({
      where: { id },
      data: { status: 'RESOLVED', resolutionNotes: resolutionNotes || null, resolvedAt: new Date() },
      include: mIncl,
    }),
    prisma.asset.update({ where: { id: request.assetId }, data: { status: nextStatus } }),
  ]);

  logActivity(actor.id, 'RESOLVED_MAINTENANCE', 'MaintenanceRequest', id, { asset: request.asset.assetTag });
  notify(request.raisedById, 'MAINTENANCE_RESOLVED', 'Maintenance resolved', `${request.asset.name} has been repaired and is ${nextStatus === 'ALLOCATED' ? 'back with its holder' : 'available'}.`);
  return updated;
};
