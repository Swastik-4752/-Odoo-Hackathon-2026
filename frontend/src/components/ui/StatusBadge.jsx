import { titleCase } from '../../utils/format';

const STYLES = {
  // Asset lifecycle
  AVAILABLE: 'bg-success-light text-success',
  ALLOCATED: 'bg-primary-light text-primary',
  RESERVED: 'bg-purple-100 text-purple-700',
  UNDER_MAINTENANCE: 'bg-warning-light text-warning',
  LOST: 'bg-danger-light text-danger',
  RETIRED: 'bg-gray-100 text-gray-600',
  DISPOSED: 'bg-gray-200 text-gray-500',
  // Workflows
  ACTIVE: 'bg-primary-light text-primary',
  RETURNED: 'bg-gray-100 text-gray-600',
  REQUESTED: 'bg-warning-light text-warning',
  APPROVED: 'bg-success-light text-success',
  REJECTED: 'bg-danger-light text-danger',
  COMPLETED: 'bg-gray-100 text-gray-600',
  PENDING: 'bg-warning-light text-warning',
  IN_PROGRESS: 'bg-info-light text-info',
  RESOLVED: 'bg-success-light text-success',
  UPCOMING: 'bg-primary-light text-primary',
  ONGOING: 'bg-success-light text-success',
  CANCELLED: 'bg-gray-200 text-gray-500',
  OPEN: 'bg-primary-light text-primary',
  CLOSED: 'bg-gray-100 text-gray-600',
  VERIFIED: 'bg-success-light text-success',
  MISSING: 'bg-danger-light text-danger',
  DAMAGED: 'bg-warning-light text-warning',
  // Priorities
  LOW: 'bg-gray-100 text-gray-600',
  MEDIUM: 'bg-info-light text-info',
  HIGH: 'bg-warning-light text-warning',
  CRITICAL: 'bg-danger-light text-danger',
  // Conditions
  EXCELLENT: 'bg-success-light text-success',
  GOOD: 'bg-info-light text-info',
  FAIR: 'bg-warning-light text-warning',
  POOR: 'bg-danger-light text-danger',
  // Roles
  ADMIN: 'bg-purple-100 text-purple-700',
  ASSET_MANAGER: 'bg-primary-light text-primary',
  DEPARTMENT_HEAD: 'bg-info-light text-info',
  EMPLOYEE: 'bg-gray-100 text-gray-600',
};

export default function StatusBadge({ value }) {
  if (!value) return <span className="text-gray-400">—</span>;
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${STYLES[value] || 'bg-gray-100 text-gray-600'}`}>
      {titleCase(value)}
    </span>
  );
}
