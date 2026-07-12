const QRCode = require('qrcode');
const prisma = require('../../config/db');
const ApiError = require('../../utils/apiError');
const generateAssetTag = require('../../utils/generateAssetTag');
const { assertTransition } = require('../../utils/assetStateMachine');
const logActivity = require('../../utils/activityLogger');

const listInclude = {
  category: { select: { id: true, name: true } },
  department: { select: { id: true, name: true } },
  allocations: {
    where: { status: 'ACTIVE' },
    take: 1,
    include: { employee: { select: { id: true, name: true, email: true } } },
  },
};

exports.list = async (query, user) => {
  const page = Math.max(1, parseInt(query.page) || 1);
  const limit = Math.min(100, parseInt(query.limit) || 20);

  const where = {};
  if (query.status) where.status = query.status;
  if (query.categoryId) where.categoryId = query.categoryId;
  if (query.departmentId) where.departmentId = query.departmentId;
  if (query.bookable === 'true') where.isBookable = true;
  if (query.search) {
    where.OR = [
      { name: { contains: query.search, mode: 'insensitive' } },
      { assetTag: { contains: query.search, mode: 'insensitive' } },
      { serialNumber: { contains: query.search, mode: 'insensitive' } },
      { qrCode: { contains: query.search, mode: 'insensitive' } },
      { location: { contains: query.search, mode: 'insensitive' } },
    ];
  }
  // Department heads see their department's assets by default
  if (user.role === 'DEPARTMENT_HEAD' && !query.all) where.departmentId = user.departmentId;

  const [data, total] = await Promise.all([
    prisma.asset.findMany({
      where,
      include: listInclude,
      orderBy: { assetTag: 'asc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.asset.count({ where }),
  ]);

  return { data, total, page, pages: Math.ceil(total / limit) };
};

exports.create = async (body, actor) => {
  const { name, categoryId, serialNumber, departmentId, condition, location, acquisitionDate, acquisitionCost, isBookable, photoUrl, customValues, notes } = body;
  if (!name?.trim()) throw ApiError.badRequest('Asset name is required');
  if (!categoryId) throw ApiError.badRequest('Category is required');

  const category = await prisma.assetCategory.findUnique({ where: { id: categoryId } });
  if (!category || !category.isActive) throw ApiError.badRequest('Category does not exist or is inactive');
  if (acquisitionCost !== undefined && acquisitionCost !== null && acquisitionCost !== '' && Number(acquisitionCost) < 0) {
    throw ApiError.badRequest('Acquisition cost cannot be negative');
  }

  // Tag generation + create in one transaction so tags never collide.
  const asset = await prisma.$transaction(async (tx) => {
    const assetTag = await generateAssetTag(tx);
    return tx.asset.create({
      data: {
        name: name.trim(),
        assetTag,
        qrCode: `QR-${assetTag}`, // scannable identifier derived from the tag
        serialNumber: serialNumber?.trim() || null,
        categoryId,
        departmentId: departmentId || null,
        condition: condition || 'GOOD',
        location: location || null,
        acquisitionDate: acquisitionDate ? new Date(acquisitionDate) : null,
        acquisitionCost: acquisitionCost !== undefined && acquisitionCost !== '' ? acquisitionCost : null,
        isBookable: !!isBookable,
        photoUrl: photoUrl || null,
        customValues: customValues || null,
        notes: notes || null,
      },
      include: listInclude,
    });
  });

  logActivity(actor.id, 'REGISTERED_ASSET', 'Asset', asset.id, { assetTag: asset.assetTag, name: asset.name });
  return asset;
};

exports.get = async (id) => {
  const asset = await prisma.asset.findUnique({
    where: { id },
    include: {
      category: true,
      department: { select: { id: true, name: true } },
      allocations: {
        include: { employee: { select: { id: true, name: true, email: true } } },
        orderBy: { allocatedAt: 'desc' },
      },
      maintenanceReqs: {
        include: { raisedBy: { select: { id: true, name: true } } },
        orderBy: { createdAt: 'desc' },
      },
    },
  });
  if (!asset) throw ApiError.notFound('Asset not found');
  return asset;
};

exports.update = async (id, body, actor) => {
  const existing = await prisma.asset.findUnique({ where: { id } });
  if (!existing) throw ApiError.notFound('Asset not found');

  // Manual status changes (Reserved / Lost / Retired / Disposed) go through the state machine.
  if (body.status && body.status !== existing.status) {
    assertTransition(existing.status, body.status);
    if (['RETIRED', 'DISPOSED', 'LOST'].includes(body.status)) {
      // Close any active allocation when an asset leaves circulation.
      await prisma.allocation.updateMany({
        where: { assetId: id, status: 'ACTIVE' },
        data: { status: 'RETURNED', returnedAt: new Date(), returnNotes: `Asset marked ${body.status}` },
      });
    }
  }

  const asset = await prisma.asset.update({
    where: { id },
    data: {
      ...(body.name !== undefined && { name: body.name.trim() }),
      ...(body.condition !== undefined && { condition: body.condition }),
      ...(body.location !== undefined && { location: body.location }),
      ...(body.status !== undefined && { status: body.status }),
      ...(body.isBookable !== undefined && { isBookable: body.isBookable }),
      ...(body.departmentId !== undefined && { departmentId: body.departmentId || null }),
      ...(body.photoUrl !== undefined && { photoUrl: body.photoUrl }),
      ...(body.customValues !== undefined && { customValues: body.customValues }),
      ...(body.notes !== undefined && { notes: body.notes }),
    },
    include: listInclude,
  });

  logActivity(actor.id, 'UPDATED_ASSET', 'Asset', id, body.status ? { statusChange: `${existing.status} → ${body.status}` } : undefined);
  return asset;
};

exports.history = async (id) => {
  const [allocations, maintenance] = await Promise.all([
    prisma.allocation.findMany({
      where: { assetId: id },
      include: { employee: { select: { id: true, name: true } } },
      orderBy: { allocatedAt: 'desc' },
    }),
    prisma.maintenanceRequest.findMany({
      where: { assetId: id },
      include: { raisedBy: { select: { id: true, name: true } } },
      orderBy: { createdAt: 'desc' },
    }),
  ]);
  return { allocations, maintenance };
};

// Real QR code image (PNG) encoding the asset's scannable code.
// A physical sticker printed with this image is what the Scan page reads back.
exports.qrcodePng = async (id) => {
  const asset = await prisma.asset.findUnique({ where: { id }, select: { qrCode: true, assetTag: true } });
  if (!asset) throw ApiError.notFound('Asset not found');
  const payload = asset.qrCode || asset.assetTag;
  return QRCode.toBuffer(payload, { type: 'png', width: 320, margin: 2, errorCorrectionLevel: 'M' });
};

// Resolves a scanned code (QR payload, asset tag, or serial number) back to an asset.
exports.lookupByCode = async (code) => {
  const asset = await prisma.asset.findFirst({
    where: { OR: [{ qrCode: code }, { assetTag: code }, { serialNumber: code }] },
    include: listInclude,
  });
  if (!asset) throw ApiError.notFound(`No asset matches code "${code}"`);
  return asset;
};
