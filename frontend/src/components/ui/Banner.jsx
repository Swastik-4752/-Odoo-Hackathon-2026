// Inline feedback banner: type = 'error' | 'success' | 'info' | 'warning'
const STYLES = {
  error: 'bg-danger-light text-danger border-danger/30',
  success: 'bg-success-light text-success border-success/30',
  info: 'bg-info-light text-info border-info/30',
  warning: 'bg-warning-light text-warning border-warning/30',
};

export default function Banner({ type = 'info', children, onClose }) {
  if (!children) return null;
  return (
    <div className={`flex items-start justify-between gap-3 rounded-lg border px-4 py-3 text-sm ${STYLES[type]}`}>
      <div>{children}</div>
      {onClose && (
        <button onClick={onClose} className="opacity-60 hover:opacity-100 leading-none">×</button>
      )}
    </div>
  );
}
