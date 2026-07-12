// AssetFlow API Server — Express + Prisma
// Author: Swastik Bankar | Team Lead & Backend Developer

require('dotenv').config();
const express = require('express');
const cors = require('cors');

const { errorHandler, notFound } = require('./middleware/errorHandler');

const authRoutes = require('./modules/auth/auth.routes');
const orgRoutes = require('./modules/organization/org.routes');
const assetRoutes = require('./modules/assets/asset.routes');
const allocationRoutes = require('./modules/allocations/allocation.routes');
const transferRoutes = require('./modules/allocations/transfer.routes');
const bookingRoutes = require('./modules/bookings/booking.routes');
const maintenanceRoutes = require('./modules/maintenance/maintenance.routes');
const auditRoutes = require('./modules/audits/audit.routes');
const notificationRoutes = require('./modules/notifications/notification.routes');
const dashboardRoutes = require('./modules/dashboard/dashboard.routes');
const reportRoutes = require('./modules/reports/report.routes');
const activityLogRoutes = require('./modules/activity/activity.routes');
const startBookingReminderJob = require('./jobs/bookingReminders');

const app = express();

// Allow all origins — simplest for a hackathon demo.
// Set FRONTEND_URL to restrict in production if needed.
app.use(cors({
  origin: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'x-seed-secret'],
  credentials: true,
}));
app.use(express.json());

app.get('/api/health', (req, res) => res.json({ success: true, message: 'AssetFlow API is running' }));

app.use('/api/auth', authRoutes);
app.use('/api', orgRoutes); // /departments, /categories, /employees
app.use('/api/assets', assetRoutes);
app.use('/api/allocations', allocationRoutes);
app.use('/api/transfers', transferRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/maintenance', maintenanceRoutes);
app.use('/api/audits', auditRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/activity-logs', activityLogRoutes);

app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`AssetFlow API listening on http://localhost:${PORT}`);
  startBookingReminderJob();
});
