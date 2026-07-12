import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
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
    const t = setInterval(load, 30000); // light polling keeps the bell fresh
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
    <header className="h-14 bg-white border-b border-gray-200 flex items-center justify-between px-4 gap-3 sticky top-0 z-20">
      <button className="lg:hidden btn-secondary !px-2.5 !py-1.5" onClick={onMenu}>☰</button>
      <div className="flex-1" />
      <div className="relative" ref={ref}>
        <button className="relative text-xl p-1.5 rounded-lg hover:bg-gray-100" onClick={() => setOpen((v) => !v)} title="Notifications">
          🔔
          {unread > 0 && (
            <span className="absolute -top-0.5 -right-0.5 bg-danger text-white text-[10px] font-bold rounded-full min-w-[18px] h-[18px] flex items-center justify-center px-1">
              {unread}
            </span>
          )}
        </button>
        {open && (
          <div className="absolute right-0 mt-2 w-96 max-w-[90vw] card overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200">
              <span className="text-sm font-semibold">Notifications</span>
              {unread > 0 && <button className="text-xs text-primary hover:underline" onClick={markAll}>Mark all read</button>}
            </div>
            <div className="max-h-96 overflow-y-auto divide-y divide-gray-100">
              {items.length === 0 && <div className="p-6 text-center text-sm text-gray-400">No notifications</div>}
              {items.map((n) => (
                <div key={n.id} className={`px-4 py-3 ${n.isRead ? '' : 'bg-primary-light/50'}`}>
                  <div className="text-sm font-medium text-gray-900">{n.title}</div>
                  <div className="text-xs text-gray-600 mt-0.5">{n.message}</div>
                  <div className="text-[11px] text-gray-400 mt-1">{fmtDateTime(n.createdAt)}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
      <div className="flex items-center gap-3 pl-3 border-l border-gray-200">
        <div className="text-right hidden sm:block">
          <div className="text-sm font-medium text-gray-900 leading-tight">{user?.name}</div>
          <StatusBadge value={user?.role} />
        </div>
        <button className="btn-secondary !py-1.5" onClick={() => { logout(); navigate('/login'); }}>
          Logout
        </button>
      </div>
    </header>
  );
}
