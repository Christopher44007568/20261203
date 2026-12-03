import {
  AlertTriangle,
  CalendarDays,
  LoaderCircle,
  Pencil,
  Trash2,
  Undo2,
} from 'lucide-react';
import { PRIORITY_META, STATUS_META } from '../data';
import type { ConflictGroup, TaskView } from '../types';
import {
  avatarTone,
  fieldLabel,
  formatDueDate,
  formatRelativeTime,
  initials,
} from '../utils';

interface TaskRowProps {
  task: TaskView;
  conflict?: ConflictGroup;
  onEdit: (task: TaskView) => void;
  onDelete: (task: TaskView) => void;
  onCancel: (operationId: string) => void;
  onOpenConflict: (conflictId: string) => void;
}

const isOverdue = (dueDate: string, done: boolean) => {
  if (done) return false;
  const due = new Date(`${dueDate}T23:59:59`).getTime();
  return due < Date.now();
};

export function TaskRow({
  task,
  conflict,
  onEdit,
  onDelete,
  onCancel,
  onOpenConflict,
}: TaskRowProps) {
  const pending = Boolean(task.pendingOperationId);
  const isOptimisticCreate = task.pendingKind === 'create';

  return (
    <article
      className={[
        'task-row',
        pending ? 'is-pending' : '',
        conflict ? 'has-conflict' : '',
        isOptimisticCreate ? 'is-optimistic-create' : '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div className="task-row-main">
        <div className="task-title-cell">
          <span
            className={`priority-dot ${task.priority}`}
            title={PRIORITY_META[task.priority].label}
          />
          <div className="task-title-copy">
            <div className="task-title-line">
              <button
                type="button"
                className="task-title-button"
                onClick={() => !pending && onEdit(task)}
                disabled={pending}
              >
                {task.title}
              </button>
              {pending && (
                <span className="optimistic-badge">
                  <LoaderCircle size={11} className="spin" />
                  同步中
                </span>
              )}
              {conflict && (
                <button
                  type="button"
                  className="conflict-badge"
                  onClick={() => onOpenConflict(conflict.id)}
                >
                  <AlertTriangle size={11} />
                  {conflict.fields.length} 字段冲突
                </button>
              )}
            </div>
            <div className="task-subline">
              <span>任务 · {task.id.slice(-6).toUpperCase()}</span>
              <span className="subline-divider" />
              <span>
                {isOptimisticCreate ? '服务端确认前' : `v${task.version}`}
              </span>
            </div>
          </div>
        </div>

        <div className="task-status-cell">
          <span className={`status-pill status-${task.status}`}>
            <span className="status-dot" />
            {STATUS_META[task.status].label}
          </span>
        </div>

        <div className="task-person-cell">
          <span className={`avatar small avatar-${avatarTone(task.assignee)}`}>
            {initials(task.assignee)}
          </span>
          <span>{task.assignee}</span>
        </div>

        <div
          className={`task-due-cell ${
            isOverdue(task.dueDate, task.status === 'done') ? 'overdue' : ''
          }`}
        >
          <CalendarDays size={14} />
          <span>{formatDueDate(task.dueDate)}</span>
        </div>

        <div className="task-updated-cell">
          <span>{formatRelativeTime(task.updatedAt)}</span>
          <small>{task.updatedBy}</small>
        </div>

        <div className="task-actions">
          {pending && task.pendingOperationId ? (
            <button
              type="button"
              className="row-action cancel-action"
              onClick={() => onCancel(task.pendingOperationId!)}
              aria-label="取消同步"
              title="取消同步"
            >
              <Undo2 size={15} />
            </button>
          ) : (
            <>
              <button
                type="button"
                className="row-action"
                onClick={() => onEdit(task)}
                aria-label={`编辑 ${task.title}`}
                title="编辑任务"
              >
                <Pencil size={15} />
              </button>
              <button
                type="button"
                className="row-action danger"
                onClick={() => onDelete(task)}
                aria-label={`删除 ${task.title}`}
                title="删除任务"
              >
                <Trash2 size={15} />
              </button>
            </>
          )}
        </div>
      </div>

      {pending && (
        <div className="row-inline-state pending-state">
          <span className="state-progress" />
          <span>
            {task.pendingKind === 'create'
              ? '已乐观加入列表，等待服务端确认'
              : '更改已立即显示，正在后台同步'}
          </span>
          <button
            type="button"
            onClick={() => onCancel(task.pendingOperationId!)}
          >
            取消
          </button>
        </div>
      )}

      {conflict && (
        <div className="row-inline-state conflict-state">
          <AlertTriangle size={14} />
          <span>
            {conflict.fields
              .map((field) => fieldLabel(field.field))
              .join('、')}{' '}
            已被 {conflict.remoteEditor} 修改，当前保留服务端版本
          </span>
          <button
            type="button"
            onClick={() => onOpenConflict(conflict.id)}
          >
            处理冲突
          </button>
        </div>
      )}
    </article>
  );
}
