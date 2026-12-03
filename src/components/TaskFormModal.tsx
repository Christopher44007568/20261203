import { CalendarDays, Check, ChevronDown, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { PEOPLE, PRIORITY_META, STATUS_META } from '../data';
import type {
  Task,
  TaskDraft,
  TaskPriority,
  TaskStatus,
} from '../types';
import { taskToDraft } from '../utils';

interface TaskFormModalProps {
  mode: 'create' | 'edit';
  task?: Task;
  onClose: () => void;
  onSubmit: (draft: TaskDraft) => void;
}

const defaultDraft = (): TaskDraft => ({
  title: '',
  assignee: '你',
  status: 'todo',
  priority: 'medium',
  dueDate: new Date(Date.now() + 1000 * 60 * 60 * 24 * 7)
    .toISOString()
    .slice(0, 10),
});

export function TaskFormModal({
  mode,
  task,
  onClose,
  onSubmit,
}: TaskFormModalProps) {
  const [draft, setDraft] = useState<TaskDraft>(() =>
    task ? taskToDraft(task) : defaultDraft(),
  );
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const update = <Key extends keyof TaskDraft>(
    key: Key,
    value: TaskDraft[Key],
  ) => {
    setDraft((current) => ({ ...current, [key]: value }));
  };

  const submit = () => {
    if (!draft.title.trim()) {
      inputRef.current?.focus();
      return;
    }
    onSubmit({ ...draft, title: draft.title.trim() });
  };

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.currentTarget === event.target) onClose();
      }}
    >
      <section
        className="task-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="task-modal-title"
      >
        <header className="modal-header">
          <div>
            <span className="eyebrow">
              {mode === 'create' ? 'NEW TASK' : 'EDIT TASK'}
            </span>
            <h2 id="task-modal-title">
              {mode === 'create' ? '创建一个新任务' : '编辑任务'}
            </h2>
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

        <div className="modal-body">
          <label className="form-field form-field-wide">
            <span>任务名称</span>
            <input
              ref={inputRef}
              value={draft.title}
              maxLength={80}
              placeholder="例如：确认灰度发布名单"
              onChange={(event) => update('title', event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && event.metaKey) submit();
              }}
            />
            <small>{draft.title.length}/80</small>
          </label>

          <div className="form-grid">
            <label className="form-field">
              <span>负责人</span>
              <div className="select-wrap">
                <select
                  value={draft.assignee}
                  onChange={(event) =>
                    update('assignee', event.target.value)
                  }
                >
                  {PEOPLE.map((person) => (
                    <option key={person} value={person}>
                      {person}
                    </option>
                  ))}
                </select>
                <ChevronDown size={15} />
              </div>
            </label>

            <label className="form-field">
              <span>截止日期</span>
              <div className="input-with-icon">
                <CalendarDays size={15} />
                <input
                  type="date"
                  value={draft.dueDate}
                  onChange={(event) =>
                    update('dueDate', event.target.value)
                  }
                />
              </div>
            </label>
          </div>

          <fieldset className="form-field">
            <legend>状态</legend>
            <div className="segmented segmented-status">
              {(Object.keys(STATUS_META) as TaskStatus[]).map((status) => (
                <button
                  key={status}
                  type="button"
                  className={draft.status === status ? 'selected' : ''}
                  onClick={() => update('status', status)}
                >
                  <span className={`status-dot status-${status}`} />
                  {STATUS_META[status].label}
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset className="form-field">
            <legend>优先级</legend>
            <div className="priority-options">
              {(Object.keys(PRIORITY_META) as TaskPriority[]).map(
                (priority) => (
                  <button
                    key={priority}
                    type="button"
                    className={
                      draft.priority === priority ? 'selected' : ''
                    }
                    onClick={() => update('priority', priority)}
                  >
                    <span className={`priority-dot ${priority}`} />
                    {PRIORITY_META[priority].label}
                    {draft.priority === priority && (
                      <Check size={13} className="check-icon" />
                    )}
                  </button>
                ),
              )}
            </div>
          </fieldset>

          <div className="optimistic-note">
            <span className="note-pulse" />
            <p>
              保存后界面会立即更新。Mock API 的延迟和失败可在右侧实验台控制。
            </p>
          </div>
        </div>

        <footer className="modal-footer">
          <button type="button" className="button ghost" onClick={onClose}>
            取消
          </button>
          <button
            type="button"
            className="button primary"
            disabled={!draft.title.trim()}
            onClick={submit}
          >
            {mode === 'create' ? '创建任务' : '保存更改'}
            <span className="shortcut">⌘ ↵</span>
          </button>
        </footer>
      </section>
    </div>
  );
}
