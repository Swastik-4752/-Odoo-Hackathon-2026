import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import api, { errMsg } from '../utils/axiosInstance';
import { useAuth } from '../context/AuthContext';
import PageWrapper from '../components/layout/PageWrapper';
import StatusBadge from '../components/ui/StatusBadge';
import Modal from '../components/ui/Modal';
import Banner from '../components/ui/Banner';
import { fmtDateTime } from '../utils/format';

const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];
const STATUS_FILTERS = ['', 'PENDING', 'APPROVED', 'IN_PROGRESS', 'RESOLVED', 'REJECTED'];

export default function Maintenance() {
  const { user } = useAuth();
  const [params] = useSearchParams();
  const [requests, setRequests] = useState([]);
  const [assets, setAssets] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const [showForm, setShowForm] = useState(params.get('new') === '1');
  const [form, setForm] = useState({ assetId: '', issue: '', priority: 'MEDIUM' });
  const [action, setAction] = useState(null); // { req, type: approve|reject|resolve }
  const [actionInput, setActionInput] = useState('');

  const isManager = ['ADMIN', 'ASSET_MANAGER'].includes(user.role);

  const load = () =>
    api.get('/maintenance', { params: { status: statusFilter || undefined } })
      .then((r) => setRequests(r.data.data))
      .catch((e) => setError(errMsg(e)));

  useEffect(() => { load(); }, [statusFilter]); // eslint-disable-line
  useEffect(() => {
    api.get('/assets', { params: { limit: 100 } }).then((r) => setAssets(r.data.data));
  }, []);

  // "Start work" needs no extra input — run it as soon as it's selected.
  useEffect(() => {
    if (action?.type === 'start') doAction();
  }, [action]); // eslint-disable-line

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const res = await api.post('/maintenance', form);
      setNotice(res.data.message);
      setShowForm(false);
      setForm({ assetId: '', issue: '', priority: 'MEDIUM' });
      load();
    } catch (err) {
      setError(errMsg(err));
    }
  };

  const doAction = async () => {
    setError('');
    const { req, type } = action;
    try {
      let res;
      if (type === 'approve') res = await api.put(`/maintenance/${req.id}/approve`, { technicianName: actionInput || undefined });
      if (type === 'reject') res = await api.put(`/maintenance/${req.id}/reject`, { reason: actionInput || undefined });
      if (type === 'resolve') res = await api.put(`/maintenance/${req.id}/resolve`, { resolutionNotes: actionInput || undefined });
      if (type === 'start') res = await api.put(`/maintenance/${req.id}/start`);
      setNotice(res.data.message);
      setAction(null); setActionInput('');
      load();
    } catch (e) {
      setError(errMsg(e));
    }
  };

  const ACTION_META = {
    approve: { title: 'Approve request', hint: 'Asset status moves to Under Maintenance.', field: 'Technician name (optional — skips straight to In Progress)' },
    reject: { title: 'Reject request', hint: 'The requester will be notified.', field: 'Rejection reason' },
    resolve: { title: 'Resolve request', hint: 'Asset returns to its holder (if allocated) or to Available.', field: 'Resolution notes' },
  };

  return (
    <PageWrapper
      title="Maintenance"
      subtitle="Pending → Approved → In Progress → Resolved, with asset status auto-synced"
      actions={<button className="btn-primary" onClick={() => { setError(''); setShowForm(true); }}>+ Raise Request</button>}
    >
      <div className="space-y-3 mb-4">
        {notice && <Banner type="success" onClose={() => setNotice('')}>{notice}</Banner>}
        {error && !showForm && !action && <Banner type="error" onClose={() => setError('')}>{error}</Banner>}
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        {STATUS_FILTERS.map((f) => (
          <button key={f} className={statusFilter === f ? 'btn-primary !py-1.5' : 'btn-secondary !py-1.5'} onClick={() => setStatusFilter(f)}>
            {f === '' ? 'All' : f.replaceAll('_', ' ')}
          </button>
        ))}
      </div>

      <div className="space-y-3">
        {requests.length === 0 && <div className="card p-10 text-center text-gray-400 text-sm">No maintenance requests</div>}
        {requests.map((m) => (
          <div key={m.id} className="card px-5 py-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-semibold text-gray-900">{m.asset.name}</span>
                  <span className="text-xs text-gray-400 font-mono">{m.asset.assetTag}</span>
                  <StatusBadge value={m.priority} />
                  <StatusBadge value={m.status} />
                </div>
                <p className="text-sm text-gray-700 mt-1.5">{m.issue}</p>
                <div className="text-xs text-gray-500 mt-1.5">
                  Raised by {m.raisedBy.name} · {fmtDateTime(m.createdAt)}
                  {m.technicianName && <span> · Technician: {m.technicianName}</span>}
                  {m.rejectionReason && <span className="text-danger"> · Rejected: {m.rejectionReason}</span>}
                  {m.resolutionNotes && <span className="text-success"> · Resolution: {m.resolutionNotes}</span>}
                </div>
              </div>
              {isManager && (
                <div className="flex gap-1.5 flex-wrap">
                  {m.status === 'PENDING' && (
                    <>
                      <button className="btn-primary !py-1 !px-2.5 text-xs" onClick={() => { setError(''); setActionInput(''); setAction({ req: m, type: 'approve' }); }}>Approve</button>
                      <button className="btn-danger !py-1 !px-2.5 text-xs" onClick={() => { setError(''); setActionInput(''); setAction({ req: m, type: 'reject' }); }}>Reject</button>
                    </>
                  )}
                  {m.status === 'APPROVED' && (
                    <button className="btn-secondary !py-1 !px-2.5 text-xs" onClick={() => { setAction({ req: m, type: 'start' }); }}>Start Work</button>
                  )}
                  {['APPROVED', 'IN_PROGRESS'].includes(m.status) && (
                    <button className="btn-primary !py-1 !px-2.5 text-xs" onClick={() => { setError(''); setActionInput(''); setAction({ req: m, type: 'resolve' }); }}>Resolve</button>
                  )}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Raise request */}
      <Modal open={showForm} onClose={() => setShowForm(false)} title="Raise Maintenance Request">
        {error && <div className="mb-3"><Banner type="error" onClose={() => setError('')}>{error}</Banner></div>}
        <form onSubmit={submit} className="space-y-4">
          <div>
            <label className="label">Asset *</label>
            <select className="input" value={form.assetId} onChange={(e) => setForm({ ...form, assetId: e.target.value })} required>
              <option value="">Select…</option>
              {assets.map((a) => <option key={a.id} value={a.id}>{a.assetTag} — {a.name}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Describe the issue *</label>
            <textarea className="input" rows={3} value={form.issue} onChange={(e) => setForm({ ...form, issue: e.target.value })} required />
          </div>
          <div>
            <label className="label">Priority</label>
            <select className="input" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
              {PRIORITIES.map((p) => <option key={p}>{p}</option>)}
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={() => setShowForm(false)}>Cancel</button>
            <button className="btn-primary">Submit Request</button>
          </div>
        </form>
      </Modal>

      {/* Action modal */}
      <Modal open={!!action && action.type !== 'start'} onClose={() => setAction(null)} title={action ? ACTION_META[action.type]?.title : ''}>
        {error && <div className="mb-3"><Banner type="error" onClose={() => setError('')}>{error}</Banner></div>}
        {action && action.type !== 'start' && (
          <div className="space-y-4">
            <p className="text-sm text-gray-600">{ACTION_META[action.type].hint}</p>
            <div>
              <label className="label">{ACTION_META[action.type].field}</label>
              <input className="input" value={actionInput} onChange={(e) => setActionInput(e.target.value)} />
            </div>
            <div className="flex justify-end gap-2">
              <button className="btn-secondary" onClick={() => setAction(null)}>Cancel</button>
              <button className={action.type === 'reject' ? 'btn-danger' : 'btn-primary'} onClick={doAction}>{ACTION_META[action.type].title}</button>
            </div>
          </div>
        )}
      </Modal>
    </PageWrapper>
  );
}
