const prisma = require('../../config/db');
const ApiError = require('../../utils/apiError');

// Utilization: how much of its life has each asset spent allocated,
// plus most-used vs idle ranking by allocation count.
exports.utilization = async () => {
  const assets = await prisma.asset.findMany({
    where: { status: { notIn: ['DISPOSED'] } },
    include: {
      category: { select: { name: true } },
      _count: { select: { allocations: true, bookings: true } },
    },
  });

  const byStatus = {};
  for (const a of assets) byStatus[a.status] = (byStatus[a.status] || 0) + 1;

  const ranked = assets
    .map((a) => ({
      id: a.id, assetTag: a.assetTag, name: a.name, category: a.category.name,
      status: a.status, allocationCount: a._count.allocations, bookingCount: a._count.bookings,
      usageScore: a._count.allocations + a._count.bookings,
    }))
    .sort((x, y) => y.usageScore - x.usageScore);

  return {
    byStatus,
    mostUsed: ranked.slice(0, 10),
    idle: ranked.filter((r) => r.usageScore === 0 && r.status === 'AVAILABLE').slice(0, 10),
  };
};

exports.maintenanceFrequency = async () => {
  const requests = await prisma.maintenanceRequest.findMany({
    include: { asset: { include: { category: { select: { name: true } } } } },
  });

  const byCategory = {};
  const byAsset = {};
  for (const r of requests) {
    const cat = r.asset.category.name;
    byCategory[cat] = (byCategory[cat] || 0) + 1;
    const key = `${r.asset.assetTag} — ${r.asset.name}`;
    byAsset[key] = (byAsset[key] || 0) + 1;
  }

  const frequentlyMaintained = Object.entries(byAsset)
    .map(([asset, count]) => ({ asset, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  // Assets in POOR condition or 4+ years old are flagged as nearing retirement.
  const cutoff = new Date();
  cutoff.setFullYear(cutoff.getFullYear() - 4);
  const nearingRetirement = await prisma.asset.findMany({
    where: {
      status: { notIn: ['RETIRED', 'DISPOSED', 'LOST'] },
      OR: [{ condition: 'POOR' }, { acquisitionDate: { lt: cutoff } }],
    },
    select: { assetTag: true, name: true, condition: true, acquisitionDate: true, status: true },
    take: 20,
  });

  return {
    byCategory: Object.entries(byCategory).map(([category, count]) => ({ category, count })),
    frequentlyMaintained,
    nearingRetirement,
  };
};

exports.departmentSummary = async () => {
  const departments = await prisma.department.findMany({
    include: {
      _count: { select: { assets: true, employees: true } },
      assets: { select: { status: true, acquisitionCost: true } },
    },
  });

  return departments.map((d) => ({
    id: d.id,
    name: d.name,
    code: d.code,
    employees: d._count.employees,
    totalAssets: d._count.assets,
    allocated: d.assets.filter((a) => a.status === 'ALLOCATED').length,
    available: d.assets.filter((a) => a.status === 'AVAILABLE').length,
    underMaintenance: d.assets.filter((a) => a.status === 'UNDER_MAINTENANCE').length,
    totalValue: d.assets.reduce((s, a) => s + Number(a.acquisitionCost || 0), 0),
  }));
};

// Bookings bucketed by weekday × hour — the UI renders this as a heatmap.
exports.bookingHeatmap = async () => {
  const bookings = await prisma.booking.findMany({
    where: { status: { not: 'CANCELLED' } },
    select: { startTime: true, endTime: true },
  });

  const grid = {}; // "day-hour" -> count
  for (const b of bookings) {
    const day = b.startTime.getDay();
    const startHour = b.startTime.getHours();
    const endHour = Math.max(startHour, b.endTime.getHours() - (b.endTime.getMinutes() === 0 ? 1 : 0));
    for (let h = startHour; h <= endHour && h < 24; h++) {
      const key = `${day}-${h}`;
      grid[key] = (grid[key] || 0) + 1;
    }
  }
  return { grid, maxCount: Math.max(0, ...Object.values(grid)) };
};

function toCsv(rows) {
  if (!rows.length) return '';
  const headers = Object.keys(rows[0]);
  const escape = (v) => {
    const s = v === null || v === undefined ? '' : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [headers.join(','), ...rows.map((r) => headers.map((h) => escape(r[h])).join(','))].join('\n');
}

exports.exportCsv = async (type) => {
  if (type === 'assets') {
    const assets = await prisma.asset.findMany({
      include: { category: true, department: true },
      orderBy: { assetTag: 'asc' },
    });
    return {
      filename: 'assets.csv',
      csv: toCsv(assets.map((a) => ({
        assetTag: a.assetTag, name: a.name, category: a.category.name,
        department: a.department?.name || '', status: a.status, condition: a.condition,
        location: a.location || '', acquisitionCost: a.acquisitionCost ?? '',
        acquisitionDate: a.acquisitionDate?.toISOString().slice(0, 10) || '',
      }))),
    };
  }
  if (type === 'department-summary') {
    const rows = await exports.departmentSummary();
    return { filename: 'department-summary.csv', csv: toCsv(rows.map(({ id, ...r }) => r)) };
  }
  if (type === 'allocations') {
    const allocations = await prisma.allocation.findMany({
      include: { asset: true, employee: true },
      orderBy: { allocatedAt: 'desc' },
    });
    return {
      filename: 'allocations.csv',
      csv: toCsv(allocations.map((a) => ({
        assetTag: a.asset.assetTag, asset: a.asset.name, employee: a.employee.name,
        status: a.status, allocatedAt: a.allocatedAt.toISOString(),
        expectedReturn: a.expectedReturn?.toISOString() || '', returnedAt: a.returnedAt?.toISOString() || '',
      }))),
    };
  }
  throw ApiError.badRequest('Unknown export type. Use: assets | department-summary | allocations');
};
