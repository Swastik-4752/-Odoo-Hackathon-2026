export default function KpiCard({ label, value, icon, accent = 'text-primary bg-primary-light', onClick }) {
  return (
    <div
      onClick={onClick}
      className={`card p-4 flex items-center gap-4 ${onClick ? 'cursor-pointer hover:shadow-md transition-shadow' : ''}`}
    >
      <div className={`w-11 h-11 rounded-lg flex items-center justify-center text-xl ${accent}`}>{icon}</div>
      <div>
        <div className="text-2xl font-semibold text-gray-900 leading-tight">{value ?? '—'}</div>
        <div className="text-xs font-medium text-gray-500 uppercase tracking-wide">{label}</div>
      </div>
    </div>
  );
}
