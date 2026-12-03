import {
  FIELD_LABELS,
  PRIORITY_META,
  STATUS_META,
} from './data';
import type {
  ActivityItem,
  Task,
  TaskDraft,
  TaskField,
  TaskPriority,
  TaskStatus,
} from './types';

export const createId = (prefix: string) =>
  `${prefix}-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 8)}`;

export const taskToDraft = (task: Task): TaskDraft => ({
  title: task.title,
  assignee: task.assignee,
  status: task.status,
  priority: task.priority,
  dueDate: task.dueDate,
});

export const formatFieldValue = (field: TaskField, value: string): string => {
  if (field === 'status') {
    return STATUS_META[value as TaskStatus]?.label ?? value;
  }
  if (field === 'priority') {
    return PRIORITY_META[value as TaskPriority]?.label ?? value;
  }
  if (field === 'dueDate') {
    return formatDueDate(value);
  }
  return value;
};

export const fieldLabel = (field: TaskField) => FIELD_LABELS[field];

export const formatDueDate = (value: string): string => {
  if (!value) return '未设置';
  const date = new Date(`${value}T12:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return `${date.getMonth() + 1}月${date.getDate()}日`;
};

export const formatRelativeTime = (timestamp: number): string => {
  const seconds = Math.max(0, Math.round((Date.now() - timestamp) / 1000));
  if (seconds < 20) return '刚刚';
  if (seconds < 60) return `${seconds} 秒前`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} 分钟前`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} 小时前`;
  const days = Math.floor(hours / 24);
  return `${days} 天前`;
};

export const formatActivity = (activity: ActivityItem): string =>
  `${activity.actor} ${activity.action}「${activity.target}」`;

export const initials = (name: string): string => {
  if (name === '你') return 'ME';
  return name.slice(-1);
};

export const avatarTone = (name: string): string => {
  const tones: Record<string, string> = {
    周可: 'sage',
    林墨: 'sky',
    唐知: 'clay',
    你: 'ink',
  };
  return tones[name] ?? 'sage';
};

export const changedFields = (
  base: TaskDraft,
  draft: TaskDraft,
): TaskField[] =>
  (Object.keys(draft) as TaskField[]).filter(
    (field) => base[field] !== draft[field],
  );
