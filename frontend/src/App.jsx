// AssetFlow — Main App Shell
// Routing, auth guard, role-based layout
// Author: Krushna Dodke

import { useState } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import RoleGuard from './utils/roleGuard';
import Sidebar from './components/layout/Sidebar';
import Navbar from './components/layout/Navbar';

import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Assets from './pages/Assets';
import AssetDetail from './pages/AssetDetail';
import Allocations from './pages/Allocations';
import Transfers from './pages/Transfers';
import Bookings from './pages/Bookings';
import Maintenance from './pages/Maintenance';
import Audits from './pages/Audits';
import AuditDetail from './pages/AuditDetail';
import Reports from './pages/Reports';
import OrgSetup from './pages/OrgSetup';
import ActivityLog from './pages/ActivityLog';
import ScanQR from './pages/ScanQR';

function Shell({ children }) {
  const [menuOpen, setMenuOpen] = useState(false);
  return (
    <div className="flex min-h-screen">
      <Sidebar open={menuOpen} onClose={() => setMenuOpen(false)} />
      <div className="flex-1 flex flex-col min-w-0">
        <Navbar onMenu={() => setMenuOpen(true)} />
        <main className="flex-1">{children}</main>
      </div>
    </div>
  );
}

export default function App() {
  const { user, loading } = useAuth();
  if (loading) return <div className="min-h-screen flex items-center justify-center text-gray-400">Loading AssetFlow…</div>;

  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/" replace /> : <Login />} />
      <Route
        path="/*"
        element={
          <RoleGuard>
            <Shell>
              <Routes>
                <Route path="/" element={<Dashboard />} />
                <Route path="/assets" element={<Assets />} />
                <Route path="/assets/:id" element={<AssetDetail />} />
                <Route path="/scan" element={<ScanQR />} />
                <Route path="/allocations" element={<Allocations />} />
                <Route path="/transfers" element={<Transfers />} />
                <Route path="/bookings" element={<Bookings />} />
                <Route path="/maintenance" element={<Maintenance />} />
                <Route path="/audits" element={<RoleGuard roles={['ADMIN', 'ASSET_MANAGER', 'DEPARTMENT_HEAD']}><Audits /></RoleGuard>} />
                <Route path="/audits/:id" element={<RoleGuard roles={['ADMIN', 'ASSET_MANAGER', 'DEPARTMENT_HEAD']}><AuditDetail /></RoleGuard>} />
                <Route path="/reports" element={<RoleGuard roles={['ADMIN', 'ASSET_MANAGER', 'DEPARTMENT_HEAD']}><Reports /></RoleGuard>} />
                <Route path="/organization" element={<RoleGuard roles={['ADMIN']}><OrgSetup /></RoleGuard>} />
                <Route path="/activity" element={<RoleGuard roles={['ADMIN', 'ASSET_MANAGER']}><ActivityLog /></RoleGuard>} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Shell>
          </RoleGuard>
        }
      />
    </Routes>
  );
}
