export const TASK_FIELDS = [
  'title',
  'assignee',
  'status',
  'priority',
  'dueDate',
] as const;

export type TaskField = (typeof TASK_FIELDS)[number];
export type TaskStatus = 'todo' | 'in_progress' | 'review' | 'done';
export type TaskPriority = 'low' | 'medium' | 'high';

export type FieldVersions = Record<TaskField, number>;

export interface Task {
  id: string;
  title: string;
  assignee: string;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: string;
  version: number;
  fieldVersions: FieldVersions;
  updatedAt: number;
  updatedBy: string;
}

export type TaskDraft = Pick<
  Task,
  'title' | 'assignee' | 'status' | 'priority' | 'dueDate'
>;

export type TaskView = Task & {
  pendingOperationId?: string;
  pendingKind?: MutationKind;
  isOptimisticCreate?: boolean;
};

export type MutationKind = 'create' | 'update' | 'delete';
export type OperationStatus =
  | 'pending'
  | 'retrying'
  | 'failed'
  | 'succeeded'
  | 'cancelled';

export interface Operation {
  id: string;
  idempotencyKey: string;
  kind: MutationKind;
  taskId: string;
  taskTitle: string;
  label: string;
  status: OperationStatus;
  attempt: number;
  createdAt: number;
  error?: string;
  canCancel: boolean;
  canRetry: boolean;
}

export interface FieldConflict {
  field: TaskField;
  localValue: string;
  remoteValue: string;
  baseValue: string;
  remoteEditor: string;
}

export interface ConflictGroup {
  id: string;
  operationId: string;
  taskId: string;
  taskTitle: string;
  remoteEditor: string;
  createdAt: number;
  fields: FieldConflict[];
}

export type ToastTone = 'info' | 'success' | 'error' | 'warning';

export interface Toast {
  id: string;
  tone: ToastTone;
  title: string;
  message: string;
  actionLabel?: string;
  action?: 'cancel' | 'retry' | 'open-conflict';
  operationId?: string;
  conflictId?: string;
  onAction?: () => void;
}

export interface ActivityItem {
  id: string;
  actor: string;
  action: string;
  target: string;
  at: number;
  tone: 'default' | 'success' | 'warning' | 'danger';
}

export interface SimulationConfig {
  latencyMs: number;
  failNext: boolean;
  autoConcurrent: boolean;
}

export interface MutationRequest {
  idempotencyKey: string;
  actor: string;
  kind: MutationKind;
  taskId: string;
  draft?: TaskDraft;
  base?: Task;
}

export interface MutationResult {
  task: Task | null;
  tasks: Task[];
  idempotentReplay: boolean;
}
