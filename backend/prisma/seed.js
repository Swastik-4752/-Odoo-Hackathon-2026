// Seed author: Anjali Maske
// Demo org: 5 depts, 10 employees, 28 assets, 7 bookings, audit cycle
/* eslint-disable no-console */
// AssetFlow demo seed — realistic org with data in every module.
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

const daysFromNow = (d) => new Date(Date.now() + d * 24 * 3600 * 1000);
const at = (daysOffset, hour, minute = 0) => {
  const dt = daysFromNow(daysOffset);
  dt.setHours(hour, minute, 0, 0);
  return dt;
};

async function main() {
  console.log('Seeding AssetFlow…');

  // Wipe in FK-safe order (idempotent reseeding)
  await prisma.$transaction([
    prisma.activityLog.deleteMany(),
    prisma.notification.deleteMany(),
    prisma.auditItem.deleteMany(),
    prisma.auditAssignment.deleteMany(),
    prisma.auditCycle.deleteMany(),
    prisma.maintenanceRequest.deleteMany(),
    prisma.booking.deleteMany(),
    prisma.transfer.deleteMany(),
    prisma.allocation.deleteMany(),
    prisma.asset.deleteMany(),
    prisma.assetCategory.deleteMany(),
    prisma.employee.deleteMany(),
    prisma.department.deleteMany(),
  ]);

  const hash = await bcrypt.hash('Demo@123', 10);
  const adminHash = await bcrypt.hash('Admin@123', 10);

  // ── Departments ──
  const [it, hr, ops, fin] = await Promise.all([
    prisma.department.create({ data: { name: 'Information Technology', code: 'IT' } }),
    prisma.department.create({ data: { name: 'Human Resources', code: 'HR' } }),
    prisma.department.create({ data: { name: 'Operations', code: 'OPS' } }),
    prisma.department.create({ data: { name: 'Finance', code: 'FIN' } }),
  ]);
  const facilities = await prisma.department.create({
    data: { name: 'Facilities', code: 'FAC', parentId: ops.id },
  });

  // ── People ──
  const admin = await prisma.employee.create({
    data: { name: 'Swastik Sharma', email: 'admin@assetflow.com', passwordHash: adminHash, role: 'ADMIN' },
  });
  const manager = await prisma.employee.create({
    data: { name: 'Krushna Patil', email: 'manager@assetflow.com', passwordHash: hash, role: 'ASSET_MANAGER', departmentId: it.id },
  });
  const headIt = await prisma.employee.create({
    data: { name: 'Anjali Deshmukh', email: 'head.it@assetflow.com', passwordHash: hash, role: 'DEPARTMENT_HEAD', departmentId: it.id },
  });
  const headOps = await prisma.employee.create({
    data: { name: 'Rahul Verma', email: 'head.ops@assetflow.com', passwordHash: hash, role: 'DEPARTMENT_HEAD', departmentId: ops.id },
  });

  const employeeData = [
    ['Priya Nair', 'priya@assetflow.com', it.id],
    ['Arjun Mehta', 'arjun@assetflow.com', it.id],
    ['Sneha Kulkarni', 'sneha@assetflow.com', hr.id],
    ['Vikram Singh', 'vikram@assetflow.com', ops.id],
    ['Divya Iyer', 'divya@assetflow.com', fin.id],
    ['Rohan Joshi', 'rohan@assetflow.com', facilities.id],
  ];
  const employees = [];
  for (const [name, email, departmentId] of employeeData) {
    employees.push(await prisma.employee.create({ data: { name, email, passwordHash: hash, departmentId } }));
  }
  const [priya, arjun, sneha, vikram, divya, rohan] = employees;

  await prisma.department.update({ where: { id: it.id }, data: { headId: headIt.id } });
  await prisma.department.update({ where: { id: ops.id }, data: { headId: headOps.id } });

  // ── Categories ──
  const [electronics, furniture, vehicles, rooms, av, tools] = await Promise.all([
    prisma.assetCategory.create({ data: { name: 'Electronics', description: 'Laptops, monitors, phones', customFields: { warrantyMonths: 'number', modelYear: 'number' } } }),
    prisma.assetCategory.create({ data: { name: 'Furniture', description: 'Desks, chairs, cabinets' } }),
    prisma.assetCategory.create({ data: { name: 'Vehicles', description: 'Company cars and vans', customFields: { registrationNo: 'text', fuelType: 'text' } } }),
    prisma.assetCategory.create({ data: { name: 'Meeting Rooms', description: 'Bookable shared rooms' } }),
    prisma.assetCategory.create({ data: { name: 'AV Equipment', description: 'Projectors, cameras, mics' } }),
    prisma.assetCategory.create({ data: { name: 'Tools', description: 'Facility and maintenance tools' } }),
  ]);

  // ── Assets ──
  let tagCounter = 0;
  const nextTag = () => `AF-${String(++tagCounter).padStart(4, '0')}`;
  const mkAsset = (data) => {
    const assetTag = nextTag();
    return prisma.asset.create({ data: { assetTag, qrCode: `QR-${assetTag}`, ...data } });
  };

  // Laptops (some allocated below)
  const laptops = [];
  for (let i = 0; i < 8; i++) {
    laptops.push(await mkAsset({
      name: `Dell Latitude 5440 #${i + 1}`,
      serialNumber: `DL5440-${1000 + i}`,
      categoryId: electronics.id,
      departmentId: it.id,
      condition: i < 5 ? 'EXCELLENT' : 'GOOD',
      location: 'HQ — Floor 2',
      acquisitionDate: new Date('2025-03-15'),
      acquisitionCost: 78000,
      customValues: { warrantyMonths: 36, modelYear: 2025 },
    }));
  }
  const monitors = [];
  for (let i = 0; i < 5; i++) {
    monitors.push(await mkAsset({
      name: `LG UltraFine 27" #${i + 1}`,
      serialNumber: `LG27-${2000 + i}`,
      categoryId: electronics.id,
      departmentId: it.id,
      condition: 'GOOD',
      location: 'HQ — Floor 2',
      acquisitionDate: new Date('2024-11-01'),
      acquisitionCost: 32000,
    }));
  }
  const oldPrinter = await mkAsset({
    name: 'HP LaserJet Pro (Legacy)',
    serialNumber: 'HPLJ-0091',
    categoryId: electronics.id,
    departmentId: hr.id,
    condition: 'POOR',
    location: 'HQ — Floor 1',
    acquisitionDate: new Date('2021-05-10'),
    acquisitionCost: 24000,
  });

  const chairs = [];
  for (let i = 0; i < 4; i++) {
    chairs.push(await mkAsset({
      name: `Ergo Chair Pro #${i + 1}`,
      categoryId: furniture.id,
      departmentId: ops.id,
      condition: 'GOOD',
      location: 'HQ — Floor 3',
      acquisitionDate: new Date('2024-06-20'),
      acquisitionCost: 15500,
    }));
  }
  const standingDesk = await mkAsset({
    name: 'Standing Desk (Motorized)',
    categoryId: furniture.id,
    departmentId: it.id,
    condition: 'EXCELLENT',
    location: 'HQ — Floor 2',
    acquisitionDate: new Date('2025-01-08'),
    acquisitionCost: 42000,
  });

  const van = await mkAsset({
    name: 'Maruti EECO Cargo Van',
    serialNumber: 'MH12-AB-4521',
    categoryId: vehicles.id,
    departmentId: facilities.id,
    condition: 'FAIR',
    location: 'HQ — Parking B',
    acquisitionDate: new Date('2022-02-14'),
    acquisitionCost: 545000,
    customValues: { registrationNo: 'MH12-AB-4521', fuelType: 'CNG' },
  });

  // Bookable shared resources
  const roomA = await mkAsset({ name: 'Conference Room A1', categoryId: rooms.id, location: 'HQ — Floor 1', isBookable: true, condition: 'EXCELLENT' });
  const roomB = await mkAsset({ name: 'Meeting Room B2', categoryId: rooms.id, location: 'HQ — Floor 2', isBookable: true, condition: 'GOOD' });
  const roomC = await mkAsset({ name: 'Huddle Room C3', categoryId: rooms.id, location: 'HQ — Floor 3', isBookable: true, condition: 'GOOD' });
  const projector = await mkAsset({ name: 'Epson EB-X51 Projector', serialNumber: 'EP-X51-771', categoryId: av.id, location: 'HQ — Floor 1 Storage', isBookable: true, condition: 'GOOD', acquisitionDate: new Date('2024-09-05'), acquisitionCost: 38000 });
  const camera = await mkAsset({ name: 'Sony A7 III Kit', serialNumber: 'SONY-A7-119', categoryId: av.id, location: 'HQ — Media Room', isBookable: true, condition: 'EXCELLENT', acquisitionDate: new Date('2025-02-11'), acquisitionCost: 165000 });

  const drill = await mkAsset({ name: 'Bosch Impact Drill Set', categoryId: tools.id, departmentId: facilities.id, location: 'HQ — Facilities Store', condition: 'GOOD', acquisitionDate: new Date('2023-08-30'), acquisitionCost: 9500 });
  const retiredPc = await mkAsset({ name: 'Lenovo ThinkCentre (2019)', serialNumber: 'LTC-2019-3', categoryId: electronics.id, departmentId: fin.id, condition: 'POOR', location: 'Storage', status: 'RETIRED', acquisitionDate: new Date('2019-04-01'), acquisitionCost: 45000 });
  const lostTablet = await mkAsset({ name: 'iPad Air (4th gen)', serialNumber: 'IPAD-4G-88', categoryId: electronics.id, departmentId: hr.id, condition: 'GOOD', status: 'LOST', acquisitionDate: new Date('2023-01-15'), acquisitionCost: 54000 });

  // ── Allocations ──
  const allocate = async (asset, employee, { daysAgo = 10, expectedIn = null } = {}) => {
    await prisma.asset.update({ where: { id: asset.id }, data: { status: 'ALLOCATED' } });
    return prisma.allocation.create({
      data: {
        assetId: asset.id,
        employeeId: employee.id,
        departmentId: employee.departmentId,
        allocatedAt: daysFromNow(-daysAgo),
        expectedReturn: expectedIn === null ? null : daysFromNow(expectedIn),
      },
    });
  };

  await allocate(laptops[0], priya, { daysAgo: 90 });
  await allocate(laptops[1], arjun, { daysAgo: 60 });
  await allocate(laptops[2], sneha, { daysAgo: 45 });
  await allocate(laptops[3], divya, { daysAgo: 30 });
  const vikramAlloc = await allocate(laptops[4], vikram, { daysAgo: 20, expectedIn: 5 });
  await allocate(monitors[0], priya, { daysAgo: 90 });
  await allocate(chairs[0], rohan, { daysAgo: 15 });
  // Overdue returns — light up the dashboard
  await allocate(monitors[1], arjun, { daysAgo: 40, expectedIn: -6 });
  await allocate(van, rohan, { daysAgo: 25, expectedIn: -2 });
  // Returned history
  const oldAlloc = await prisma.allocation.create({
    data: {
      assetId: standingDesk.id, employeeId: headIt.id, departmentId: it.id,
      status: 'RETURNED', allocatedAt: daysFromNow(-120), returnedAt: daysFromNow(-30),
      conditionOnReturn: 'EXCELLENT', returnNotes: 'Returned in perfect condition',
    },
  });
  void oldAlloc;

  // Pending transfer request (demo the approval flow)
  await prisma.transfer.create({
    data: {
      allocationId: vikramAlloc.id,
      requesterId: vikram.id,
      targetEmployeeId: rohan.id,
      reason: 'Moving to Facilities project — Rohan needs the laptop on site',
    },
  });

  // ── Bookings ──
  const mkBooking = (asset, employee, start, end, purpose, status) =>
    prisma.booking.create({ data: { assetId: asset.id, employeeId: employee.id, startTime: start, endTime: end, purpose, ...(status ? { status } : {}) } });

  await mkBooking(roomA, priya, at(-2, 10), at(-2, 11), 'Sprint retro', 'COMPLETED');
  await mkBooking(roomB, sneha, at(0, 9), at(0, 10), 'HR interview panel');
  await mkBooking(roomB, arjun, at(0, 14), at(0, 15, 30), 'Client demo prep');
  await mkBooking(roomA, headIt, at(1, 11), at(1, 12), 'Architecture review');
  await mkBooking(projector, divya, at(1, 14), at(1, 16), 'Quarterly numbers town hall');
  await mkBooking(roomC, vikram, at(2, 9), at(2, 10), 'Ops standup', );
  await mkBooking(camera, rohan, at(-1, 9), at(-1, 17), 'Campus shoot', 'CANCELLED');

  // ── Maintenance ──
  await prisma.maintenanceRequest.create({
    data: { assetId: oldPrinter.id, raisedById: sneha.id, issue: 'Paper jam every few pages; toner smearing on output.', priority: 'HIGH' },
  });
  await prisma.maintenanceRequest.create({
    data: {
      assetId: laptops[5].id, raisedById: manager.id, issue: 'Battery drains from 100% to 20% in one hour.',
      priority: 'MEDIUM', status: 'IN_PROGRESS', technicianName: 'Sanjay (TechCare)', decidedById: manager.id,
    },
  });
  await prisma.asset.update({ where: { id: laptops[5].id }, data: { status: 'UNDER_MAINTENANCE' } });
  await prisma.maintenanceRequest.create({
    data: {
      assetId: chairs[1].id, raisedById: rohan.id, issue: 'Hydraulic lift not holding height.',
      priority: 'LOW', status: 'RESOLVED', resolvedAt: daysFromNow(-3),
      resolutionNotes: 'Replaced gas cylinder.', decidedById: manager.id, technicianName: 'In-house',
    },
  });
  await prisma.maintenanceRequest.create({
    data: {
      assetId: drill.id, raisedById: vikram.id, issue: 'Chuck wobbles at high RPM.',
      priority: 'MEDIUM', status: 'REJECTED', rejectionReason: 'Within tolerance per manufacturer specs.', decidedById: manager.id,
    },
  });

  // ── Audit cycle (open, partially marked) ──
  const itAssets = await prisma.asset.findMany({ where: { departmentId: it.id, status: { notIn: ['DISPOSED', 'RETIRED'] } }, select: { id: true } });
  const audit = await prisma.auditCycle.create({
    data: {
      name: 'Q3 FY26 IT Asset Audit',
      scope: 'Department: Information Technology',
      departmentId: it.id,
      startDate: daysFromNow(-5),
      endDate: daysFromNow(10),
      status: 'IN_PROGRESS',
      createdById: admin.id,
      assignments: { create: [{ auditorId: headIt.id }, { auditorId: manager.id }] },
      items: { create: itAssets.map((a) => ({ assetId: a.id })) },
    },
    include: { items: true },
  });
  // Mark a few items
  await prisma.auditItem.update({ where: { id: audit.items[0].id }, data: { mark: 'VERIFIED', markedById: headIt.id, markedAt: daysFromNow(-1) } });
  await prisma.auditItem.update({ where: { id: audit.items[1].id }, data: { mark: 'VERIFIED', markedById: headIt.id, markedAt: daysFromNow(-1) } });
  await prisma.auditItem.update({ where: { id: audit.items[2].id }, data: { mark: 'DAMAGED', notes: 'Cracked screen corner', markedById: manager.id, markedAt: daysFromNow(0) } });

  // ── Notifications ──
  const notif = (employeeId, type, title, message) =>
    prisma.notification.create({ data: { employeeId, type, title, message } });
  await notif(priya.id, 'ASSET_ASSIGNED', 'Asset assigned to you', 'Dell Latitude 5440 #1 (AF-0001) has been allocated to you.');
  await notif(arjun.id, 'OVERDUE_RETURN', 'Return overdue', 'LG UltraFine 27" #2 was due back 6 days ago.');
  await notif(rohan.id, 'OVERDUE_RETURN', 'Return overdue', 'Maruti EECO Cargo Van was due back 2 days ago.');
  await notif(sneha.id, 'BOOKING_CONFIRMED', 'Booking confirmed', 'Meeting Room B2 booked today 9:00–10:00.');
  await notif(manager.id, 'TRANSFER_REQUESTED', 'Transfer pending approval', 'Vikram requested transfer of Dell Latitude 5440 #5 to Rohan.');
  await notif(manager.id, 'MAINTENANCE_RAISED', 'New maintenance request', 'HP LaserJet Pro (Legacy): paper jam — HIGH priority.');

  // ── Activity log ──
  const log = (actorId, action, entityType, entityId, meta) =>
    prisma.activityLog.create({ data: { actorId, action, entityType, entityId, meta } });
  await log(admin.id, 'CREATED_DEPARTMENT', 'Department', it.id, { name: 'Information Technology' });
  await log(admin.id, 'CHANGED_ROLE', 'Employee', manager.id, { newRole: 'ASSET_MANAGER' });
  await log(manager.id, 'REGISTERED_ASSET', 'Asset', laptops[0].id, { assetTag: 'AF-0001' });
  await log(manager.id, 'ALLOCATED_ASSET', 'Asset', laptops[0].id, { to: 'Priya Nair' });
  await log(admin.id, 'CREATED_AUDIT', 'AuditCycle', audit.id, { name: audit.name });

  const counts = {
    departments: await prisma.department.count(),
    employees: await prisma.employee.count(),
    categories: await prisma.assetCategory.count(),
    assets: await prisma.asset.count(),
    allocations: await prisma.allocation.count(),
    bookings: await prisma.booking.count(),
    maintenance: await prisma.maintenanceRequest.count(),
  };
  console.log('Seed complete:', counts);
  console.log('\nLogins (password Demo@123 unless noted):');
  console.log('  ADMIN           admin@assetflow.com  (Admin@123)');
  console.log('  ASSET_MANAGER   manager@assetflow.com');
  console.log('  DEPT_HEAD (IT)  head.it@assetflow.com');
  console.log('  EMPLOYEE        priya@assetflow.com');
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
