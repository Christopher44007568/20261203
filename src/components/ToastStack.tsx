import type { ToastItem } from '../mapping/types';

const KIND_META: Record<ToastItem['kind'], { icon: string; className: string }> = {
  success: { icon: '✓', className: 'toast-success' },
  warn: { icon: '⚠', className: 'toast-warn' },
  error: { icon: '✕', className: 'toast-error' },
  info: { icon: 'ℹ', className: 'toast-info' },
};

interface ToastStackProps {
  toasts: ToastItem[];
  onDismiss: (id: number) => void;
}

export default function ToastStack({ toasts, onDismiss }: ToastStackProps) {
  return (
    <div className="toast-stack" aria-live="polite" aria-atomic="false" data-testid="toast-stack">
      {toasts.map((toast) => {
        const meta = KIND_META[toast.kind];
        return (
          <div
            key={toast.id}
            className={`toast ${meta.className}`}
            role="status"
            data-testid={`toast-${toast.kind}`}
          >
            <span className="toast-icon" aria-hidden="true">{meta.icon}</span>
            <div className="toast-body">
              <div className="toast-title">{toast.title}</div>
              {toast.message ? <div className="toast-message">{toast.message}</div> : null}
            </div>
            <button
              type="button"
              className="toast-close"
              aria-label="关闭提示"
              onClick={() => onDismiss(toast.id)}
            >
              ×
            </button>
          </div>
        );
      })}
    </div>
  );
}
