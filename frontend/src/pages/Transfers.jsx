import { useEffect, useState } from 'react';
import api, { errMsg } from '../utils/axiosInstance';
import { useAuth } from '../context/AuthContext';
import PageWrapper from '../components/layout/PageWrapper';
import StatusBadge from '../components/ui/StatusBadge';
import Banner from '../components/ui/Banner';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import { fmtDateTime } from '../utils/format';

export default function Transfers() {
  const { user } = useAuth();
  const [transfers, setTransfers] = useState([]);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [confirm, setConfirm] = useState(null); // { id, action }

  const canDecide = ['ADMIN', 'ASSET_MANAGER', 'DEPARTMENT_HEAD'].includes(user.role);

  const load = () => api.get('/transfers').then((r) => setTransfers(r.data.data)).catch((e) => setError(errMsg(e)));
  useEffect(() => { load(); }, []);

  const decide = async () => {
    setError('');
    try {
      const res = await api.put(`/transfers/${confirm.id}/${confirm.action}`);
      setNotice(res.data.message);
      setConfirm(null);
      load();
    } catch (e) {
      setError(errMsg(e));
      setConfirm(null);
    }
  };

  return (
    <PageWrapper title="Transfer Requests" subtitle="Requested → Approved → Re-allocated, with history preserved">
      <div className="space-y-3 mb-4">
        {notice && <Banner type="success" onClose={() => setNotice('')}>{notice}</Banner>}
        {error && <Banner type="error" onClose={() => setError('')}>{error}</Banner>}
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full min-w-[720px]">
          <thead className="bg-gray-50 border-b border-gray-200">
            <tr>
              <th className="th">Asset</th><th className="th">Requested by</th><th className="th">Transfer to</th>
              <th className="th">Reason</th><th className="th">Requested at</th><th className="th">Status</th>
              {canDecide && <th className="th"></th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {transfers.map((t) => (
              <tr key={t.id} className="hover:bg-gray-50">
                <td className="td">
                  <span className="font-medium">{t.allocation.asset.name}</span>
                  <span className="text-gray-400 text-xs ml-1.5 font-mono">{t.allocation.asset.assetTag}</span>
                </td>
                <td className="td">{t.requester.name}</td>
                <td className="td">{t.targetEmployee.name}</td>
                <td className="td max-w-[220px] truncate" title={t.reason}>{t.reason || '—'}</td>
                <td className="td">{fmtDateTime(t.createdAt)}</td>
                <td className="td"><StatusBadge value={t.status} /></td>
                {canDecide && (
                  <td className="td text-right whitespace-nowrap">
                    {t.status === 'REQUESTED' && (
                      <>
                        <button className="btn-primary !py-1 !px-2.5 text-xs mr-1.5" onClick={() => setConfirm({ id: t.id, action: 'approve' })}>Approve</button>
                        <button className="btn-danger !py-1 !px-2.5 text-xs" onClick={() => setConfirm({ id: t.id, action: 'reject' })}>Reject</button>
                      </>
                    )}
                  </td>
                )}
              </tr>
            ))}
            {transfers.length === 0 && <tr><td colSpan={7} className="td text-center text-gray-400 py-10">No transfer requests</td></tr>}
          </tbody>
        </table>
      </div>

      <ConfirmDialog
        open={!!confirm}
        onClose={() => setConfirm(null)}
        onConfirm={decide}
        title={confirm?.action === 'approve' ? 'Approve transfer?' : 'Reject transfer?'}
        message={confirm?.action === 'approve'
          ? 'The current allocation will be closed and the asset re-allocated to the target employee. History is preserved.'
          : 'The requester will be notified that the transfer was rejected.'}
        confirmLabel={confirm?.action === 'approve' ? 'Approve' : 'Reject'}
        danger={confirm?.action === 'reject'}
      />
    </PageWrapper>
  );
}
