# AssetFlow — Enterprise Asset & Resource Management System
### Odoo Hackathon 2026

A centralized ERP platform to track, allocate, and maintain physical assets and shared resources for any organization.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18 + Vite + Tailwind CSS + Lucide Icons |
| Backend | Node.js + Express |
| Database | PostgreSQL (local / Railway) |
| ORM | Prisma |
| Auth | JWT + bcryptjs |
| Charts | Recharts |

---

## Features

- **10 Screens** covering the full problem statement
- Role-based access: Admin, Asset Manager, Department Head, Employee
- Asset lifecycle state machine (Available → Allocated → Under Maintenance → ...)
- Conflict detection: double-allocation blocked with transfer request flow
- Booking overlap validation (serializable transaction)
- Maintenance approval workflow
- Audit cycles with discrepancy reports
- Real QR code generation + camera scan
- CSV export for reports
- In-app notifications + activity log

---

## Team

| Member | Role | Modules |
|---|---|---|
| Swastik Bankar | Team Lead & Backend | Auth, Assets, Allocations, Bookings, Maintenance, Dashboard, Reports |
| Anjali Maske | Database & Backend | Schema design, Seed data, Organization, Notifications, Audit |
| Krushna Devlekar | Frontend | All UI pages, Component system, UX |

---

## Setup

```bash
# 1. Database
createdb assetflow   # or use Railway PostgreSQL

# 2. Backend
cd backend
cp .env.example .env   # fill in DATABASE_URL and JWT_SECRET
npm install
npx prisma migrate deploy
node prisma/seed.js
npm run dev            # http://localhost:5000

# 3. Frontend
cd frontend
npm install
npm run dev            # http://localhost:5173
```

## Demo Credentials

| Role | Email | Password |
|---|---|---|
| Admin | admin@assetflow.com | Admin@123 |
| Asset Manager | manager@assetflow.com | Demo@123 |
| Dept Head | head.it@assetflow.com | Demo@123 |
| Employee | priya@assetflow.com | Demo@123 |
