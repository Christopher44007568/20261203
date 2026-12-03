import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  Clock3,
  FlaskConical,
  LoaderCircle,
  RotateCcw,
  ShieldCheck,
  UsersRound,
  X,
  Zap,
} from 'lucide-react';
import type {
  ActivityItem,
  ConflictGroup,
  Operation,
  SimulationConfig,
} from '../types';
import {
  avatarTone,
  formatRelativeTime,
  initials,
} from '../utils';

interface ControlPanelProps {
  config: SimulationConfig;
  operations: Operation[];
  conflicts: ConflictGroup[];
  activity: ActivityItem[];
  onConfigChange: (patch: Partial<SimulationConfig>) => void;
  onCancel: (operationId: string) => void;
  onRetry: (operationId: string) => void;
  onOpenConflict: (conflictId: string) => void;
  onSimulateColleague: () => void;
}

const statusText: Record<Operation['status'], string> = {
  pending: '发送中',
  retrying: '重试中',
  failed: '同步失败',
  succeeded: '已完成',
  cancelled: '已取消',
};

const operationIcon = (operation: Operation) => {
  if (operation.status === 'pending' || operation.status === 'retrying') {
    return <LoaderCircle size={14} className="spin" />;
  }
  if (operation.status === 'failed') {
    return <AlertTriangle size={14} />;
  }
  if (operation.status === 'cancelled') {
    return <X size={14} />;
  }
  return <Check size={14} />;
};

export function ControlPanel({
  config,
  operations,
  conflicts,
  activity,
  onConfigChange,
  onCancel,
  onRetry,
  onOpenConflict,
  onSimulateColleague,
}: ControlPanelProps) {
  const visibleOperations = operations.slice(0, 4);
  const activeCount = operations.filter(
    (operation) =>
      operation.status === 'pending' || operation.status === 'retrying',
  ).length;

  return (
    <aside className="control-panel">
      <header className="panel-header">
        <div>
          <span className="eyebrow">
            <FlaskConical size={12} />
            LOCAL LAB
          </span>
          <h2>本地实验台</h2>
        </div>
        <span className="server-pill">
          <span className="live-dot" />
          Mock 在线
        </span>
      </header>

      <div className="panel-intro">
        <Zap size={15} />
        <p>
          延迟、失败和并发都只在内存中模拟。修改界面后不会刷新整页。
        </p>
      </div>

      <section className="panel-section">
        <div className="section-heading">
          <h3>网络条件</h3>
          <span className="mono-value">
            {(config.latencyMs / 1000).toFixed(1)}s
          </span>
        </div>
        <div className="latency-control">
          <div className="latency-labels">
            <span>响应延迟</span>
            <span>{activeCount > 0 ? `${activeCount} 个请求进行中` : '空闲'}</span>
          </div>
          <input
            type="range"
            min="600"
            max="4000"
            step="100"
            value={config.latencyMs}
            onChange={(event) =>
              onConfigChange({
                latencyMs: Number(event.target.value),
              })
            }
            aria-label="模拟响应延迟"
          />
          <div className="range-marks">
            <span>0.6s</span>
            <span>4.0s</span>
          </div>
        </div>

        <label className="toggle-row">
          <span className="toggle-copy">
            <strong>下一次写入延迟失败</strong>
            <small>触发后自动关闭，适用于新增、编辑或删除。</small>
          </span>
          <input
            type="checkbox"
            checked={config.failNext}
            onChange={(event) =>
              onConfigChange({ failNext: event.target.checked })
            }
          />
          <span className="toggle-track" />
        </label>

        <label className="toggle-row">
          <span className="toggle-copy">
            <strong>请求期间同事并发编辑</strong>
            <small>唐知会修改同一任务的重合字段。</small>
          </span>
          <input
            type="checkbox"
            checked={config.autoConcurrent}
            onChange={(event) =>
              onConfigChange({
                autoConcurrent: event.target.checked,
              })
            }
          />
          <span className="toggle-track" />
        </label>

        <button
          type="button"
          className="simulate-button"
          onClick={onSimulateColleague}
        >
          <span className="simulate-icon">
            <UsersRound size={16} />
          </span>
          <span>
            <strong>模拟唐知修改</strong>
            <small>有请求时优先命中进行中的任务</small>
          </span>
          <ArrowUpRight size={15} />
        </button>
      </section>

      <section className="panel-section operations-section">
        <div className="section-heading">
          <h3>同步队列</h3>
          <span className="queue-count">
            {operations.length > 0 ? operations.length : '空闲'}
          </span>
        </div>
        <div className="operation-list">
          {visibleOperations.length === 0 && (
            <div className="empty-operations">
              <span className="empty-orbit" />
              <p>发起一次编辑，查看乐观更新的同步链路。</p>
            </div>
          )}
          {visibleOperations.map((operation) => {
            const conflict = conflicts.find(
              (item) => item.operationId === operation.id,
            );
            return (
              <div
                className={`operation-item operation-${operation.status}`}
                key={operation.id}
              >
                <span className="operation-status-icon">
                  {operationIcon(operation)}
                </span>
                <div className="operation-copy">
                  <div className="operation-title">
                    <strong>{operation.label}</strong>
                    <span>{statusText[operation.status]}</span>
                  </div>
                  <small>
                    {operation.attempt > 1
                      ? `第 ${operation.attempt} 次尝试 · `
                      : ''}
                    {formatRelativeTime(operation.createdAt)} ·{' '}
                    {operation.idempotencyKey.split(':')[0]}
                  </small>
                </div>
                {operation.canCancel && (
                  <button
                    type="button"
                    className="operation-action"
                    onClick={() => onCancel(operation.id)}
                    title="取消这次请求"
                  >
                    <X size={13} />
                    取消
                  </button>
                )}
                {operation.canRetry && (
                  <button
                    type="button"
                    className="operation-action retry"
                    onClick={() => onRetry(operation.id)}
                  >
                    <RotateCcw size={12} />
                    重试
                  </button>
                )}
                {conflict && (
                  <button
                    type="button"
                    className="operation-action conflict"
                    onClick={() => onOpenConflict(conflict.id)}
                  >
                    冲突
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <section className="panel-section activity-section">
        <div className="section-heading">
          <h3>协作动态</h3>
          <Clock3 size={13} />
        </div>
        <div className="activity-list">
          {activity.slice(0, 4).map((item) => (
            <div className="activity-item" key={item.id}>
              <span
                className={`avatar tiny avatar-${avatarTone(item.actor)}`}
              >
                {initials(item.actor)}
              </span>
              <p>
                <strong>{item.actor}</strong> {item.action}
                <span className="activity-target">{item.target}</span>
              </p>
              <time>{formatRelativeTime(item.at)}</time>
            </div>
          ))}
        </div>
      </section>

      <footer className="panel-footer">
        <ShieldCheck size={14} />
        <span>仅在本机内存运行 · 刷新页面即重置</span>
      </footer>
    </aside>
  );
}
