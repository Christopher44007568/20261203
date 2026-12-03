import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  Bell,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  CircleDot,
  FlaskConical,
  LayoutGrid,
  ListTodo,
  Plus,
  Search,
  Settings2,
  Sparkles,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ControlPanel } from './components/ControlPanel';
import { ConflictDialog } from './components/ConflictDialog';
import { TaskFormModal } from './components/TaskFormModal';
import { TaskRow } from './components/TaskRow';
import { ToastStack } from './components/ToastStack';
import type {
  TaskDraft,
  TaskStatus,
  TaskView,
  Toast,
} from './types';
import { useOptimisticBoard } from './useOptimisticBoard';
import { avatarTone, fieldLabel, initials } from './utils';

type FilterKey = 'all' | TaskStatus;

interface EditorState {
  mode: 'create' | 'edit';
  task?: TaskView;
}

const filterTabs: Array<{ key: FilterKey; label: string }> = [
  { key: 'all', label: '全部' },
  { key: 'in_progress', label: '进行中' },
  { key: 'todo', label: '待开始' },
  { key: 'review', label: '待验收' },
  { key: 'done', label: '已完成' },
];

export default function App() {
  const {
    tasks,
    operations,
    conflicts,
    activity,
    toasts,
    config,
    setConfig,
    createTask,
    updateTask,
    deleteTask,
    cancelOperation,
    retryOperation,
    resolveConflict,
    simulateColleagueEditNow,
    dismissToast,
  } = useOptimisticBoard();

  const [editor, setEditor] = useState<EditorState | null>(null);
  const [activeConflictId, setActiveConflictId] = useState<string | null>(
    null,
  );
  const [filter, setFilter] = useState<FilterKey>('all');
  const [query, setQuery] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const activeConflict = conflicts.find(
    (conflict) => conflict.id === activeConflictId,
  );
  const pendingCount = operations.filter(
    (operation) =>
      operation.status === 'pending' || operation.status === 'retrying',
  ).length;
  const doingCount = tasks.filter(
    (task) => task.status === 'in_progress',
  ).length;
  const dueSoonCount = tasks.filter((task) => {
    if (task.status === 'done') return false;
    const due = new Date(`${task.dueDate}T23:59:59`).getTime();
    return due >= Date.now() && due - Date.now() < 1000 * 60 * 60 * 24 * 7;
  }).length;

  const filteredTasks = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return tasks.filter((task) => {
      const matchesFilter =
        filter === 'all' || task.status === filter;
      const matchesQuery =
        !normalizedQuery ||
        task.title.toLowerCase().includes(normalizedQuery) ||
        task.assignee.toLowerCase().includes(normalizedQuery);
      return matchesFilter && matchesQuery;
    });
  }, [filter, query, tasks]);

  const openEditor = (task?: TaskView) => {
    if (task) {
      setEditor({ mode: 'edit', task });
    } else {
      setEditor({ mode: 'create' });
    }
  };

  const submitEditor = (draft: TaskDraft) => {
    if (!editor) return;
    if (editor.mode === 'create') {
      createTask(draft);
    } else if (editor.task) {
      const current = tasks.find((task) => task.id === editor.task!.id);
      if (current) updateTask(current.id, draft);
    }
    setEditor(null);
  };

  const handleToastAction = (toast: Toast) => {
    if (toast.action === 'retry' && toast.operationId) {
      retryOperation(toast.operationId);
      dismissToast(toast.id);
    }
    if (toast.action === 'cancel' && toast.operationId) {
      cancelOperation(toast.operationId);
    }
    if (toast.action === 'open-conflict' && toast.conflictId) {
      setActiveConflictId(toast.conflictId);
      dismissToast(toast.id);
    }
  };

  const updateConfig = (patch: Partial<typeof config>) => {
    setConfig((current) => ({ ...current, ...patch }));
  };

  const armConflictDemo = () => {
    setConfig((current) => ({
      ...current,
      latencyMs: 2400,
      failNext: true,
      autoConcurrent: true,
    }));
    const candidate =
      tasks.find((task) => !task.pendingOperationId) ?? tasks[0];
    if (candidate) openEditor(candidate);
  };

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark">
            <span />
            <span />
            <span />
          </span>
          <span className="brand-name">relay</span>
          <span className="brand-local">LOCAL</span>
        </div>

        <button type="button" className="workspace-switcher">
          <span className="workspace-avatar">P</span>
          <span>
            <strong>产品团队</strong>
            <small>Q4 发布空间</small>
          </span>
          <ChevronDown size={14} />
        </button>

        <nav className="main-nav" aria-label="主导航">
          <span className="nav-label">工作空间</span>
          <button type="button">
            <LayoutGrid size={17} />
            <span>总览</span>
          </button>
          <button type="button" className="active">
            <ListTodo size={17} />
            <span>任务</span>
            <b>{tasks.length}</b>
          </button>
          <button type="button">
            <Activity size={17} />
            <span>动态</span>
            {activity.length > 0 && <i />}
          </button>

          <span className="nav-label nav-label-spaced">实验</span>
          <button type="button">
            <FlaskConical size={17} />
            <span>同步模拟</span>
            <span className="nav-live" />
          </button>
        </nav>

        <div className="sidebar-footer">
          <div className="environment-card">
            <span className="environment-icon">
              <Sparkles size={15} />
            </span>
            <div>
              <strong>本地模拟环境</strong>
              <small>乐观更新已开启</small>
            </div>
            <span className="live-dot" />
          </div>
          <button type="button" className="settings-link">
            <Settings2 size={16} />
            设置
          </button>
          <div className="profile-row">
            <span className="avatar small avatar-ink">ME</span>
            <span>
              <strong>你</strong>
              <small>前端开发</small>
            </span>
            <span className="online-dot" />
          </div>
        </div>
      </aside>

      <div className="main-shell">
        <header className="topbar">
          <div className="breadcrumb">
            <span>产品团队</span>
            <span className="breadcrumb-separator">/</span>
            <strong>发布协作台</strong>
          </div>
          <div className="topbar-actions">
            <label className="search-box">
              <Search size={15} />
              <input
                ref={searchRef}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="搜索任务或负责人"
                aria-label="搜索任务或负责人"
              />
              <kbd>⌘ K</kbd>
            </label>
            <div className="collaborators">
              <span className="avatar tiny avatar-sage">可</span>
              <span className="avatar tiny avatar-sky">墨</span>
              <span className="avatar tiny avatar-clay">知</span>
              <span className="collaborator-more">+1</span>
            </div>
            <button type="button" className="topbar-icon" aria-label="通知">
              <Bell size={17} />
              <span className="notification-dot" />
            </button>
          </div>
        </header>

        <main className="content">
          <section className="page-heading">
            <div className="page-title">
              <div className="eyebrow">
                <span className="eyebrow-line" />
                PRODUCT RELEASE · SPRINT 24
              </div>
              <h1>
                发布协作台
                <span className="title-count">{tasks.length}</span>
              </h1>
              <p>
                先在界面呈现结果，再等待服务端确认。
                <span>失败只会回滚对应任务。</span>
              </p>
            </div>
            <div className="page-actions">
              <div className="sync-indicator">
                {pendingCount > 0 ? (
                  <span className="sync-spinner" />
                ) : (
                  <CheckCircle2 size={16} />
                )}
                <span>
                  <strong>
                    {pendingCount > 0
                      ? `${pendingCount} 项同步中`
                      : '全部已同步'}
                  </strong>
                  <small>乐观写入</small>
                </span>
              </div>
              <button
                type="button"
                className="button primary page-create"
                onClick={() => openEditor()}
              >
                <Plus size={17} />
                新建任务
              </button>
            </div>
          </section>

          <section className="scenario-strip">
            <span className="scenario-icon">
              <FlaskConical size={17} />
            </span>
            <div className="scenario-copy">
              <strong>并发冲突演示路径</strong>
              <span>
                编辑任务时注入延迟失败，唐知会在请求期间修改同一字段。
              </span>
            </div>
            <div className="scenario-steps" aria-hidden="true">
              <span>01 延迟失败</span>
              <i />
              <span>02 并发编辑</span>
              <i />
              <span>03 精准回滚</span>
            </div>
            <button
              type="button"
              className={`scenario-button ${
                config.failNext ? 'armed' : ''
              }`}
              onClick={armConflictDemo}
            >
              {config.failNext ? '已准备，保存即可' : '准备一次冲突'}
              <ArrowUpRight size={15} />
            </button>
          </section>

          <section className="metrics-row">
            <div className="metric-card">
              <span className="metric-icon ink">
                <CircleDot size={17} />
              </span>
              <div>
                <span>全部任务</span>
                <strong>{tasks.length}</strong>
              </div>
              <small>跨 4 位协作者</small>
            </div>
            <div className="metric-card">
              <span className="metric-icon lime">
                <Activity size={17} />
              </span>
              <div>
                <span>进行中</span>
                <strong>{doingCount}</strong>
              </div>
              <small>本周推进</small>
            </div>
            <div className="metric-card">
              <span className="metric-icon sky">
                <CalendarClock size={17} />
              </span>
              <div>
                <span>7 日内到期</span>
                <strong>{dueSoonCount}</strong>
              </div>
              <small>需要关注</small>
            </div>
            <div
              className={`metric-card ${
                conflicts.length > 0 ? 'metric-alert' : ''
              }`}
            >
              <span className="metric-icon amber">
                <AlertTriangle size={17} />
              </span>
              <div>
                <span>待处理冲突</span>
                <strong>{conflicts.length}</strong>
              </div>
              <small>
                {conflicts.length > 0 ? '字段待确认' : '没有冲突'}
              </small>
            </div>
          </section>

          {conflicts.length > 0 && (
            <section className="conflict-banner">
              <span className="conflict-banner-icon">
                <AlertTriangle size={19} />
              </span>
              <div>
                <strong>
                  {conflicts.length} 个任务存在并发字段冲突
                </strong>
                <span>
                  「{conflicts[0].taskTitle}」的{' '}
                  {conflicts[0].fields
                    .map((field) => fieldLabel(field.field))
                    .join('、')}{' '}
                  已被 {conflicts[0].remoteEditor} 更新，当前保留最新值。
                </span>
              </div>
              <button
                type="button"
                onClick={() =>
                  setActiveConflictId(conflicts[0].id)
                }
              >
                查看并处理
                <ArrowUpRight size={14} />
              </button>
            </section>
          )}

          <div className="board-layout">
            <section className="task-board">
              <header className="board-header">
                <div>
                  <span className="eyebrow">TASK LIST</span>
                  <h2>任务清单</h2>
                </div>
                <div className="board-live">
                  <span className="live-dot" />
                  实时协作
                </div>
              </header>

              <div className="board-toolbar">
                <div className="filter-tabs" role="tablist">
                  {filterTabs.map((tab) => {
                    const count =
                      tab.key === 'all'
                        ? tasks.length
                        : tasks.filter(
                            (task) => task.status === tab.key,
                          ).length;
                    return (
                      <button
                        key={tab.key}
                        type="button"
                        role="tab"
                        aria-selected={filter === tab.key}
                        className={filter === tab.key ? 'active' : ''}
                        onClick={() => setFilter(tab.key)}
                      >
                        {tab.label}
                        <span>{count}</span>
                      </button>
                    );
                  })}
                </div>
                <span className="list-order">按最近更新</span>
              </div>

              <div className="task-table-head">
                <span>任务</span>
                <span>状态</span>
                <span>负责人</span>
                <span>截止日期</span>
                <span>最近更新</span>
                <span />
              </div>

              <div className="task-list">
                {filteredTasks.map((task) => (
                  <TaskRow
                    key={task.id}
                    task={task}
                    conflict={conflicts.find(
                      (conflict) => conflict.taskId === task.id,
                    )}
                    onEdit={(selectedTask) => openEditor(selectedTask)}
                    onDelete={(selectedTask) =>
                      deleteTask(selectedTask.id)
                    }
                    onCancel={cancelOperation}
                    onOpenConflict={setActiveConflictId}
                  />
                ))}

                {filteredTasks.length === 0 && (
                  <div className="empty-list">
                    <span className="empty-list-icon">
                      <Search size={20} />
                    </span>
                    <strong>
                      {query ? '没有匹配的任务' : '这个分组还没有任务'}
                    </strong>
                    <p>
                      {query
                        ? '换个关键词，或清除筛选后再试。'
                        : '创建一个任务，它会立即出现在这里。'}
                    </p>
                    <button type="button" onClick={() => openEditor()}>
                      <Plus size={14} />
                      新建任务
                    </button>
                  </div>
                )}
              </div>

              <button
                type="button"
                className="add-task-row"
                onClick={() => openEditor()}
              >
                <Plus size={15} />
                添加任务
                <span>立即显示，后台同步</span>
              </button>

              <footer className="board-footer">
                <span>
                  <Sparkles size={13} />
                  乐观更新已开启
                </span>
                <span>
                  <span className="footer-dot" />
                  失败回滚范围：单条任务
                </span>
              </footer>
            </section>

            <ControlPanel
              config={config}
              operations={operations}
              conflicts={conflicts}
              activity={activity}
              onConfigChange={updateConfig}
              onCancel={cancelOperation}
              onRetry={retryOperation}
              onOpenConflict={setActiveConflictId}
              onSimulateColleague={simulateColleagueEditNow}
            />
          </div>
        </main>
      </div>

      {editor && (
        <TaskFormModal
          mode={editor.mode}
          task={editor.task}
          onClose={() => setEditor(null)}
          onSubmit={submitEditor}
        />
      )}

      {activeConflict && (
        <ConflictDialog
          conflict={activeConflict}
          onClose={() => setActiveConflictId(null)}
          onResolve={(strategy) => {
            resolveConflict(activeConflict.id, strategy);
            setActiveConflictId(null);
          }}
        />
      )}

      <ToastStack
        toasts={toasts}
        onAction={handleToastAction}
        onDismiss={dismissToast}
      />
    </div>
  );
}
