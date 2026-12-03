import { CONCURRENT_EDITOR, INITIAL_TASKS } from './data';
import type {
  MutationRequest,
  MutationResult,
  SimulationConfig,
  Task,
  TaskDraft,
  TaskField,
} from './types';

export class NetworkError extends Error {
  constructor(
    message = '网络请求超时，请稍后重试',
    public readonly code = 'NETWORK_ERROR',
  ) {
    super(message);
    this.name = 'NetworkError';
  }
}

export class RequestCancelledError extends Error {
  constructor() {
    super('请求已由用户取消');
    this.name = 'RequestCancelledError';
  }
}

const cloneTask = (task: Task): Task => ({
  ...task,
  fieldVersions: { ...task.fieldVersions },
});

const cloneTasks = (tasks: Task[]): Task[] => tasks.map(cloneTask);

const createId = (prefix: string) =>
  `${prefix}-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 8)}`;

const wait = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    if (signal?.aborted) {
      reject(new RequestCancelledError());
      return;
    }

    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', abort);
      resolve();
    }, ms);

    const abort = () => {
      clearTimeout(timer);
      reject(new RequestCancelledError());
    };

    signal?.addEventListener('abort', abort, { once: true });
  });

interface IdempotencyRecord {
  task: Task | null;
}

export interface ColleagueEdit {
  task: Task;
  field: TaskField;
  previousValue: string;
  nextValue: string;
}

export class MockTaskServer {
  private tasks: Task[];
  private idempotency = new Map<string, IdempotencyRecord>();

  constructor(tasks: Task[] = INITIAL_TASKS) {
    this.tasks = cloneTasks(tasks);
  }

  async listTasks(): Promise<Task[]> {
    await wait(120);
    return cloneTasks(this.tasks);
  }

  getTaskSnapshot(taskId: string): Task | undefined {
    const task = this.tasks.find((item) => item.id === taskId);
    return task ? cloneTask(task) : undefined;
  }

  async mutate(
    request: MutationRequest,
    config: SimulationConfig,
    signal?: AbortSignal,
  ): Promise<MutationResult> {
    await wait(config.latencyMs, signal);

    const replay = this.idempotency.get(request.idempotencyKey);
    if (replay) {
      return {
        task: replay.task ? cloneTask(replay.task) : null,
        tasks: cloneTasks(this.tasks),
        idempotentReplay: true,
      };
    }

    if (config.failNext) {
      if (request.kind === 'create' && request.draft) {
        const committed = this.commitCreate(request, request.draft);
        this.idempotency.set(request.idempotencyKey, {
          task: cloneTask(committed),
        });
      }
      throw new NetworkError();
    }

    let task: Task | null = null;

    if (request.kind === 'create' && request.draft) {
      task = this.commitCreate(request, request.draft);
    }

    if (request.kind === 'update' && request.draft) {
      task = this.commitUpdate(request.taskId, request.draft, request.actor);
    }

    if (request.kind === 'delete') {
      this.tasks = this.tasks.filter((item) => item.id !== request.taskId);
    }

    this.idempotency.set(request.idempotencyKey, {
      task: task ? cloneTask(task) : null,
    });

    return {
      task: task ? cloneTask(task) : null,
      tasks: cloneTasks(this.tasks),
      idempotentReplay: false,
    };
  }

  simulateColleagueEdit(
    taskId: string,
    preferredFields: TaskField[] = [],
  ): ColleagueEdit | null {
    const task = this.tasks.find((item) => item.id === taskId);
    if (!task) return null;

    const candidates: Array<{
      field: TaskField;
      next: (current: Task) => string;
    }> = [
      {
        field: 'title',
        next: (current) =>
          current.title.endsWith(' · 协作更新')
            ? current.title.replace(' · 协作更新', '')
            : `${current.title} · 协作更新`,
      },
      {
        field: 'status',
        next: (current) =>
          current.status === 'in_progress' ? 'review' : 'in_progress',
      },
      {
        field: 'assignee',
        next: (current) => (current.assignee === '唐知' ? '周可' : '唐知'),
      },
      {
        field: 'dueDate',
        next: (current) => {
          const date = new Date(`${current.dueDate}T12:00:00`);
          date.setDate(date.getDate() + 1);
          return date.toISOString().slice(0, 10);
        },
      },
      {
        field: 'priority',
        next: (current) => (current.priority === 'high' ? 'medium' : 'high'),
      },
    ];

    const preferredCandidates = candidates.filter((candidate) =>
      preferredFields.includes(candidate.field),
    );
    const pool =
      preferredCandidates.length > 0 ? preferredCandidates : candidates;
    const selected = pool[Math.floor(Math.random() * pool.length)];
    const previousValue = String(task[selected.field]);
    const nextValue = selected.next(task);
    const remoteTask: Task = {
      ...task,
      [selected.field]: nextValue,
      version: task.version + 1,
      fieldVersions: {
        ...task.fieldVersions,
        [selected.field]: task.fieldVersions[selected.field] + 1,
      },
      updatedAt: Date.now(),
      updatedBy: CONCURRENT_EDITOR,
    };

    this.tasks = this.tasks.map((item) =>
      item.id === taskId ? remoteTask : item,
    );

    return {
      task: cloneTask(remoteTask),
      field: selected.field,
      previousValue,
      nextValue,
    };
  }

  private commitCreate(request: MutationRequest, draft: TaskDraft): Task {
    const task: Task = {
      ...draft,
      id: createId('task'),
      version: 1,
      fieldVersions: {
        title: 1,
        assignee: 1,
        status: 1,
        priority: 1,
        dueDate: 1,
      },
      updatedAt: Date.now(),
      updatedBy: request.actor,
    };
    this.tasks = [task, ...this.tasks];
    return task;
  }

  private commitUpdate(
    taskId: string,
    draft: TaskDraft,
    actor: string,
  ): Task {
    const existing = this.tasks.find((item) => item.id === taskId);
    if (!existing) {
      throw new NetworkError('任务已在其他设备被删除', 'NOT_FOUND');
    }

    const changedFields = (Object.keys(draft) as TaskField[]).filter(
      (field) => draft[field] !== existing[field],
    );
    const fieldVersions = { ...existing.fieldVersions };
    changedFields.forEach((field) => {
      fieldVersions[field] += 1;
    });

    const updated: Task = {
      ...existing,
      ...draft,
      version: existing.version + 1,
      fieldVersions,
      updatedAt: Date.now(),
      updatedBy: actor,
    };

    this.tasks = this.tasks.map((item) =>
      item.id === taskId ? updated : item,
    );
    return updated;
  }
}

export const mockServer = new MockTaskServer();
