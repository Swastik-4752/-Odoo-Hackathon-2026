import { NavLink } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

const LINKS = [
  { to: '/', label: 'Dashboard', icon: '📊', roles: null },
  { to: '/assets', label: 'Assets', icon: '💻', roles: null },
  { to: '/scan', label: 'Scan QR', icon: '📷', roles: null },
  { to: '/allocations', label: 'Allocations', icon: '🔗', roles: null },
  { to: '/transfers', label: 'Transfers', icon: '🔁', roles: null },
  { to: '/bookings', label: 'Bookings', icon: '📅', roles: null },
  { to: '/maintenance', label: 'Maintenance', icon: '🛠️', roles: null },
  { to: '/audits', label: 'Audits', icon: '🔍', roles: ['ADMIN', 'ASSET_MANAGER', 'DEPARTMENT_HEAD'] },
  { to: '/reports', label: 'Reports', icon: '📈', roles: ['ADMIN', 'ASSET_MANAGER', 'DEPARTMENT_HEAD'] },
  { to: '/organization', label: 'Organization', icon: '🏢', roles: ['ADMIN'] },
  { to: '/activity', label: 'Activity Log', icon: '🗒️', roles: ['ADMIN', 'ASSET_MANAGER'] },
];

export default function Sidebar({ open, onClose }) {
  const { user } = useAuth();
  const visible = LINKS.filter((l) => !l.roles || l.roles.includes(user?.role));

  return (
    <>
      {open && <div className="fixed inset-0 bg-black/30 z-30 lg:hidden" onClick={onClose} />}
      <aside
        className={`fixed z-40 inset-y-0 left-0 w-60 bg-gray-900 text-gray-300 flex flex-col transform transition-transform lg:translate-x-0 lg:static ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="px-5 py-5 border-b border-gray-800">
          <div className="text-lg font-bold text-white tracking-tight">
            <span className="text-primary">Asset</span>Flow
          </div>
          <div className="text-[11px] text-gray-500 mt-0.5">Enterprise Asset Management</div>
        </div>
        <nav className="flex-1 overflow-y-auto py-3 px-2 space-y-0.5">
          {visible.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              end={l.to === '/'}
              onClick={onClose}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  isActive ? 'bg-primary text-white' : 'hover:bg-gray-800 hover:text-white'
                }`
              }
            >
              <span className="text-base">{l.icon}</span>
              {l.label}
            </NavLink>
          ))}
        </nav>
        <div className="px-5 py-4 border-t border-gray-800 text-[11px] text-gray-500">
          Odoo Hackathon 2026
        </div>
      </aside>
    </>
  );
}
