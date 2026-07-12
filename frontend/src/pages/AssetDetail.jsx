import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Download } from 'lucide-react';
import api, { errMsg } from '../utils/axiosInstance';
import { useAuth } from '../context/AuthContext';
import PageWrapper from '../components/layout/PageWrapper';
import StatusBadge from '../components/ui/StatusBadge';
import Modal from '../components/ui/Modal';
import Banner from '../components/ui/Banner';
import { fmtDate, fmtDateTime, fmtMoney, titleCase } from '../utils/format';

const MANUAL_STATUSES = ['RESERVED', 'AVAILABLE', 'LOST', 'RETIRED', 'DISPOSED'];

export default function AssetDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const [asset, setAsset] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [statusModal, setStatusModal] = useState(false);
  const [newStatus, setNewStatus] = useState('');
  const [qrUrl, setQrUrl] = useState(null);

  const isManager = ['ADMIN', 'ASSET_MANAGER'].includes(user.role);
  const load = () => api.get(`/assets/${id}`).then((r) => setAsset(r.data.data)).catch((e) => setError(errMsg(e)));
  useEffect(() => { load(); }, [id]); // eslint-disable-line

  useEffect(() => {
    let objectUrl;
    api.get(`/assets/${id}/qrcode`, { responseType: 'blob' }).then((res) => {
      objectUrl = URL.createObjectURL(res.data);
      setQrUrl(objectUrl);
    });
    return () => objectUrl && URL.revokeObjectURL(objectUrl);
  }, [id]);

  const downloadQr = () => {
    const a = document.createElement('a');
    a.href = qrUrl;
    a.download = `${asset.assetTag}-qrcode.png`;
    a.click();
  };

  const changeStatus = async () => {
    setError('');
    try {
      const res = await api.put(`/assets/${id}`, { status: newStatus });
      setNotice(res.data.message);
      setStatusModal(false);
      load();
    } catch (e) {
      setError(errMsg(e));
    }
  };

  if (!asset) return <PageWrapper title="Asset">{error ? <Banner type="error">{error}</Banner> : <div className="text-gray-400">Loading…</div>}</PageWrapper>;

  const facts = [
    ['Category', asset.category?.name],
    ['Department', asset.department?.name || '—'],
    ['Serial number', asset.serialNumber || '—'],
    ['Location', asset.location || '—'],
    ['Acquired', fmtDate(asset.acquisitionDate)],
    ['Cost', fmtMoney(asset.acquisitionCost)],
    ['Bookable', asset.isBookable ? 'Yes' : 'No'],
  ];

  return (
    <PageWrapper
      title={<span>{asset.name} <span className="text-gray-400 font-mono text-base">({asset.assetTag})</span></span>}
      subtitle={<Link to="/assets" className="text-primary hover:underline">← Back to directory</Link>}
      actions={isManager && (
        <button className="btn-secondary" onClick={() => { setNewStatus(''); setStatusModal(true); }}>Change Status</button>
      )}
    >
      <div className="space-y-3 mb-4">
        {notice && <Banner type="success" onClose={() => setNotice('')}>{notice}</Banner>}
        {error && <Banner type="error" onClose={() => setError('')}>{error}</Banner>}
      </div>

      <div className="grid lg:grid-cols-3 gap-4">
        <div className="card p-5">
          <div className="flex items-center gap-2 mb-4">
            <StatusBadge value={asset.status} />
            <StatusBadge value={asset.condition} />
          </div>
          <dl className="space-y-2.5">
            {facts.map(([k, v]) => (
              <div key={k} className="flex justify-between gap-3 text-sm">
                <dt className="text-gray-500">{k}</dt>
                <dd className="text-gray-900 font-medium text-right">{v}</dd>
              </div>
            ))}
          </dl>
          {asset.customValues && (
            <div className="mt-4 pt-3 border-t border-gray-100">
              <div className="label">Category fields</div>
              {Object.entries(asset.customValues).map(([k, v]) => (
                <div key={k} className="flex justify-between text-sm py-0.5">
                  <span className="text-gray-500">{titleCase(k)}</span>
                  <span className="text-gray-900">{String(v)}</span>
                </div>
              ))}
            </div>
          )}

          <div className="mt-4 pt-3 border-t border-gray-100 flex flex-col items-center">
            <div className="label self-start mb-2">Asset QR Code</div>
            {qrUrl ? (
              <img src={qrUrl} alt={`QR code for ${asset.assetTag}`} className="w-36 h-36 border border-gray-200 rounded-lg p-1" />
            ) : (
              <div className="w-36 h-36 bg-gray-100 rounded-lg animate-pulse" />
            )}
            <span className="text-xs text-gray-400 font-mono mt-2">{asset.qrCode}</span>
            <button className="btn-secondary !py-1 !px-3 text-xs mt-3 flex items-center gap-1.5" disabled={!qrUrl} onClick={downloadQr}><Download size={13} /> Download PNG</button>
          </div>
        </div>

        <div className="card lg:col-span-2">
          <div className="px-5 py-4 border-b border-gray-200"><h2 className="text-sm font-semibold">Allocation History</h2></div>
          <div className="divide-y divide-gray-100 max-h-72 overflow-y-auto">
            {asset.allocations.length === 0 && <div className="p-6 text-sm text-gray-400 text-center">Never allocated</div>}
            {asset.allocations.map((al) => (
              <div key={al.id} className="px-5 py-3 flex items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-medium text-gray-900">{al.employee.name}</div>
                  <div className="text-xs text-gray-500">
                    {fmtDate(al.allocatedAt)} → {al.returnedAt ? fmtDate(al.returnedAt) : 'present'}
                    {al.returnNotes && <span className="italic"> · {al.returnNotes}</span>}
                  </div>
                </div>
                <StatusBadge value={al.status} />
              </div>
            ))}
          </div>
          <div className="px-5 py-4 border-y border-gray-200"><h2 className="text-sm font-semibold">Maintenance History</h2></div>
          <div className="divide-y divide-gray-100 max-h-72 overflow-y-auto">
            {asset.maintenanceReqs.length === 0 && <div className="p-6 text-sm text-gray-400 text-center">No maintenance recorded</div>}
            {asset.maintenanceReqs.map((m) => (
              <div key={m.id} className="px-5 py-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="text-sm font-medium text-gray-900">{m.issue}</div>
                  <div className="flex gap-1.5"><StatusBadge value={m.priority} /><StatusBadge value={m.status} /></div>
                </div>
                <div className="text-xs text-gray-500 mt-1">
                  Raised by {m.raisedBy.name} · {fmtDateTime(m.createdAt)}
                  {m.resolutionNotes && <span> · Resolved: {m.resolutionNotes}</span>}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <Modal open={statusModal} onClose={() => setStatusModal(false)} title="Change asset status">
        {error && <div className="mb-3"><Banner type="error" onClose={() => setError('')}>{error}</Banner></div>}
        <p className="text-sm text-gray-600 mb-3">
          Current status: <StatusBadge value={asset.status} />. Transitions are validated by the lifecycle state machine — invalid moves are rejected.
        </p>
        <select className="input mb-4" value={newStatus} onChange={(e) => setNewStatus(e.target.value)}>
          <option value="">Select new status…</option>
          {MANUAL_STATUSES.filter((s) => s !== asset.status).map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}
        </select>
        <div className="flex justify-end gap-2">
          <button className="btn-secondary" onClick={() => setStatusModal(false)}>Cancel</button>
          <button className="btn-primary" disabled={!newStatus} onClick={changeStatus}>Apply</button>
        </div>
      </Modal>
    </PageWrapper>
  );
}
