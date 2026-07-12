import { useEffect, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { Download } from 'lucide-react';
import api, { errMsg } from '../utils/axiosInstance';
import PageWrapper from '../components/layout/PageWrapper';
import StatusBadge from '../components/ui/StatusBadge';
import Banner from '../components/ui/Banner';
import { fmtMoney, titleCase, fmtDate } from '../utils/format';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const HOURS = Array.from({ length: 12 }, (_, i) => i + 8); // 8:00–19:00 window

export default function Reports() {
  const [utilization, setUtilization] = useState(null);
  const [maintenance, setMaintenance] = useState(null);
  const [departments, setDepartments] = useState([]);
  const [heatmap, setHeatmap] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([
      api.get('/reports/utilization'),
      api.get('/reports/maintenance-frequency'),
      api.get('/reports/department-summary'),
      api.get('/reports/booking-heatmap'),
    ])
      .then(([u, m, d, h]) => {
        setUtilization(u.data.data);
        setMaintenance(m.data.data);
        setDepartments(d.data.data);
        setHeatmap(h.data.data);
      })
      .catch((e) => setError(errMsg(e)));
  }, []);

  const download = async (type) => {
    const res = await api.get(`/reports/export?type=${type}`, { responseType: 'blob' });
    const url = URL.createObjectURL(res.data);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${type}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const statusData = utilization ? Object.entries(utilization.byStatus).map(([status, count]) => ({ status: titleCase(status), count })) : [];
  const catData = maintenance?.byCategory || [];

  const heatColor = (count, max) => {
    if (!count) return 'bg-gray-100';
    const pct = count / max;
    if (pct > 0.66) return 'bg-primary text-white';
    if (pct > 0.33) return 'bg-primary/50 text-white';
    return 'bg-primary/20';
  };

  return (
    <PageWrapper
      title="Reports & Analytics"
      subtitle="Utilization, maintenance trends and booking patterns"
      actions={
        <div className="flex gap-2">
          <button className="btn-secondary flex items-center gap-1.5" onClick={() => download('assets')}><Download size={14} /> Assets</button>
          <button className="btn-secondary flex items-center gap-1.5" onClick={() => download('allocations')}><Download size={14} /> Allocations</button>
          <button className="btn-secondary flex items-center gap-1.5" onClick={() => download('department-summary')}><Download size={14} /> Dept Summary</button>
        </div>
      }
    >
      {error && <div className="mb-4"><Banner type="error" onClose={() => setError('')}>{error}</Banner></div>}

      <div className="grid lg:grid-cols-2 gap-4 mb-4">
        <div className="card p-5">
          <h2 className="text-sm font-semibold text-gray-900 mb-4">Assets by Lifecycle Status</h2>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={statusData}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="status" tick={{ fontSize: 11 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
              <Tooltip />
              <Bar dataKey="count" fill="#2563EB" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="card p-5">
          <h2 className="text-sm font-semibold text-gray-900 mb-4">Maintenance Requests by Category</h2>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={catData}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="category" tick={{ fontSize: 11 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
              <Tooltip />
              <Bar dataKey="count" fill="#D97706" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-4 mb-4">
        <div className="card">
          <div className="px-5 py-4 border-b border-gray-200"><h2 className="text-sm font-semibold">Most Used Assets</h2></div>
          <div className="divide-y divide-gray-100">
            {(utilization?.mostUsed || []).slice(0, 6).map((a) => (
              <div key={a.id} className="px-5 py-2.5 flex items-center justify-between text-sm">
                <span><span className="font-mono text-xs text-gray-400 mr-2">{a.assetTag}</span>{a.name}</span>
                <span className="text-xs text-gray-500">{a.allocationCount} allocations · {a.bookingCount} bookings</span>
              </div>
            ))}
          </div>
        </div>
        <div className="card">
          <div className="px-5 py-4 border-b border-gray-200"><h2 className="text-sm font-semibold">Idle Assets (never used, available)</h2></div>
          <div className="divide-y divide-gray-100">
            {(utilization?.idle || []).slice(0, 6).map((a) => (
              <div key={a.id} className="px-5 py-2.5 flex items-center justify-between text-sm">
                <span><span className="font-mono text-xs text-gray-400 mr-2">{a.assetTag}</span>{a.name}</span>
                <span className="text-xs text-gray-400">{a.category}</span>
              </div>
            ))}
            {(utilization?.idle || []).length === 0 && <div className="p-5 text-sm text-gray-400 text-center">No idle assets</div>}
          </div>
        </div>
      </div>

      <div className="card mb-4">
        <div className="px-5 py-4 border-b border-gray-200"><h2 className="text-sm font-semibold">Nearing Retirement (poor condition or 4+ years old)</h2></div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px]">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr><th className="th">Tag</th><th className="th">Name</th><th className="th">Condition</th><th className="th">Status</th><th className="th">Acquired</th></tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {(maintenance?.nearingRetirement || []).map((a) => (
                <tr key={a.assetTag}>
                  <td className="td font-mono text-xs">{a.assetTag}</td>
                  <td className="td">{a.name}</td>
                  <td className="td"><StatusBadge value={a.condition} /></td>
                  <td className="td"><StatusBadge value={a.status} /></td>
                  <td className="td">{fmtDate(a.acquisitionDate)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card mb-4">
        <div className="px-5 py-4 border-b border-gray-200"><h2 className="text-sm font-semibold">Department-wise Allocation Summary</h2></div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px]">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr><th className="th">Department</th><th className="th">Employees</th><th className="th">Total Assets</th><th className="th">Allocated</th><th className="th">Available</th><th className="th">In Maintenance</th><th className="th">Asset Value</th></tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {departments.map((d) => (
                <tr key={d.id}>
                  <td className="td font-medium">{d.name}</td>
                  <td className="td">{d.employees}</td>
                  <td className="td">{d.totalAssets}</td>
                  <td className="td">{d.allocated}</td>
                  <td className="td">{d.available}</td>
                  <td className="td">{d.underMaintenance}</td>
                  <td className="td">{fmtMoney(d.totalValue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card p-5">
        <h2 className="text-sm font-semibold text-gray-900 mb-4">Booking Heatmap (peak usage windows, 8:00–19:00)</h2>
        <div className="overflow-x-auto">
          <table className="border-separate border-spacing-1">
            <thead>
              <tr>
                <th className="text-xs text-gray-400 font-normal pr-2"></th>
                {HOURS.map((h) => <th key={h} className="text-[10px] text-gray-400 font-normal w-9">{h}:00</th>)}
              </tr>
            </thead>
            <tbody>
              {DAYS.map((day, di) => (
                <tr key={day}>
                  <td className="text-xs text-gray-500 pr-2 text-right">{day}</td>
                  {HOURS.map((h) => {
                    const count = heatmap?.grid?.[`${di}-${h}`] || 0;
                    return (
                      <td key={h} title={`${day} ${h}:00 — ${count} booking(s)`}
                        className={`w-9 h-7 rounded text-center text-[10px] leading-7 ${heatColor(count, heatmap?.maxCount || 1)}`}>
                        {count || ''}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </PageWrapper>
  );
}
