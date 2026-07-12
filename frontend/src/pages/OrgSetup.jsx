import { useEffect, useState } from 'react';
import api, { errMsg } from '../utils/axiosInstance';
import { useAuth } from '../context/AuthContext';
import PageWrapper from '../components/layout/PageWrapper';
import StatusBadge from '../components/ui/StatusBadge';
import Modal from '../components/ui/Modal';
import Banner from '../components/ui/Banner';

const TABS = ['Departments', 'Asset Categories', 'Employee Directory'];

export default function OrgSetup() {
  const { user } = useAuth();
  const [tab, setTab] = useState(0);
  const [departments, setDepartments] = useState([]);
  const [categories, setCategories] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const [deptModal, setDeptModal] = useState(null); // null | {} | dept
  const [catModal, setCatModal] = useState(null);
  const [deptForm, setDeptForm] = useState({});
  const [catForm, setCatForm] = useState({});

  const loadAll = () => {
    api.get('/departments').then((r) => setDepartments(r.data.data));
    api.get('/categories').then((r) => setCategories(r.data.data));
    api.get('/employees').then((r) => setEmployees(r.data.data));
  };
  useEffect(() => { loadAll(); }, []);

  const saveDept = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const body = { name: deptForm.name, code: deptForm.code, parentId: deptForm.parentId || null, headId: deptForm.headId || null };
      const res = deptForm.id
        ? await api.put(`/departments/${deptForm.id}`, { ...body, isActive: deptForm.isActive })
        : await api.post('/departments', body);
      setNotice(res.data.message);
      setDeptModal(null);
      loadAll();
    } catch (err) { setError(errMsg(err)); }
  };

  const saveCat = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const body = { name: catForm.name, description: catForm.description || null };
      const res = catForm.id
        ? await api.put(`/categories/${catForm.id}`, { ...body, isActive: catForm.isActive })
        : await api.post('/categories', body);
      setNotice(res.data.message);
      setCatModal(null);
      loadAll();
    } catch (err) { setError(errMsg(err)); }
  };

  const changeRole = async (emp, role) => {
    setError('');
    try {
      const res = await api.put(`/employees/${emp.id}/role`, { role });
      setNotice(res.data.message);
      loadAll();
    } catch (err) { setError(errMsg(err)); }
  };

  const toggleEmployee = async (emp) => {
    setError('');
    try {
      const res = await api.put(`/employees/${emp.id}`, { isActive: !emp.isActive });
      setNotice(res.data.message);
      loadAll();
    } catch (err) { setError(errMsg(err)); }
  };

  const setEmpDept = async (emp, departmentId) => {
    setError('');
    try {
      const res = await api.put(`/employees/${emp.id}`, { departmentId: departmentId || null });
      setNotice(res.data.message);
      loadAll();
    } catch (err) { setError(errMsg(err)); }
  };

  return (
    <PageWrapper title="Organization Setup" subtitle="Departments, categories and the employee directory — Admin only">
      <div className="space-y-3 mb-4">
        {notice && <Banner type="success" onClose={() => setNotice('')}>{notice}</Banner>}
        {error && !deptModal && !catModal && <Banner type="error" onClose={() => setError('')}>{error}</Banner>}
      </div>

      <div className="flex gap-1 mb-5 border-b border-gray-200">
        {TABS.map((t, i) => (
          <button
            key={t}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors ${tab === i ? 'border-primary text-primary' : 'border-transparent text-gray-500 hover:text-gray-800'}`}
            onClick={() => setTab(i)}
          >
            {t}
          </button>
        ))}
      </div>

      {/* Tab A — Departments */}
      {tab === 0 && (
        <>
          <div className="flex justify-end mb-3">
            <button className="btn-primary" onClick={() => { setDeptForm({}); setError(''); setDeptModal(true); }}>+ New Department</button>
          </div>
          <div className="card overflow-x-auto">
            <table className="w-full min-w-[640px]">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr><th className="th">Name</th><th className="th">Code</th><th className="th">Parent</th><th className="th">Head</th><th className="th">Members</th><th className="th">Assets</th><th className="th">Status</th><th className="th"></th></tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {departments.map((d) => (
                  <tr key={d.id} className="hover:bg-gray-50">
                    <td className="td font-medium">{d.name}</td>
                    <td className="td font-mono text-xs">{d.code}</td>
                    <td className="td">{d.parent?.name || '—'}</td>
                    <td className="td">{d.head?.name || '—'}</td>
                    <td className="td">{d._count.employees}</td>
                    <td className="td">{d._count.assets}</td>
                    <td className="td"><StatusBadge value={d.isActive ? 'ACTIVE' : 'CANCELLED'} /></td>
                    <td className="td text-right">
                      <button className="btn-secondary !py-1 !px-2.5 text-xs" onClick={() => { setDeptForm({ id: d.id, name: d.name, code: d.code, parentId: d.parentId || '', headId: d.headId || '', isActive: d.isActive }); setError(''); setDeptModal(true); }}>Edit</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* Tab B — Categories */}
      {tab === 1 && (
        <>
          <div className="flex justify-end mb-3">
            <button className="btn-primary" onClick={() => { setCatForm({}); setError(''); setCatModal(true); }}>+ New Category</button>
          </div>
          <div className="card overflow-x-auto">
            <table className="w-full min-w-[560px]">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr><th className="th">Name</th><th className="th">Description</th><th className="th">Custom fields</th><th className="th">Assets</th><th className="th">Status</th><th className="th"></th></tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {categories.map((c) => (
                  <tr key={c.id} className="hover:bg-gray-50">
                    <td className="td font-medium">{c.name}</td>
                    <td className="td">{c.description || '—'}</td>
                    <td className="td text-xs text-gray-500">{c.customFields ? Object.keys(c.customFields).join(', ') : '—'}</td>
                    <td className="td">{c._count.assets}</td>
                    <td className="td"><StatusBadge value={c.isActive ? 'ACTIVE' : 'CANCELLED'} /></td>
                    <td className="td text-right">
                      <button className="btn-secondary !py-1 !px-2.5 text-xs" onClick={() => { setCatForm({ id: c.id, name: c.name, description: c.description || '', isActive: c.isActive }); setError(''); setCatModal(true); }}>Edit</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* Tab C — Employees */}
      {tab === 2 && (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[720px]">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr><th className="th">Name</th><th className="th">Email</th><th className="th">Department</th><th className="th">Role (promote here)</th><th className="th">Status</th><th className="th"></th></tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {employees.map((emp) => (
                <tr key={emp.id} className="hover:bg-gray-50">
                  <td className="td font-medium">{emp.name}</td>
                  <td className="td">{emp.email}</td>
                  <td className="td">
                    {emp.role === 'ADMIN' ? (emp.department?.name || '—') : (
                      <select className="input !py-1 !text-xs max-w-[180px]" value={emp.department?.id || ''} onChange={(e) => setEmpDept(emp, e.target.value)}>
                        <option value="">No department</option>
                        {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                      </select>
                    )}
                  </td>
                  <td className="td">
                    {emp.role === 'ADMIN' || emp.id === user.id ? (
                      <StatusBadge value={emp.role} />
                    ) : (
                      <select className="input !py-1 !text-xs max-w-[180px]" value={emp.role} onChange={(e) => changeRole(emp, e.target.value)}>
                        <option value="EMPLOYEE">Employee</option>
                        <option value="DEPARTMENT_HEAD">Department Head</option>
                        <option value="ASSET_MANAGER">Asset Manager</option>
                      </select>
                    )}
                  </td>
                  <td className="td"><StatusBadge value={emp.isActive ? 'ACTIVE' : 'CANCELLED'} /></td>
                  <td className="td text-right">
                    {emp.role !== 'ADMIN' && (
                      <button className={`!py-1 !px-2.5 text-xs ${emp.isActive ? 'btn-danger' : 'btn-primary'}`} onClick={() => toggleEmployee(emp)}>
                        {emp.isActive ? 'Deactivate' : 'Activate'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Department modal */}
      <Modal open={!!deptModal} onClose={() => setDeptModal(null)} title={deptForm.id ? 'Edit Department' : 'New Department'}>
        {error && <div className="mb-3"><Banner type="error" onClose={() => setError('')}>{error}</Banner></div>}
        <form onSubmit={saveDept} className="space-y-4">
          <div><label className="label">Name *</label><input className="input" value={deptForm.name || ''} onChange={(e) => setDeptForm({ ...deptForm, name: e.target.value })} required /></div>
          <div><label className="label">Code *</label><input className="input" value={deptForm.code || ''} onChange={(e) => setDeptForm({ ...deptForm, code: e.target.value })} required placeholder="IT" /></div>
          <div>
            <label className="label">Parent department</label>
            <select className="input" value={deptForm.parentId || ''} onChange={(e) => setDeptForm({ ...deptForm, parentId: e.target.value })}>
              <option value="">None (top-level)</option>
              {departments.filter((d) => d.id !== deptForm.id).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Department head</label>
            <select className="input" value={deptForm.headId || ''} onChange={(e) => setDeptForm({ ...deptForm, headId: e.target.value })}>
              <option value="">Unassigned</option>
              {employees.filter((e) => e.role !== 'ADMIN').map((e) => <option key={e.id} value={e.id}>{e.name} ({e.role.replaceAll('_', ' ').toLowerCase()})</option>)}
            </select>
            <p className="text-xs text-gray-400 mt-1">Assigning a head auto-promotes an Employee to Department Head.</p>
          </div>
          {deptForm.id && (
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={deptForm.isActive} onChange={(e) => setDeptForm({ ...deptForm, isActive: e.target.checked })} />
              Active
            </label>
          )}
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={() => setDeptModal(null)}>Cancel</button>
            <button className="btn-primary">Save</button>
          </div>
        </form>
      </Modal>

      {/* Category modal */}
      <Modal open={!!catModal} onClose={() => setCatModal(null)} title={catForm.id ? 'Edit Category' : 'New Category'}>
        {error && <div className="mb-3"><Banner type="error" onClose={() => setError('')}>{error}</Banner></div>}
        <form onSubmit={saveCat} className="space-y-4">
          <div><label className="label">Name *</label><input className="input" value={catForm.name || ''} onChange={(e) => setCatForm({ ...catForm, name: e.target.value })} required /></div>
          <div><label className="label">Description</label><input className="input" value={catForm.description || ''} onChange={(e) => setCatForm({ ...catForm, description: e.target.value })} /></div>
          {catForm.id && (
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={catForm.isActive} onChange={(e) => setCatForm({ ...catForm, isActive: e.target.checked })} />
              Active
            </label>
          )}
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={() => setCatModal(null)}>Cancel</button>
            <button className="btn-primary">Save</button>
          </div>
        </form>
      </Modal>
    </PageWrapper>
  );
}
