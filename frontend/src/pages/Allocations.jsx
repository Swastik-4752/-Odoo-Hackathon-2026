import { useEffect, useState } from 'react';
import api, { errMsg, errDetails } from '../utils/axiosInstance';
import { useAuth } from '../context/AuthContext';
import PageWrapper from '../components/layout/PageWrapper';
import StatusBadge from '../components/ui/StatusBadge';
import Modal from '../components/ui/Modal';
import Banner from '../components/ui/Banner';
import { fmtDate } from '../utils/format';

const CONDITIONS = ['EXCELLENT', 'GOOD', 'FAIR', 'POOR'];

export default function Allocations() {
  const { user } = useAuth();
  const [allocations, setAllocations] = useState([]);
  const [assets, setAssets] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [filter, setFilter] = useState('ACTIVE');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  // allocate modal
  const [showAllocate, setShowAllocate] = useState(false);
  const [form, setForm] = useState({ assetId: '', employeeId: '', expectedReturn: '' });
  const [conflict, setConflict] = useState(null); // { currentHolder, allocationId }
  // return modal
  const [returning, setReturning] = useState(null);
  const [returnForm, setReturnForm] = useState({ conditionOnReturn: 'GOOD', notes: '' });
  // transfer modal (from conflict)
  const [transferTarget, setTransferTarget] = useState('');
  const [transferReason, setTransferReason] = useState('');

  const canAllocate = ['ADMIN', 'ASSET_MANAGER', 'DEPARTMENT_HEAD'].includes(user.role);
  const canReturn = ['ADMIN', 'ASSET_MANAGER'].includes(user.role);

  const load = () => {
    api.get('/allocations', { params: { status: filter || undefined } }).then((r) => setAllocations(r.data.data)).catch((e) => setError(errMsg(e)));
  };
  useEffect(() => { load(); }, [filter]); // eslint-disable-line

  useEffect(() => {
    if (!canAllocate) return;
    // Load ALL assets (not just available) so the conflict flow can be demonstrated.
    api.get('/assets', { params: { limit: 100 } }).then((r) => setAssets(r.data.data));
    api.get('/employees').then((r) => setEmployees(r.data.data.filter((e) => e.isActive)));
  }, [canAllocate]);

  const submitAllocate = async (e) => {
    e.preventDefault();
    setError(''); setConflict(null);
    try {
      const res = await api.post('/allocations', { ...form, expectedReturn: form.expectedReturn || null });
      setNotice(res.data.message);
      setShowAllocate(false);
      setForm({ assetId: '', employeeId: '', expectedReturn: '' });
      load();
    } catch (err) {
      const details = errDetails(err);
      if (err.response?.data?.code === 'ASSET_CONFLICT') {
        setConflict(details); // show current holder + offer transfer
      } else {
        setError(errMsg(err));
      }
    }
  };

  const submitTransfer = async () => {
    setError('');
    try {
      const res = await api.post('/transfers', {
        allocationId: conflict.allocationId,
        targetEmployeeId: form.employeeId || transferTarget,
        reason: transferReason || 'Requested from allocation conflict',
      });
      setNotice(res.data.message);
      setConflict(null);
      setShowAllocate(false);
    } catch (err) {
      setError(errMsg(err));
    }
  };

  const requestReturn = async (a) => {
    setError('');
    try {
      const res = await api.post(`/allocations/${a.id}/request-return`, {});
      setNotice(res.data.message);
      load();
    } catch (err) {
      setError(errMsg(err));
    }
  };

  const submitReturn = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const res = await api.post(`/allocations/${returning.id}/return`, returnForm);
      setNotice(res.data.message);
      setReturning(null);
      load();
    } catch (err) {
      setError(errMsg(err));
    }
  };

  return (
    <PageWrapper
      title={user.role === 'EMPLOYEE' ? 'My Assets' : 'Asset Allocations'}
      subtitle="Active holdings, returns and overdue tracking"
      actions={canAllocate && <button className="btn-primary" onClick={() => { setConflict(null); setError(''); setShowAllocate(true); }}>+ Allocate Asset</button>}
    >
      <div className="space-y-3 mb-4">
        {notice && <Banner type="success" onClose={() => setNotice('')}>{notice}</Banner>}
        {error && !showAllocate && !returning && <Banner type="error" onClose={() => setError('')}>{error}</Banner>}
      </div>

      <div className="mb-4 flex gap-2">
        {['ACTIVE', 'RETURNED', ''].map((f) => (
          <button key={f} className={filter === f ? 'btn-primary !py-1.5' : 'btn-secondary !py-1.5'} onClick={() => setFilter(f)}>
            {f === '' ? 'All' : f === 'ACTIVE' ? 'Active' : 'Returned'}
          </button>
        ))}
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full min-w-[720px]">
          <thead className="bg-gray-50 border-b border-gray-200">
            <tr>
              <th className="th">Asset</th><th className="th">Holder</th><th className="th">Department</th>
              <th className="th">Allocated</th><th className="th">Expected Return</th><th className="th">Status</th>
              <th className="th"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {allocations.map((a) => (
              <tr key={a.id} className={`hover:bg-gray-50 ${a.isOverdue ? 'bg-danger-light/40' : ''}`}>
                <td className="td">
                  <span className="font-medium">{a.asset.name}</span>
                  <span className="text-gray-400 text-xs ml-1.5 font-mono">{a.asset.assetTag}</span>
                </td>
                <td className="td">{a.employee.name}</td>
                <td className="td">{a.department?.name || '—'}</td>
                <td className="td">{fmtDate(a.allocatedAt)}</td>
                <td className="td">
                  {fmtDate(a.expectedReturn)}
                  {a.isOverdue && <span className="ml-2 text-xs font-semibold text-danger">OVERDUE</span>}
                </td>
                <td className="td">
                  <StatusBadge value={a.status} />
                  {a.status === 'ACTIVE' && a.returnRequested && (
                    <span className="ml-1.5 text-[10px] bg-info-light text-info rounded px-1.5 py-0.5 whitespace-nowrap">RETURN REQUESTED</span>
                  )}
                </td>
                <td className="td text-right whitespace-nowrap">
                  {canReturn && a.status === 'ACTIVE' && (
                    <button className="btn-secondary !py-1 !px-2.5 text-xs" onClick={() => { setError(''); setReturning(a); }}>Mark Returned</button>
                  )}
                  {!canReturn && a.status === 'ACTIVE' && a.employee.id === user.id && !a.returnRequested && (
                    <button className="btn-secondary !py-1 !px-2.5 text-xs" onClick={() => requestReturn(a)}>Request Return</button>
                  )}
                </td>
              </tr>
            ))}
            {allocations.length === 0 && <tr><td colSpan={7} className="td text-center text-gray-400 py-10">No allocations</td></tr>}
          </tbody>
        </table>
      </div>

      {/* Allocate modal */}
      <Modal open={showAllocate} onClose={() => setShowAllocate(false)} title="Allocate Asset">
        {error && <div className="mb-3"><Banner type="error" onClose={() => setError('')}>{error}</Banner></div>}
        {conflict ? (
          <div>
            <Banner type="warning">
              <strong>Asset already allocated.</strong> Current holder: {conflict.currentHolder?.name} ({conflict.currentHolder?.email}).
              You can raise a transfer request instead — it re-allocates once approved.
            </Banner>
            <div className="mt-4 space-y-3">
              <div>
                <label className="label">Transfer to</label>
                <select className="input" value={form.employeeId || transferTarget} onChange={(e) => setTransferTarget(e.target.value) || setForm({ ...form, employeeId: e.target.value })}>
                  <option value="">Select employee…</option>
                  {employees.filter((e) => e.id !== conflict.currentHolder?.id).map((e) => <option key={e.id} value={e.id}>{e.name} — {e.department?.name || 'No dept'}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Reason</label>
                <input className="input" value={transferReason} onChange={(e) => setTransferReason(e.target.value)} placeholder="Why transfer this asset?" />
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button className="btn-secondary" onClick={() => setConflict(null)}>← Back</button>
                <button className="btn-primary" disabled={!(form.employeeId || transferTarget)} onClick={submitTransfer}>Request Transfer</button>
              </div>
            </div>
          </div>
        ) : (
          <form onSubmit={submitAllocate} className="space-y-4">
            <div>
              <label className="label">Asset *</label>
              <select className="input" value={form.assetId} onChange={(e) => setForm({ ...form, assetId: e.target.value })} required>
                <option value="">Select asset…</option>
                {assets.map((a) => (
                  <option key={a.id} value={a.id}>{a.assetTag} — {a.name} ({a.status.replaceAll('_', ' ')})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Allocate to *</label>
              <select className="input" value={form.employeeId} onChange={(e) => setForm({ ...form, employeeId: e.target.value })} required>
                <option value="">Select employee…</option>
                {employees.map((e) => <option key={e.id} value={e.id}>{e.name} — {e.department?.name || 'No dept'}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Expected return (optional)</label>
              <input className="input" type="date" value={form.expectedReturn} onChange={(e) => setForm({ ...form, expectedReturn: e.target.value })} />
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" className="btn-secondary" onClick={() => setShowAllocate(false)}>Cancel</button>
              <button className="btn-primary">Allocate</button>
            </div>
          </form>
        )}
      </Modal>

      {/* Return modal */}
      <Modal open={!!returning} onClose={() => setReturning(null)} title={`Return: ${returning?.asset?.name}`}>
        {error && <div className="mb-3"><Banner type="error" onClose={() => setError('')}>{error}</Banner></div>}
        <form onSubmit={submitReturn} className="space-y-4">
          <div>
            <label className="label">Condition on check-in *</label>
            <select className="input" value={returnForm.conditionOnReturn} onChange={(e) => setReturnForm({ ...returnForm, conditionOnReturn: e.target.value })}>
              {CONDITIONS.map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Check-in notes</label>
            <textarea className="input" rows={3} value={returnForm.notes} onChange={(e) => setReturnForm({ ...returnForm, notes: e.target.value })} placeholder="Scratches, missing charger, etc." />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={() => setReturning(null)}>Cancel</button>
            <button className="btn-primary">Confirm Return</button>
          </div>
        </form>
      </Modal>
    </PageWrapper>
  );
}
