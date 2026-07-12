import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errMsg } from '../utils/axiosInstance';
import { useAuth } from '../context/AuthContext';
import PageWrapper from '../components/layout/PageWrapper';
import StatusBadge from '../components/ui/StatusBadge';
import Modal from '../components/ui/Modal';
import Banner from '../components/ui/Banner';
import { fmtDate } from '../utils/format';

export default function Audits() {
  const { user } = useAuth();
  const [cycles, setCycles] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: '', departmentId: '', location: '', startDate: '', endDate: '', auditorIds: [] });

  const canCreate = ['ADMIN', 'ASSET_MANAGER'].includes(user.role);

  const load = () => api.get('/audits').then((r) => setCycles(r.data.data)).catch((e) => setError(errMsg(e)));
  useEffect(() => {
    load();
    api.get('/departments').then((r) => setDepartments(r.data.data));
    if (canCreate) api.get('/employees').then((r) => setEmployees(r.data.data.filter((e) => e.isActive)));
  }, [canCreate]); // eslint-disable-line

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const res = await api.post('/audits', { ...form, departmentId: form.departmentId || null, location: form.location || null });
      setNotice(res.data.message);
      setShowForm(false);
      setForm({ name: '', departmentId: '', location: '', startDate: '', endDate: '', auditorIds: [] });
      load();
    } catch (err) { setError(errMsg(err)); }
  };

  const toggleAuditor = (id) =>
    setForm((f) => ({ ...f, auditorIds: f.auditorIds.includes(id) ? f.auditorIds.filter((x) => x !== id) : [...f.auditorIds, id] }));

  return (
    <PageWrapper
      title="Asset Audits"
      subtitle="Physical verification cycles with discrepancy reporting"
      actions={canCreate && <button className="btn-primary" onClick={() => { setError(''); setShowForm(true); }}>+ New Audit Cycle</button>}
    >
      <div className="space-y-3 mb-4">
        {notice && <Banner type="success" onClose={() => setNotice('')}>{notice}</Banner>}
        {error && !showForm && <Banner type="error" onClose={() => setError('')}>{error}</Banner>}
      </div>

      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
        {cycles.length === 0 && <div className="card p-10 text-center text-gray-400 text-sm md:col-span-3">No audit cycles yet</div>}
        {cycles.map((c) => (
          <Link key={c.id} to={`/audits/${c.id}`} className="card p-5 hover:shadow-md transition-shadow block">
            <div className="flex items-start justify-between gap-2 mb-2">
              <h3 className="text-sm font-semibold text-gray-900">{c.name}</h3>
              <StatusBadge value={c.status} />
            </div>
            <div className="text-xs text-gray-500 space-y-1">
              <div>Scope: {c.scope}</div>
              <div>{fmtDate(c.startDate)} → {fmtDate(c.endDate)}</div>
              <div>{c._count.items} assets · Auditors: {c.assignments.map((a) => a.auditor.name).join(', ')}</div>
            </div>
          </Link>
        ))}
      </div>

      <Modal open={showForm} onClose={() => setShowForm(false)} title="Create Audit Cycle" wide>
        {error && <div className="mb-3"><Banner type="error" onClose={() => setError('')}>{error}</Banner></div>}
        <form onSubmit={submit} className="grid sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2"><label className="label">Cycle name *</label><input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required placeholder="Q3 FY26 IT Asset Audit" /></div>
          <div>
            <label className="label">Department scope</label>
            <select className="input" value={form.departmentId} onChange={(e) => setForm({ ...form, departmentId: e.target.value })}>
              <option value="">All departments</option>
              {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </div>
          <div><label className="label">Location scope (optional)</label><input className="input" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder="HQ — Floor 2" /></div>
          <div><label className="label">Start date *</label><input className="input" type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} required /></div>
          <div><label className="label">End date *</label><input className="input" type="date" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} required /></div>
          <div className="sm:col-span-2">
            <label className="label">Assign auditors * ({form.auditorIds.length} selected)</label>
            <div className="border border-gray-200 rounded-lg max-h-40 overflow-y-auto divide-y divide-gray-100">
              {employees.map((e) => (
                <label key={e.id} className="flex items-center gap-2 px-3 py-2 text-sm hover:bg-gray-50 cursor-pointer">
                  <input type="checkbox" checked={form.auditorIds.includes(e.id)} onChange={() => toggleAuditor(e.id)} />
                  {e.name} <span className="text-xs text-gray-400">({e.role.replaceAll('_', ' ').toLowerCase()})</span>
                </label>
              ))}
            </div>
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={() => setShowForm(false)}>Cancel</button>
            <button className="btn-primary" disabled={!form.auditorIds.length}>Open Cycle</button>
          </div>
        </form>
      </Modal>
    </PageWrapper>
  );
}
