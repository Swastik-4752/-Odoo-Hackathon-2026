const prisma = require('../../config/db');

exports.kpis = async (user) => {
  const now = new Date();
  const startOfDay = new Date(now); startOfDay.setHours(0, 0, 0, 0);
  const endOfDay = new Date(now); endOfDay.setHours(23, 59, 59, 999);

  // Employees see a personal slice; managers/admins see the whole org;
  // department heads see their department.
  const deptFilter = user.role === 'DEPARTMENT_HEAD' ? { departmentId: user.departmentId } : {};
  const mineFilter = user.role === 'EMPLOYEE' ? { employeeId: user.id } : {};

  const [
    assetsAvailable,
    assetsAllocated,
    underMaintenance,
    maintenancePending,
    maintenanceToday,
    activeBookingsToday,
    pendingTransfers,
    activeAllocations,
    overdueList,
    upcomingReturns,
  ] = await Promise.all([
    prisma.asset.count({ where: { status: 'AVAILABLE', ...deptFilter } }),
    prisma.asset.count({ where: { status: 'ALLOCATED', ...deptFilter } }),
    prisma.asset.count({ where: { status: 'UNDER_MAINTENANCE', ...deptFilter } }),
    prisma.maintenanceRequest.count({ where: { status: 'PENDING' } }),
    // "Maintenance Today" = requests raised or resolved today, plus anything actively in progress
    prisma.maintenanceRequest.count({
      where: {
        OR: [
          { createdAt: { gte: startOfDay, lte: endOfDay } },
          { resolvedAt: { gte: startOfDay, lte: endOfDay } },
          { status: 'IN_PROGRESS' },
        ],
      },
    }),
    prisma.booking.count({
      where: {
        status: { not: 'CANCELLED' },
        startTime: { lte: endOfDay },
        endTime: { gte: startOfDay },
        ...mineFilter,
      },
    }),
    prisma.transfer.count({ where: { status: 'REQUESTED' } }),
    prisma.allocation.count({ where: { status: 'ACTIVE', ...mineFilter, ...deptFilter } }),
    prisma.allocation.findMany({
      where: { status: 'ACTIVE', expectedReturn: { lt: now }, ...mineFilter, ...deptFilter },
      include: {
        asset: { select: { name: true, assetTag: true } },
        employee: { select: { name: true } },
      },
      orderBy: { expectedReturn: 'asc' },
      take: 10,
    }),
    prisma.allocation.findMany({
      where: {
        status: 'ACTIVE',
        expectedReturn: { gte: now, lte: new Date(now.getTime() + 7 * 24 * 3600 * 1000) },
        ...mineFilter, ...deptFilter,
      },
      include: {
        asset: { select: { name: true, assetTag: true } },
        employee: { select: { name: true } },
      },
      orderBy: { expectedReturn: 'asc' },
      take: 10,
    }),
  ]);

  return {
    assetsAvailable,
    assetsAllocated,
    underMaintenance,
    maintenancePending,
    maintenanceToday,
    activeBookingsToday,
    pendingTransfers,
    activeAllocations,
    overdueReturns: overdueList.length,
    overdueList,
    upcomingReturns,
    upcomingReturnsCount: upcomingReturns.length,
  };
};
