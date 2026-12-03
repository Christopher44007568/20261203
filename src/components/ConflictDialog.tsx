import {
  AlertTriangle,
  ArrowRight,
  Check,
  RefreshCw,
  X,
} from 'lucide-react';
import { useEffect } from 'react';
import type { ConflictGroup } from '../types';
import {
  avatarTone,
  fieldLabel,
  formatFieldValue,
  initials,
} from '../utils';

interface ConflictDialogProps {
  conflict: ConflictGroup;
  onClose: () => void;
  onResolve: (strategy: 'remote' | 'local') => void;
}

export function ConflictDialog({
  conflict,
  onClose,
  onResolve,
}: ConflictDialogProps) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.currentTarget === event.target) onClose();
      }}
    >
      <section
        className="conflict-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="conflict-title"
      >
        <div className="conflict-stripe" />
        <header className="modal-header conflict-header">
          <div className="conflict-title-row">
            <span className="conflict-icon">
              <AlertTriangle size={22} />
            </span>
            <div>
              <span className="eyebrow warning">CONCURRENT EDIT</span>
              <h2 id="conflict-title">检测到并发字段冲突</h2>
            </div>
          </div>
          <button
            type="button"
            className="icon-button"
            onClick={onClose}
            aria-label="关闭"
          >
            <X size={19} />
          </button>
        </header>

        <div className="conflict-body">
          <p className="conflict-summary">
            本次保存失败并已回滚，但{' '}
            <strong>{conflict.remoteEditor}</strong>{' '}
            在请求期间也修改了「{conflict.taskTitle}」。为避免覆盖同事的更改，
            以下字段已保留服务端版本。
          </p>

          <div className="conflict-person">
            <span
              className={`avatar avatar-${avatarTone(conflict.remoteEditor)}`}
            >
              {initials(conflict.remoteEditor)}
            </span>
            <span>
              最新修改来自 <strong>{conflict.remoteEditor}</strong>
            </span>
            <span className="live-tag">
              <span />
              请求期间
            </span>
          </div>

          <div className="conflict-table">
            <div className="conflict-table-head">
              <span>字段</span>
              <span>我的编辑（已回滚）</span>
              <span>同事最新值（当前）</span>
            </div>
            {conflict.fields.map((field) => (
              <div className="conflict-table-row" key={field.field}>
                <strong>{fieldLabel(field.field)}</strong>
                <span className="value-muted">
                  {formatFieldValue(field.field, field.localValue)}
                </span>
                <span className="value-remote">
                  <ArrowRight size={13} />
                  {formatFieldValue(field.field, field.remoteValue)}
                  <Check size={13} />
                </span>
              </div>
            ))}
          </div>

          <div className="conflict-tip">
            <RefreshCw size={15} />
            <span>
              重新提交会复用原始修改并生成新的同步任务，不会刷新整页，也不会创建重复项目。
            </span>
          </div>
        </div>

        <footer className="modal-footer conflict-footer">
          <button type="button" className="button ghost" onClick={onClose}>
            稍后处理
          </button>
          <button
            type="button"
            className="button subtle-dark"
            onClick={() => onResolve('remote')}
          >
            采用同事版本
          </button>
          <button
            type="button"
            className="button amber"
            onClick={() => onResolve('local')}
          >
            重新提交我的版本
          </button>
        </footer>
      </section>
    </div>
  );
}
