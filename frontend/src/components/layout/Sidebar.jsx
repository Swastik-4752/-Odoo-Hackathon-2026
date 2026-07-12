import { NavLink } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import {
  LayoutDashboard, Package, Link2, ArrowLeftRight, CalendarDays,
  Wrench, ClipboardCheck, BarChart3, Building2, ScrollText, QrCode, X,
} from 'lucide-react';

const LINKS = [
  { to: '/',             label: 'Dashboard',    icon: LayoutDashboard, roles: null },
  { to: '/assets',       label: 'Assets',       icon: Package,         roles: null },
  { to: '/scan',         label: 'Scan QR',      icon: QrCode,          roles: null },
  { to: '/allocations',  label: 'Allocations',  icon: Link2,           roles: null },
  { to: '/transfers',    label: 'Transfers',    icon: ArrowLeftRight,  roles: null },
  { to: '/bookings',     label: 'Bookings',     icon: CalendarDays,    roles: null },
  { to: '/maintenance',  label: 'Maintenance',  icon: Wrench,          roles: null },
  { to: '/audits',       label: 'Audits',       icon: ClipboardCheck,  roles: ['ADMIN','ASSET_MANAGER','DEPARTMENT_HEAD'] },
  { to: '/reports',      label: 'Reports',      icon: BarChart3,       roles: ['ADMIN','ASSET_MANAGER','DEPARTMENT_HEAD'] },
  { to: '/organization', label: 'Organization', icon: Building2,       roles: ['ADMIN'] },
  { to: '/activity',     label: 'Activity Log', icon: ScrollText,      roles: ['ADMIN','ASSET_MANAGER'] },
];

export default function Sidebar({ open, onClose }) {
  const { user } = useAuth();
  const visible = LINKS.filter((l) => !l.roles || l.roles.includes(user?.role));

  return (
    <>
      {open && <div className="fixed inset-0 bg-black/40 z-30 lg:hidden backdrop-blur-sm" onClick={onClose} />}
      <aside className={`fixed z-40 inset-y-0 left-0 w-64 bg-gray-950 text-gray-400 flex flex-col transform transition-transform duration-200 lg:translate-x-0 lg:static ${open ? 'translate-x-0' : '-translate-x-full'}`}>

        {/* Logo */}
        <div className="px-5 py-5 border-b border-gray-800 flex items-center justify-between">
          <div>
            <div className="text-lg font-bold text-white tracking-tight">
              <span className="text-blue-400">Asset</span>Flow
            </div>
            <div className="text-[11px] text-gray-600 mt-0.5">Enterprise Asset Management</div>
          </div>
          <button className="lg:hidden text-gray-500 hover:text-white" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto py-3 px-3 space-y-0.5">
          {visible.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              onClick={onClose}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-150 ${
                  isActive
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-gray-400 hover:bg-gray-800 hover:text-white'
                }`
              }
            >
              <Icon size={17} strokeWidth={1.8} />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="px-5 py-4 border-t border-gray-800 text-[11px] text-gray-600">
          Odoo Hackathon 2026
        </div>
      </aside>
    </>
  );
}
