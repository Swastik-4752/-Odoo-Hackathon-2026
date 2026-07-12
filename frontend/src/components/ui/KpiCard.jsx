export default function KpiCard({ label, value, icon: Icon, accent = 'text-blue-600 bg-blue-50', onClick, danger }) {
  return (
    <div
      onClick={onClick}
      className={`bg-white rounded-xl border p-4 flex items-center gap-4 transition-all duration-150
        ${onClick ? 'cursor-pointer hover:shadow-md hover:-translate-y-0.5' : ''}
        ${danger ? 'border-red-200 bg-red-50/40' : 'border-gray-200'}`}
    >
      <div className={`w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 ${accent}`}>
        {Icon && <Icon size={20} strokeWidth={1.8} />}
      </div>
      <div className="min-w-0">
        <div className={`text-2xl font-bold leading-tight ${danger ? 'text-red-600' : 'text-gray-900'}`}>
          {value ?? <span className="text-gray-300">—</span>}
        </div>
        <div className="text-xs font-medium text-gray-500 uppercase tracking-wide mt-0.5">{label}</div>
      </div>
    </div>
  );
}
