import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import api, { errMsg } from '../utils/axiosInstance';
import { useAuth } from '../context/AuthContext';
import PageWrapper from '../components/layout/PageWrapper';
import StatusBadge from '../components/ui/StatusBadge';
import Banner from '../components/ui/Banner';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import { fmtDate } from '../utils/format';

export default function AuditDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const [cycle, setCycle] = useState(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [confirmClose, setConfirmClose] = useState(false);
  const [report, setReport] = useState(null);

  const load = () => api.get(`/audits/${id}`).then((r) => setCycle(r.data.data)).catch((e) => setError(errMsg(e)));
  useEffect(() => { load(); }, [id]); // eslint-disable-line

  const isAuditor = cycle?.assignments.some((a) => a.auditorId === user.id);
  const canMark = cycle?.status !== 'CLOSED' && (isAuditor || ['ADMIN', 'ASSET_MANAGER'].includes(user.role));
  const canClose = ['ADMIN', 'ASSET_MANAGER'].includes(user.role) && cycle?.status !== 'CLOSED';

  const mark = async (assetId, markValue) => {
    setError('');
    try {
      await api.put(`/audits/${id}/items/${assetId}`, { mark: markValue });
      load();
    } catch (e) { setError(errMsg(e)); }
  };

  const closeCycle = async () => {
    setError('');
    try {
      const res = await api.post(`/audits/${id}/close`);
      setReport(res.data.data.discrepancyReport);
      setNotice(res.data.message);
      setConfirmClose(false);
      load();
    } catch (e) { setError(errMsg(e)); setConfirmClose(false); }
  };

  if (!cycle) return <PageWrapper title="Audit">{error ? <Banner type="error">{error}</Banner> : <div className="text-gray-400">Loading…</div>}</PageWrapper>;

  const progress = cycle.items.filter((i) => i.mark).length;

  return (
    <PageWrapper
      title={cycle.name}
      subtitle={<Link to="/audits" className="text-primary hover:underline">← All audit cycles</Link>}
      actions={canClose && <button className="btn-danger" onClick={() => setConfirmClose(true)}>Close Cycle</button>}
    >
      <div className="space-y-3 mb-4">
        {notice && <Banner type="success" onClose={() => setNotice('')}>{notice}</Banner>}
        {error && <Banner type="error" onClose={() => setError('')}>{error}</Banner>}
      </div>

      <div className="card p-5 mb-4 flex flex-wrap items-center gap-x-8 gap-y-2 text-sm">
        <StatusBadge value={cycle.status} />
        <span className="text-gray-600">Scope: <strong>{cycle.scope}</strong></span>
        <span className="text-gray-600">{fmtDate(cycle.startDate)} → {fmtDate(cycle.endDate)}</span>
        <span className="text-gray-600">Auditors: <strong>{cycle.assignments.map((a) => a.auditor.name).join(', ')}</strong></span>
        <span className="text-gray-600">Progress: <strong>{progress}/{cycle.items.length}</strong> marked</span>
      </div>

      {report && (
        <div className="card p-5 mb-4">
          <h2 className="text-sm font-semibold text-gray-900 mb-3">📋 Discrepancy Report</h2>
          <div className="grid sm:grid-cols-3 gap-4 text-sm">
            <div>
              <div className="font-medium text-danger mb-1.5">Missing → marked LOST ({report.missing.length})</div>
              {report.missing.map((m) => <div key={m.assetTag} className="text-xs text-gray-600">{m.assetTag} — {m.name}</div>)}
              {report.missing.length === 0 && <div className="text-xs text-gray-400">None</div>}
            </div>
            <div>
              <div className="font-medium text-warning mb-1.5">Damaged ({report.damaged.length})</div>
              {report.damaged.map((m) => <div key={m.assetTag} className="text-xs text-gray-600">{m.assetTag} — {m.name}</div>)}
              {report.damaged.length === 0 && <div className="text-xs text-gray-400">None</div>}
            </div>
            <div>
              <div className="font-medium text-success mb-1.5">Verified: {report.verified}</div>
              <div className="font-medium text-gray-500">Unmarked: {report.unmarked.length}</div>
            </div>
          </div>
        </div>
      )}

      <div className="card overflow-x-auto">
        <table className="w-full min-w-[640px]">
          <thead className="bg-gray-50 border-b border-gray-200">
            <tr><th className="th">Asset</th><th className="th">Location</th><th className="th">System Status</th><th className="th">Audit Mark</th>{canMark && <th className="th">Mark as</th>}</tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {cycle.items.map((item) => (
              <tr key={item.id} className="hover:bg-gray-50">
                <td className="td">
                  <span className="font-medium">{item.asset.name}</span>
                  <span className="text-gray-400 text-xs ml-1.5 font-mono">{item.asset.assetTag}</span>
                </td>
                <td className="td">{item.asset.location || '—'}</td>
                <td className="td"><StatusBadge value={item.asset.status} /></td>
                <td className="td">{item.mark ? <StatusBadge value={item.mark} /> : <span className="text-gray-400 text-xs">Not marked</span>}</td>
                {canMark && (
                  <td className="td">
                    <div className="flex gap-1.5">
                      <button className="btn-secondary !py-1 !px-2 text-xs" onClick={() => mark(item.assetId, 'VERIFIED')}>✓ Verified</button>
                      <button className="btn-secondary !py-1 !px-2 text-xs" onClick={() => mark(item.assetId, 'DAMAGED')}>⚠ Damaged</button>
                      <button className="btn-secondary !py-1 !px-2 text-xs" onClick={() => mark(item.assetId, 'MISSING')}>✗ Missing</button>
                    </div>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ConfirmDialog
        open={confirmClose}
        onClose={() => setConfirmClose(false)}
        onConfirm={closeCycle}
        title="Close audit cycle?"
        message="This locks the cycle, generates the discrepancy report, and marks MISSING assets as LOST. This cannot be undone."
        confirmLabel="Close Cycle"
        danger
      />
    </PageWrapper>
  );
}
