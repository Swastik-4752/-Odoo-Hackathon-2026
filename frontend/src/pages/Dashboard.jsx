import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../utils/axiosInstance';
import { useAuth } from '../context/AuthContext';
import PageWrapper from '../components/layout/PageWrapper';
import KpiCard from '../components/ui/KpiCard';
import Banner from '../components/ui/Banner';
import { fmtDate } from '../utils/format';

export default function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [kpis, setKpis] = useState(null);

  useEffect(() => {
    api.get('/dashboard/kpis').then((res) => setKpis(res.data.data)).catch(() => {});
  }, []);

  const isManager = ['ADMIN', 'ASSET_MANAGER'].includes(user.role);

  return (
    <PageWrapper
      title={`Welcome, ${user.name.split(' ')[0]}`}
      subtitle="Organization-wide asset & resource overview"
      actions={
        <>
          {isManager && <button className="btn-primary" onClick={() => navigate('/assets?register=1')}>+ Register Asset</button>}
          <button className="btn-secondary" onClick={() => navigate('/bookings?new=1')}>Book Resource</button>
          <button className="btn-secondary" onClick={() => navigate('/maintenance?new=1')}>Raise Maintenance</button>
        </>
      }
    >
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3 mb-6">
        <KpiCard label="Available" value={kpis?.assetsAvailable} icon="✅" accent="text-success bg-success-light" onClick={() => navigate('/assets?status=AVAILABLE')} />
        <KpiCard label="Allocated" value={kpis?.assetsAllocated} icon="🔗" accent="text-primary bg-primary-light" onClick={() => navigate('/assets?status=ALLOCATED')} />
        <KpiCard label="Maintenance Today" value={kpis?.maintenanceToday} icon="🛠️" accent="text-warning bg-warning-light" onClick={() => navigate('/maintenance')} />
        <KpiCard label="Active Bookings" value={kpis?.activeBookingsToday} icon="📅" accent="text-info bg-info-light" onClick={() => navigate('/bookings')} />
        <KpiCard label="Pending Transfers" value={kpis?.pendingTransfers} icon="🔁" accent="text-purple-700 bg-purple-100" onClick={() => navigate('/transfers')} />
        <KpiCard label="Upcoming Returns" value={kpis?.upcomingReturnsCount} icon="📦" accent="text-primary bg-primary-light" onClick={() => navigate('/allocations')} />
      </div>

      {kpis?.overdueReturns > 0 && (
        <div className="mb-6">
          <Banner type="error">
            <strong>{kpis.overdueReturns} allocation{kpis.overdueReturns > 1 ? 's are' : ' is'} past the expected return date.</strong> Follow up or extend the return date.
          </Banner>
        </div>
      )}

      <div className="grid lg:grid-cols-2 gap-4">
        <div className="card">
          <div className="px-5 py-4 border-b border-gray-200 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-gray-900">⏰ Overdue Returns</h2>
            <span className="text-xs text-gray-400">{kpis?.overdueList?.length || 0} items</span>
          </div>
          <div className="divide-y divide-gray-100">
            {(kpis?.overdueList || []).length === 0 && <div className="p-6 text-sm text-gray-400 text-center">Nothing overdue 🎉</div>}
            {(kpis?.overdueList || []).map((a) => (
              <div key={a.id} className="px-5 py-3 flex items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-medium text-gray-900">{a.asset.name} <span className="text-gray-400 font-normal">({a.asset.assetTag})</span></div>
                  <div className="text-xs text-gray-500">Held by {a.employee.name}</div>
                </div>
                <span className="text-xs font-medium text-danger whitespace-nowrap">due {fmtDate(a.expectedReturn)}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <div className="px-5 py-4 border-b border-gray-200 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-gray-900">📦 Upcoming Returns (7 days)</h2>
            <span className="text-xs text-gray-400">{kpis?.upcomingReturns?.length || 0} items</span>
          </div>
          <div className="divide-y divide-gray-100">
            {(kpis?.upcomingReturns || []).length === 0 && <div className="p-6 text-sm text-gray-400 text-center">No returns due this week</div>}
            {(kpis?.upcomingReturns || []).map((a) => (
              <div key={a.id} className="px-5 py-3 flex items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-medium text-gray-900">{a.asset.name} <span className="text-gray-400 font-normal">({a.asset.assetTag})</span></div>
                  <div className="text-xs text-gray-500">Held by {a.employee.name}</div>
                </div>
                <span className="text-xs font-medium text-gray-600 whitespace-nowrap">due {fmtDate(a.expectedReturn)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </PageWrapper>
  );
}
