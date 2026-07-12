import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CheckCircle2, Link2, Wrench, CalendarDays, ArrowLeftRight,
  Clock, Plus, AlertTriangle, PackageOpen, BookOpen,
} from 'lucide-react';
import api from '../utils/axiosInstance';
import { useAuth } from '../context/AuthContext';
import PageWrapper from '../components/layout/PageWrapper';
import KpiCard from '../components/ui/KpiCard';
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
      title={`Welcome back, ${user.name.split(' ')[0]}`}
      subtitle="Organization-wide asset & resource overview"
      actions={
        <div className="flex gap-2">
          {isManager && (
            <button className="btn-primary flex items-center gap-1.5" onClick={() => navigate('/assets?register=1')}>
              <Plus size={15} /> Register Asset
            </button>
          )}
          <button className="btn-secondary flex items-center gap-1.5" onClick={() => navigate('/bookings?new=1')}>
            <CalendarDays size={15} /> Book Resource
          </button>
          <button className="btn-secondary flex items-center gap-1.5" onClick={() => navigate('/maintenance?new=1')}>
            <Wrench size={15} /> Raise Maintenance
          </button>
        </div>
      }
    >
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3 mb-6">
        <KpiCard label="Available"         value={kpis?.assetsAvailable}    icon={CheckCircle2}   accent="text-emerald-600 bg-emerald-50"  onClick={() => navigate('/assets?status=AVAILABLE')} />
        <KpiCard label="Allocated"         value={kpis?.assetsAllocated}    icon={Link2}          accent="text-blue-600 bg-blue-50"        onClick={() => navigate('/assets?status=ALLOCATED')} />
        <KpiCard label="Maintenance"       value={kpis?.maintenanceToday}   icon={Wrench}         accent="text-amber-600 bg-amber-50"      onClick={() => navigate('/maintenance')} />
        <KpiCard label="Bookings Today"    value={kpis?.activeBookingsToday} icon={CalendarDays}  accent="text-violet-600 bg-violet-50"    onClick={() => navigate('/bookings')} />
        <KpiCard label="Pending Transfers" value={kpis?.pendingTransfers}   icon={ArrowLeftRight} accent="text-sky-600 bg-sky-50"          onClick={() => navigate('/transfers')} />
        <KpiCard label="Overdue Returns"   value={kpis?.overdueReturns}     icon={Clock}          accent="text-red-600 bg-red-50"          onClick={() => navigate('/allocations')} danger={kpis?.overdueReturns > 0} />
      </div>

      {kpis?.overdueReturns > 0 && (
        <div className="mb-6 flex items-center gap-3 bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-3">
          <AlertTriangle size={18} className="flex-shrink-0" />
          <span className="text-sm font-medium">
            {kpis.overdueReturns} allocation{kpis.overdueReturns > 1 ? 's are' : ' is'} past the expected return date — follow up or extend.
          </span>
        </div>
      )}

      <div className="grid lg:grid-cols-2 gap-4">
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Clock size={16} className="text-red-500" />
              <h2 className="text-sm font-semibold text-gray-900">Overdue Returns</h2>
            </div>
            <span className="text-xs bg-red-100 text-red-600 font-semibold rounded-full px-2 py-0.5">{kpis?.overdueList?.length || 0}</span>
          </div>
          <div className="divide-y divide-gray-50">
            {(kpis?.overdueList || []).length === 0 ? (
              <div className="p-8 text-center">
                <CheckCircle2 size={28} className="mx-auto text-emerald-400 mb-2" />
                <p className="text-sm text-gray-400">Nothing overdue</p>
              </div>
            ) : kpis.overdueList.map((a) => (
              <div key={a.id} className="px-5 py-3 flex items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-medium text-gray-900">{a.asset.name}
                    <span className="text-gray-400 font-normal text-xs ml-1.5 font-mono">({a.asset.assetTag})</span>
                  </div>
                  <div className="text-xs text-gray-500 mt-0.5">Held by {a.employee.name}</div>
                </div>
                <span className="text-xs font-semibold text-red-600 whitespace-nowrap bg-red-50 rounded-lg px-2 py-1">due {fmtDate(a.expectedReturn)}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <PackageOpen size={16} className="text-blue-500" />
              <h2 className="text-sm font-semibold text-gray-900">Upcoming Returns <span className="text-gray-400 font-normal">(7 days)</span></h2>
            </div>
            <span className="text-xs bg-blue-100 text-blue-600 font-semibold rounded-full px-2 py-0.5">{kpis?.upcomingReturns?.length || 0}</span>
          </div>
          <div className="divide-y divide-gray-50">
            {(kpis?.upcomingReturns || []).length === 0 ? (
              <div className="p-8 text-center">
                <BookOpen size={28} className="mx-auto text-gray-300 mb-2" />
                <p className="text-sm text-gray-400">No returns due this week</p>
              </div>
            ) : kpis.upcomingReturns.map((a) => (
              <div key={a.id} className="px-5 py-3 flex items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-medium text-gray-900">{a.asset.name}
                    <span className="text-gray-400 font-normal text-xs ml-1.5 font-mono">({a.asset.assetTag})</span>
                  </div>
                  <div className="text-xs text-gray-500 mt-0.5">Held by {a.employee.name}</div>
                </div>
                <span className="text-xs font-medium text-gray-500 whitespace-nowrap bg-gray-100 rounded-lg px-2 py-1">due {fmtDate(a.expectedReturn)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </PageWrapper>
  );
}
