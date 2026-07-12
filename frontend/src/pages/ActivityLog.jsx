import { useEffect, useState } from 'react';
import api, { errMsg } from '../utils/axiosInstance';
import PageWrapper from '../components/layout/PageWrapper';
import StatusBadge from '../components/ui/StatusBadge';
import Banner from '../components/ui/Banner';
import { fmtDateTime, titleCase } from '../utils/format';

export default function ActivityLog() {
  const [result, setResult] = useState({ data: [], total: 0, page: 1, pages: 1 });
  const [page, setPage] = useState(1);
  const [entityType, setEntityType] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/activity-logs', { params: { page, entityType: entityType || undefined } })
      .then((r) => setResult(r.data))
      .catch((e) => setError(errMsg(e)));
  }, [page, entityType]);

  return (
    <PageWrapper title="Activity Log" subtitle="Full audit trail — who did what, and when">
      {error && <div className="mb-4"><Banner type="error" onClose={() => setError('')}>{error}</Banner></div>}

      <div className="card p-4 mb-4">
        <select className="input max-w-[240px]" value={entityType} onChange={(e) => { setEntityType(e.target.value); setPage(1); }}>
          <option value="">All entity types</option>
          {['Asset', 'Employee', 'Department', 'AssetCategory', 'Transfer', 'Booking', 'MaintenanceRequest', 'AuditCycle', 'AuditItem'].map((t) => (
            <option key={t} value={t}>{t}</option>
          ))}
        </select>
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full min-w-[640px]">
          <thead className="bg-gray-50 border-b border-gray-200">
            <tr><th className="th">When</th><th className="th">Actor</th><th className="th">Action</th><th className="th">Entity</th><th className="th">Details</th></tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {result.data.map((l) => (
              <tr key={l.id} className="hover:bg-gray-50">
                <td className="td whitespace-nowrap">{fmtDateTime(l.createdAt)}</td>
                <td className="td">
                  <div className="font-medium">{l.actor.name}</div>
                  <StatusBadge value={l.actor.role} />
                </td>
                <td className="td font-medium text-gray-800">{titleCase(l.action)}</td>
                <td className="td">{l.entityType}</td>
                <td className="td text-xs text-gray-500">{l.meta ? Object.entries(l.meta).map(([k, v]) => `${k}: ${v}`).join(' · ') : '—'}</td>
              </tr>
            ))}
            {result.data.length === 0 && <tr><td colSpan={5} className="td text-center text-gray-400 py-10">No activity recorded</td></tr>}
          </tbody>
        </table>
      </div>

      {result.pages > 1 && (
        <div className="flex items-center justify-between mt-4">
          <span className="text-sm text-gray-500">Page {result.page} of {result.pages} · {result.total} entries</span>
          <div className="flex gap-2">
            <button className="btn-secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>← Prev</button>
            <button className="btn-secondary" disabled={page >= result.pages} onClick={() => setPage(page + 1)}>Next →</button>
          </div>
        </div>
      )}
    </PageWrapper>
  );
}
