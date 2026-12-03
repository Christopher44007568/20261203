import type {
  ActivityItem,
  Task,
  TaskField,
  TaskPriority,
  TaskStatus,
} from './types';

export const CURRENT_USER = '你';

export const PEOPLE = ['周可', '林墨', '唐知', '你'] as const;

export const STATUS_META: Record<
  TaskStatus,
  { label: string; shortLabel: string }
> = {
  todo: { label: '待开始', shortLabel: '待开始' },
  in_progress: { label: '进行中', shortLabel: '进行中' },
  review: { label: '待验收', shortLabel: '待验收' },
  done: { label: '已完成', shortLabel: '已完成' },
};

export const PRIORITY_META: Record<
  TaskPriority,
  { label: string; dot: string }
> = {
  high: { label: '高优先级', dot: 'high' },
  medium: { label: '中优先级', dot: 'medium' },
  low: { label: '低优先级', dot: 'low' },
};

export const FIELD_LABELS: Record<TaskField, string> = {
  title: '任务名称',
  assignee: '负责人',
  status: '状态',
  priority: '优先级',
  dueDate: '截止日期',
};

const allFields = (value: number): Record<TaskField, number> => ({
  title: value,
  assignee: value,
  status: value,
  priority: value,
  dueDate: value,
});

const now = Date.now();

export const INITIAL_TASKS: Task[] = [
  {
    id: 'task-release-plan',
    title: '对齐 Q4 发布里程碑',
    assignee: '周可',
    status: 'in_progress',
    priority: 'high',
    dueDate: '2026-12-08',
    version: 4,
    fieldVersions: {
      ...allFields(4),
      status: 7,
      dueDate: 6,
    },
    updatedAt: now - 1000 * 60 * 14,
    updatedBy: '周可',
  },
  {
    id: 'task-onboarding-events',
    title: '梳理新用户引导的埋点',
    assignee: '林墨',
    status: 'todo',
    priority: 'medium',
    dueDate: '2026-12-09',
    version: 3,
    fieldVersions: {
      ...allFields(3),
      title: 5,
    },
    updatedAt: now - 1000 * 60 * 42,
    updatedBy: '林墨',
  },
  {
    id: 'task-design-review',
    title: '组件库 v2 视觉验收',
    assignee: '唐知',
    status: 'review',
    priority: 'high',
    dueDate: '2026-12-05',
    version: 6,
    fieldVersions: {
      ...allFields(6),
      status: 9,
    },
    updatedAt: now - 1000 * 60 * 68,
    updatedBy: '唐知',
  },
  {
    id: 'task-api-errors',
    title: '补充 API 限流错误码',
    assignee: '你',
    status: 'in_progress',
    priority: 'medium',
    dueDate: '2026-12-10',
    version: 2,
    fieldVersions: allFields(2),
    updatedAt: now - 1000 * 60 * 60 * 3,
    updatedBy: '你',
  },
  {
    id: 'task-help-center',
    title: '发布公告与帮助中心更新',
    assignee: '林墨',
    status: 'todo',
    priority: 'low',
    dueDate: '2026-12-12',
    version: 2,
    fieldVersions: allFields(2),
    updatedAt: now - 1000 * 60 * 60 * 5,
    updatedBy: '林墨',
  },
  {
    id: 'task-rollback-plan',
    title: '灰度名单与回滚预案',
    assignee: '周可',
    status: 'done',
    priority: 'high',
    dueDate: '2026-12-03',
    version: 5,
    fieldVersions: {
      ...allFields(5),
      status: 8,
    },
    updatedAt: now - 1000 * 60 * 60 * 7,
    updatedBy: '周可',
  },
  {
    id: 'task-mobile-layout',
    title: '移动端列表布局适配',
    assignee: '唐知',
    status: 'todo',
    priority: 'low',
    dueDate: '2026-12-15',
    version: 1,
    fieldVersions: allFields(1),
    updatedAt: now - 1000 * 60 * 60 * 9,
    updatedBy: '唐知',
  },
];

export const INITIAL_ACTIVITY: ActivityItem[] = [
  {
    id: 'activity-1',
    actor: '周可',
    action: '把状态改为「进行中」',
    target: '对齐 Q4 发布里程碑',
    at: now - 1000 * 60 * 14,
    tone: 'default',
  },
  {
    id: 'activity-2',
    actor: '唐知',
    action: '提交了视觉验收',
    target: '组件库 v2 视觉验收',
    at: now - 1000 * 60 * 68,
    tone: 'success',
  },
  {
    id: 'activity-3',
    actor: '你',
    action: '创建了任务',
    target: '补充 API 限流错误码',
    at: now - 1000 * 60 * 60 * 3,
    tone: 'default',
  },
];

export const CONCURRENT_EDITOR = '唐知';
