import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Info,
  X,
} from 'lucide-react';
import type { Toast } from '../types';

interface ToastStackProps {
  toasts: Toast[];
  onAction: (toast: Toast) => void;
  onDismiss: (toastId: string) => void;
}

export function ToastStack({
  toasts,
  onAction,
  onDismiss,
}: ToastStackProps) {
  return (
    <div className="toast-stack" aria-live="polite">
      {toasts.map((toast) => (
        <div className={`toast toast-${toast.tone}`} key={toast.id}>
          <span className="toast-icon">
            {toast.tone === 'error' && <AlertCircle size={18} />}
            {toast.tone === 'warning' && <AlertTriangle size={18} />}
            {toast.tone === 'success' && <CheckCircle2 size={18} />}
            {toast.tone === 'info' && <Info size={18} />}
          </span>
          <div className="toast-copy">
            <strong>{toast.title}</strong>
            <p>{toast.message}</p>
            {toast.action && toast.actionLabel && (
              <button
                type="button"
                className="toast-action"
                onClick={() => onAction(toast)}
              >
                {toast.actionLabel}
              </button>
            )}
          </div>
          <button
            type="button"
            className="toast-close"
            onClick={() => onDismiss(toast.id)}
            aria-label="关闭通知"
          >
            <X size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}
