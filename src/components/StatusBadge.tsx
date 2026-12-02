import { STATUS_META, type CheckStatus } from '../types';

export function StatusBadge({ status }: { status: CheckStatus }) {
  const meta = STATUS_META[status];
  return (
    <span className={`status-badge ${meta.className}`} data-status={status}>
      <span className="status-dot" aria-hidden="true" />
      {meta.label}
    </span>
  );
}
