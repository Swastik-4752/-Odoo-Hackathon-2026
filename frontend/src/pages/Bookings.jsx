import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import api, { errMsg, errDetails } from '../utils/axiosInstance';
import { useAuth } from '../context/AuthContext';
import PageWrapper from '../components/layout/PageWrapper';
import StatusBadge from '../components/ui/StatusBadge';
import Modal from '../components/ui/Modal';
import Banner from '../components/ui/Banner';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import { fmtDateTime, toLocalInput } from '../utils/format';

export default function Bookings() {
  const { user } = useAuth();
  const [params] = useSearchParams();
  const [bookings, setBookings] = useState([]);
  const [resources, setResources] = useState([]);
  const [resourceFilter, setResourceFilter] = useState('');
  const [mineOnly, setMineOnly] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const [showForm, setShowForm] = useState(params.get('new') === '1');
  const [form, setForm] = useState({ assetId: '', startTime: '', endTime: '', purpose: '' });
  const [conflict, setConflict] = useState(null);
  const [cancelId, setCancelId] = useState(null);
  const [rescheduling, setRescheduling] = useState(null);

  const load = () =>
    api.get('/bookings', { params: { assetId: resourceFilter || undefined, mine: mineOnly || undefined } })
      .then((r) => setBookings(r.data.data))
      .catch((e) => setError(errMsg(e)));

  useEffect(() => { load(); }, [resourceFilter, mineOnly]); // eslint-disable-line
  useEffect(() => {
    api.get('/assets', { params: { bookable: 'true', limit: 100 } }).then((r) => setResources(r.data.data));
  }, []);

  // Group bookings by calendar day for a lightweight agenda view
  const grouped = useMemo(() => {
    const map = new Map();
    for (const b of bookings) {
      const key = new Date(b.startTime).toDateString();
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(b);
    }
    return [...map.entries()].sort((a, b) => new Date(b[1][0].startTime) - new Date(a[1][0].startTime));
  }, [bookings]);

  const submit = async (e) => {
    e.preventDefault();
    setError(''); setConflict(null);
    try {
      const payload = { ...form, startTime: new Date(form.startTime).toISOString(), endTime: new Date(form.endTime).toISOString() };
      let res;
      if (rescheduling) {
        res = await api.put(`/bookings/${rescheduling.id}/reschedule`, { startTime: payload.startTime, endTime: payload.endTime });
      } else {
        res = await api.post('/bookings', payload);
      }
      setNotice(res.data.message);
      setShowForm(false); setRescheduling(null);
      setForm({ assetId: '', startTime: '', endTime: '', purpose: '' });
      load();
    } catch (err) {
      if (err.response?.data?.code === 'BOOKING_CONFLICT') setConflict(errDetails(err).conflict);
      else setError(errMsg(err));
    }
  };

  const cancel = async () => {
    setError('');
    try {
      const res = await api.put(`/bookings/${cancelId}/cancel`);
      setNotice(res.data.message);
      setCancelId(null);
      load();
    } catch (e) {
      setError(errMsg(e));
      setCancelId(null);
    }
  };

  const openReschedule = (b) => {
    setRescheduling(b);
    setForm({ assetId: b.assetId, startTime: toLocalInput(b.startTime), endTime: toLocalInput(b.endTime), purpose: b.purpose || '' });
    setError(''); setConflict(null);
    setShowForm(true);
  };

  const canManage = (b) => ['ADMIN', 'ASSET_MANAGER'].includes(user.role) || b.employeeId === user.id;

  return (
    <PageWrapper
      title="Resource Bookings"
      subtitle="Shared rooms & equipment — overlapping slots are rejected server-side"
      actions={<button className="btn-primary" onClick={() => { setRescheduling(null); setConflict(null); setError(''); setShowForm(true); }}>+ Book Resource</button>}
    >
      <div className="space-y-3 mb-4">
        {notice && <Banner type="success" onClose={() => setNotice('')}>{notice}</Banner>}
        {error && !showForm && <Banner type="error" onClose={() => setError('')}>{error}</Banner>}
      </div>

      <div className="card p-4 mb-4 flex flex-wrap items-center gap-3">
        <select className="input max-w-[260px]" value={resourceFilter} onChange={(e) => setResourceFilter(e.target.value)}>
          <option value="">All resources</option>
          {resources.map((r) => <option key={r.id} value={r.id}>{r.name} — {r.location || ''}</option>)}
        </select>
        <label className="flex items-center gap-2 text-sm text-gray-600">
          <input type="checkbox" checked={mineOnly} onChange={(e) => setMineOnly(e.target.checked)} />
          My bookings only
        </label>
      </div>

      <div className="space-y-4">
        {grouped.length === 0 && <div className="card p-10 text-center text-gray-400 text-sm">No bookings found</div>}
        {grouped.map(([day, items]) => (
          <div key={day} className="card overflow-hidden">
            <div className="px-5 py-2.5 bg-gray-50 border-b border-gray-200 text-xs font-semibold text-gray-600 uppercase tracking-wide">{day}</div>
            <div className="divide-y divide-gray-100">
              {items.sort((a, b) => new Date(a.startTime) - new Date(b.startTime)).map((b) => (
                <div key={b.id} className="px-5 py-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-gray-900">
                      {b.asset.name} <span className="text-gray-400 font-normal text-xs">· {b.asset.location || ''}</span>
                    </div>
                    <div className="text-xs text-gray-500 mt-0.5">
                      {fmtDateTime(b.startTime)} → {fmtDateTime(b.endTime)} · {b.employee.name}
                      {b.purpose && <span className="italic"> · {b.purpose}</span>}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge value={b.status} />
                    {b.status === 'UPCOMING' && canManage(b) && (
                      <>
                        <button className="btn-secondary !py-1 !px-2.5 text-xs" onClick={() => openReschedule(b)}>Reschedule</button>
                        <button className="btn-danger !py-1 !px-2.5 text-xs" onClick={() => setCancelId(b.id)}>Cancel</button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      <Modal open={showForm} onClose={() => { setShowForm(false); setRescheduling(null); }} title={rescheduling ? `Reschedule: ${rescheduling.asset.name}` : 'Book a Resource'}>
        {error && <div className="mb-3"><Banner type="error" onClose={() => setError('')}>{error}</Banner></div>}
        {conflict && (
          <div className="mb-3">
            <Banner type="warning" onClose={() => setConflict(null)}>
              <strong>Slot overlaps an existing booking</strong> by {conflict.bookedBy}: {fmtDateTime(conflict.startTime)} → {fmtDateTime(conflict.endTime)}. Pick a non-overlapping window.
            </Banner>
          </div>
        )}
        <form onSubmit={submit} className="space-y-4">
          {!rescheduling && (
            <div>
              <label className="label">Resource *</label>
              <select className="input" value={form.assetId} onChange={(e) => setForm({ ...form, assetId: e.target.value })} required>
                <option value="">Select…</option>
                {resources.map((r) => <option key={r.id} value={r.id}>{r.name} — {r.location || ''}</option>)}
              </select>
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Start *</label>
              <input className="input" type="datetime-local" value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} required />
            </div>
            <div>
              <label className="label">End *</label>
              <input className="input" type="datetime-local" value={form.endTime} onChange={(e) => setForm({ ...form, endTime: e.target.value })} required />
            </div>
          </div>
          {!rescheduling && (
            <div>
              <label className="label">Purpose</label>
              <input className="input" value={form.purpose} onChange={(e) => setForm({ ...form, purpose: e.target.value })} placeholder="Team meeting, client demo…" />
            </div>
          )}
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={() => { setShowForm(false); setRescheduling(null); }}>Cancel</button>
            <button className="btn-primary">{rescheduling ? 'Reschedule' : 'Book Slot'}</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!cancelId}
        onClose={() => setCancelId(null)}
        onConfirm={cancel}
        title="Cancel booking?"
        message="The slot will be freed for others to book."
        confirmLabel="Cancel booking"
        danger
      />
    </PageWrapper>
  );
}
