import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, LogOut, Menu, CheckCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import api from '../../utils/axiosInstance';
import StatusBadge from '../ui/StatusBadge';
import { fmtDateTime } from '../../utils/format';

export default function Navbar({ onMenu }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const ref = useRef(null);

  const load = () =>
    api.get('/notifications').then((res) => {
      setItems(res.data.data);
      setUnread(res.data.unread);
    }).catch(() => {});

  useEffect(() => {
    load();
    const t = setInterval(load, 30000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    const onDoc = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  const markAll = async () => {
    await api.put('/notifications/read-all');
    load();
  };

  return (
    <header className="h-14 bg-white border-b border-gray-200 flex items-center justify-between px-4 gap-3 sticky top-0 z-20 shadow-sm">
      <button className="lg:hidden p-2 rounded-lg hover:bg-gray-100 text-gray-500" onClick={onMenu}>
        <Menu size={20} />
      </button>
      <div className="flex-1" />

      {/* Notification bell */}
      <div className="relative" ref={ref}>
        <button
          className="relative p-2 rounded-lg hover:bg-gray-100 text-gray-500 hover:text-gray-800 transition-colors"
          onClick={() => setOpen((v) => !v)}
        >
          <Bell size={20} strokeWidth={1.8} />
          {unread > 0 && (
            <span className="absolute -top-0.5 -right-0.5 bg-red-500 text-white text-[10px] font-bold rounded-full min-w-[18px] h-[18px] flex items-center justify-center px-1 leading-none">
              {unread > 9 ? '9+' : unread}
            </span>
          )}
        </button>

        {open && (
          <div className="absolute right-0 mt-2 w-96 max-w-[90vw] bg-white rounded-xl shadow-xl border border-gray-200 overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100 bg-gray-50">
              <div>
                <span className="text-sm font-semibold text-gray-900">Notifications</span>
                {unread > 0 && <span className="ml-2 text-xs text-gray-500">{unread} unread</span>}
              </div>
              {unread > 0 && (
                <button className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-700 font-medium" onClick={markAll}>
                  <CheckCheck size={13} /> Mark all read
                </button>
              )}
            </div>
            <div className="max-h-96 overflow-y-auto divide-y divide-gray-50">
              {items.length === 0 && (
                <div className="p-8 text-center">
                  <Bell size={28} className="mx-auto text-gray-300 mb-2" />
                  <p className="text-sm text-gray-400">All caught up!</p>
                </div>
              )}
              {items.map((n) => (
                <div key={n.id} className={`px-4 py-3 hover:bg-gray-50 transition-colors ${!n.isRead ? 'bg-blue-50/60' : ''}`}>
                  {!n.isRead && <span className="inline-block w-1.5 h-1.5 bg-blue-500 rounded-full mr-2 -translate-y-0.5" />}
                  <span className="text-sm font-medium text-gray-900">{n.title}</span>
                  <div className="text-xs text-gray-500 mt-0.5">{n.message}</div>
                  <div className="text-[11px] text-gray-400 mt-1">{fmtDateTime(n.createdAt)}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* User */}
      <div className="flex items-center gap-3 pl-3 border-l border-gray-200">
        <div className="text-right hidden sm:block">
          <div className="text-sm font-semibold text-gray-900 leading-tight">{user?.name}</div>
          <StatusBadge value={user?.role} />
        </div>
        <button
          className="p-2 rounded-lg hover:bg-red-50 text-gray-400 hover:text-red-500 transition-colors"
          title="Logout"
          onClick={() => { logout(); navigate('/login'); }}
        >
          <LogOut size={18} strokeWidth={1.8} />
        </button>
      </div>
    </header>
  );
}
