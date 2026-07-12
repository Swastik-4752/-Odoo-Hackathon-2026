import { useEffect, useState, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api, { errMsg } from '../utils/axiosInstance';
import { useAuth } from '../context/AuthContext';
import PageWrapper from '../components/layout/PageWrapper';
import StatusBadge from '../components/ui/StatusBadge';
import Modal from '../components/ui/Modal';
import Banner from '../components/ui/Banner';
import { fmtMoney } from '../utils/format';

const STATUSES = ['AVAILABLE', 'ALLOCATED', 'RESERVED', 'UNDER_MAINTENANCE', 'LOST', 'RETIRED', 'DISPOSED'];
const CONDITIONS = ['EXCELLENT', 'GOOD', 'FAIR', 'POOR'];

const EMPTY = { name: '', categoryId: '', serialNumber: '', departmentId: '', condition: 'GOOD', location: '', acquisitionDate: '', acquisitionCost: '', isBookable: false, photoUrl: '' };

export default function Assets() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const [result, setResult] = useState({ data: [], total: 0, page: 1, pages: 1 });
  const [categories, setCategories] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [search, setSearch] = useState(params.get('search') || '');
  const [showForm, setShowForm] = useState(params.get('register') === '1');
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const isManager = ['ADMIN', 'ASSET_MANAGER'].includes(user.role);
  const page = parseInt(params.get('page')) || 1;
  const status = params.get('status') || '';
  const categoryId = params.get('categoryId') || '';

  const load = useCallback(() => {
    api.get('/assets', { params: { page, limit: 15, status: status || undefined, categoryId: categoryId || undefined, search: params.get('search') || undefined } })
      .then((res) => setResult(res.data))
      .catch((e) => setError(errMsg(e)));
  }, [page, status, categoryId, params]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    api.get('/categories').then((r) => setCategories(r.data.data));
    api.get('/departments').then((r) => setDepartments(r.data.data)).catch(() => {});
  }, []);

  const setParam = (k, v) => {
    const p = new URLSearchParams(params);
    v ? p.set(k, v) : p.delete(k);
    if (k !== 'page') p.delete('page');
    setParams(p);
  };

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const res = await api.post('/assets', { ...form, acquisitionCost: form.acquisitionCost || null });
      setNotice(res.data.message);
      setShowForm(false);
      setForm(EMPTY);
      load();
    } catch (err) {
      setError(errMsg(err));
    }
  };

  return (
    <PageWrapper
      title="Asset Directory"
      subtitle={`${result.total} assets registered`}
      actions={isManager && <button className="btn-primary" onClick={() => setShowForm(true)}>+ Register Asset</button>}
    >
      <div className="space-y-3 mb-4">
        {notice && <Banner type="success" onClose={() => setNotice('')}>{notice}</Banner>}
        {error && !showForm && <Banner type="error" onClose={() => setError('')}>{error}</Banner>}
      </div>

      <div className="card p-4 mb-4 flex flex-wrap gap-3">
        <form className="flex-1 min-w-[220px] flex gap-2" onSubmit={(e) => { e.preventDefault(); setParam('search', search); }}>
          <input className="input" placeholder="Search name, tag, serial, QR code, location…" value={search} onChange={(e) => setSearch(e.target.value)} />
          <button className="btn-secondary">Search</button>
        </form>
        <select className="input max-w-[200px]" value={status} onChange={(e) => setParam('status', e.target.value)}>
          <option value="">All statuses</option>
          {STATUSES.map((s) => <option key={s} value={s}>{s.replaceAll('_', ' ')}</option>)}
        </select>
        <select className="input max-w-[200px]" value={categoryId} onChange={(e) => setParam('categoryId', e.target.value)}>
          <option value="">All categories</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full min-w-[760px]">
          <thead className="bg-gray-50 border-b border-gray-200">
            <tr>
              <th className="th">Tag</th><th className="th">Name</th><th className="th">Category</th>
              <th className="th">Status</th><th className="th">Condition</th><th className="th">Holder</th>
              <th className="th">Location</th><th className="th">Cost</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {result.data.map((a) => (
              <tr key={a.id} className="hover:bg-gray-50">
                <td className="td font-mono text-xs">
                  {a.assetTag}
                  {a.qrCode && <div className="text-[10px] text-gray-400">{a.qrCode}</div>}
                </td>
                <td className="td">
                  <Link to={`/assets/${a.id}`} className="font-medium text-primary hover:underline">{a.name}</Link>
                  {a.isBookable && <span className="ml-1.5 text-[10px] bg-info-light text-info rounded px-1.5 py-0.5">BOOKABLE</span>}
                </td>
                <td className="td">{a.category?.name}</td>
                <td className="td"><StatusBadge value={a.status} /></td>
                <td className="td"><StatusBadge value={a.condition} /></td>
                <td className="td">{a.allocations?.[0]?.employee?.name || '—'}</td>
                <td className="td">{a.location || '—'}</td>
                <td className="td">{fmtMoney(a.acquisitionCost)}</td>
              </tr>
            ))}
            {result.data.length === 0 && (
              <tr><td className="td text-center text-gray-400 py-10" colSpan={8}>No assets match these filters</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {result.pages > 1 && (
        <div className="flex items-center justify-between mt-4">
          <span className="text-sm text-gray-500">Page {result.page} of {result.pages}</span>
          <div className="flex gap-2">
            <button className="btn-secondary" disabled={page <= 1} onClick={() => setParam('page', page - 1)}>← Prev</button>
            <button className="btn-secondary" disabled={page >= result.pages} onClick={() => setParam('page', page + 1)}>Next →</button>
          </div>
        </div>
      )}

      <Modal open={showForm} onClose={() => setShowForm(false)} title="Register New Asset" wide>
        {error && <div className="mb-3"><Banner type="error" onClose={() => setError('')}>{error}</Banner></div>}
        <form onSubmit={submit} className="grid sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="label">Asset name *</label>
            <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          </div>
          <div>
            <label className="label">Category *</label>
            <select className="input" value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })} required>
              <option value="">Select…</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Serial number</label>
            <input className="input" value={form.serialNumber} onChange={(e) => setForm({ ...form, serialNumber: e.target.value })} />
          </div>
          <div>
            <label className="label">Department</label>
            <select className="input" value={form.departmentId} onChange={(e) => setForm({ ...form, departmentId: e.target.value })}>
              <option value="">None</option>
              {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Condition</label>
            <select className="input" value={form.condition} onChange={(e) => setForm({ ...form, condition: e.target.value })}>
              {CONDITIONS.map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Location</label>
            <input className="input" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder="HQ — Floor 2" />
          </div>
          <div>
            <label className="label">Acquisition date</label>
            <input className="input" type="date" value={form.acquisitionDate} onChange={(e) => setForm({ ...form, acquisitionDate: e.target.value })} />
          </div>
          <div>
            <label className="label">Acquisition cost (₹)</label>
            <input className="input" type="number" min="0" step="0.01" value={form.acquisitionCost} onChange={(e) => setForm({ ...form, acquisitionCost: e.target.value })} />
          </div>
          <div className="sm:col-span-2">
            <label className="label">Photo / document URL</label>
            <input className="input" value={form.photoUrl} onChange={(e) => setForm({ ...form, photoUrl: e.target.value })} placeholder="https://…" />
          </div>
          <label className="flex items-center gap-2 text-sm text-gray-700">
            <input type="checkbox" checked={form.isBookable} onChange={(e) => setForm({ ...form, isBookable: e.target.checked })} />
            Shared / bookable resource
          </label>
          <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
            <button type="button" className="btn-secondary" onClick={() => setShowForm(false)}>Cancel</button>
            <button className="btn-primary">Register (tag auto-generated)</button>
          </div>
        </form>
      </Modal>
    </PageWrapper>
  );
}
