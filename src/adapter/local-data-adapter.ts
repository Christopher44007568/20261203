import { CallLog } from './call-log.js';
import {
  AdapterError,
  OperationAbortedError,
  type ActivityEvent,
  type AdapterCallRecord,
  type AdapterMode,
  type CreateTaskInput,
  type DataAdapter,
  type Task,
  type UpdateTaskPatch,
} from './types.js';
import { SAMPLE_ACTIVITY, SAMPLE_TASKS, cloneActivity, cloneTasks } from './sample-data.js';

export interface AdapterRuntimeConfig {
  mode: AdapterMode;
  /** delay 模式下的模拟延迟（毫秒）。 */
  delayMs: number;
  /** fail 模式下失败前的短暂等待，让错误态也有可观察的在途窗口。 */
  failDelayMs: number;
  /** sample 模式下的微小延迟，保证加载态代码路径同样被覆盖。 */
  sampleLatencyMs: number;
}

interface IdempotentEntry {
  method: string;
  result: unknown;
}

type CallOutcome =
  | { status: 'ok'; replayed?: boolean }
  | { status: 'error'; code: string; message: string }
  | { status: 'aborted'; code: string; message: string };

/**
 * 纯本地数据适配器：
 * - sample：返回固定样例；
 * - delay：按配置延迟后返回同样数据；
 * - fail：延迟后抛出 AdapterError；
 * 所有写操作在提交前检查 AbortSignal，并以幂等键去重。
 */
export class LocalDataAdapter implements DataAdapter {
  private tasks: Task[] = cloneTasks(SAMPLE_TASKS);
  private activity: ActivityEvent[] = cloneActivity(SAMPLE_ACTIVITY);
  private readonly idempotency = new Map<string, IdempotentEntry>();
  private requestCounter = 0;
  private taskIdCounter = 1005;
  private activityIdCounter = 2004;

  constructor(
    private config: AdapterRuntimeConfig,
    private readonly callLog: CallLog,
  ) {}

  get mode(): AdapterMode {
    return this.config.mode;
  }

  get runtimeConfig(): Readonly<AdapterRuntimeConfig> {
    return this.config;
  }

  setMode(mode: AdapterMode): void {
    this.config = { ...this.config, mode };
  }

  setDelayMs(delayMs: number): void {
    this.config = { ...this.config, delayMs };
  }

  /** 仅供自检脚本使用：当前幂等缓存条目数。 */
  getIdempotentKeyCount(): number {
    return this.idempotency.size;
  }

  async listTasks(signal?: AbortSignal): Promise<Task[]> {
    return this.execute('tasks.list', undefined, signal, () => cloneTasks(this.tasks));
  }

  async listActivity(signal?: AbortSignal): Promise<ActivityEvent[]> {
    return this.execute('activity.list', undefined, signal, () => cloneActivity(this.activity));
  }

  async createTask(
    input: CreateTaskInput,
    idempotencyKey: string,
    signal?: AbortSignal,
  ): Promise<Task> {
    const title = input.title.trim();
    if (!title) throw new AdapterError('VALIDATION_ERROR', '任务标题不能为空');
    return this.execute('task.create', idempotencyKey, signal, () => {
      const now = Date.now();
      const task: Task = {
        id: `t-${++this.taskIdCounter}`,
        title,
        done: false,
        createdAt: now,
        updatedAt: now,
      };
      this.tasks = [task, ...this.tasks];
      this.appendActivity('task', `新建任务「${title}」`);
      return cloneTasks([task])[0];
    });
  }

  async updateTask(
    id: string,
    patch: UpdateTaskPatch,
    idempotencyKey: string,
    signal?: AbortSignal,
  ): Promise<Task> {
    return this.execute('task.update', idempotencyKey, signal, () => {
      const index = this.tasks.findIndex((task) => task.id === id);
      if (index === -1) throw new AdapterError('NOT_FOUND', `任务 ${id} 不存在`);
      const current = this.tasks[index];
      const next: Task = {
        ...current,
        ...(patch.title !== undefined ? { title: patch.title.trim() } : {}),
        ...(patch.done !== undefined ? { done: patch.done } : {}),
        updatedAt: Date.now(),
      };
      this.tasks = this.tasks.map((task) => (task.id === id ? next : task));
      if (patch.done !== undefined && patch.done !== current.done) {
        this.appendActivity(
          'task',
          patch.done ? `任务「${next.title}」被标记完成` : `任务「${next.title}」被重新打开`,
        );
      }
      return { ...next };
    });
  }

  async deleteTask(id: string, idempotencyKey: string, signal?: AbortSignal): Promise<void> {
    await this.execute('task.delete', idempotencyKey, signal, () => {
      const target = this.tasks.find((task) => task.id === id);
      if (!target) throw new AdapterError('NOT_FOUND', `任务 ${id} 不存在`);
      this.tasks = this.tasks.filter((task) => task.id !== id);
      this.appendActivity('task', `任务「${target.title}」已删除`);
      return undefined;
    });
  }

  private appendActivity(kind: ActivityEvent['kind'], message: string): void {
    const event: ActivityEvent = {
      id: `a-${++this.activityIdCounter}`,
      at: Date.now(),
      kind,
      message,
    };
    this.activity = [event, ...this.activity].slice(0, 30);
  }

  private latencyForMode(mode: AdapterMode): number {
    switch (mode) {
      case 'sample':
        return this.config.sampleLatencyMs;
      case 'delay':
        return this.config.delayMs;
      case 'fail':
        return this.config.failDelayMs;
    }
  }

  /**
   * 统一执行管线：计时 → 可中止延迟 → 失败注入 → 幂等回放 → 提交 → 记录日志。
   * 日志在请求 settle 时恰好写入一次。
   */
  private async execute<T>(
    method: string,
    idempotencyKey: string | undefined,
    signal: AbortSignal | undefined,
    commit: () => T,
  ): Promise<T> {
    const requestId = `req-${++this.requestCounter}-${randomSuffix()}`;
    const startedAt = Date.now();
    const modeAtDispatch = this.config.mode;
    let settled = false;

    const writeLog = (outcome: CallOutcome): void => {
      if (settled) return;
      settled = true;
      const record: AdapterCallRecord = {
        seq: 0,
        method,
        mode: modeAtDispatch,
        requestId,
        idempotencyKey,
        startedAt,
        durationMs: Date.now() - startedAt,
        status: outcome.status,
        ...(outcome.status === 'ok' && outcome.replayed ? { replayed: true } : {}),
        ...(outcome.status !== 'ok'
          ? { errorCode: outcome.code, errorMessage: outcome.message }
          : {}),
      };
      this.callLog.append(record);
    };

    try {
      await waitForLatency(this.latencyForMode(modeAtDispatch), signal);
      if (signal?.aborted) throw new OperationAbortedError();

      if (modeAtDispatch === 'fail') {
        throw new AdapterError(
          'ADAPTER_FAILURE',
          `适配器处于「失败响应」模式，${method} 被模拟拒绝`,
        );
      }

      if (idempotencyKey) {
        const cached = this.idempotency.get(idempotencyKey);
        if (cached) {
          writeLog({ status: 'ok', replayed: true });
          return cached.result as T;
        }
      }

      const result = commit();
      if (idempotencyKey) {
        this.idempotency.set(idempotencyKey, { method, result });
      }
      writeLog({ status: 'ok' });
      return result;
    } catch (error) {
      if (error instanceof OperationAbortedError || isAbortLike(error, signal)) {
        writeLog({
          status: 'aborted',
          code: 'ABORTED',
          message: '模式切换中止了在途请求，未执行提交',
        });
        throw new OperationAbortedError();
      }
      if (error instanceof AdapterError) {
        writeLog({ status: 'error', code: error.code, message: error.message });
        throw error;
      }
      const message = error instanceof Error ? error.message : String(error);
      writeLog({ status: 'error', code: 'ADAPTER_INTERNAL', message });
      throw error;
    }
  }
}

function randomSuffix(): string {
  return Math.random().toString(36).slice(2, 8);
}

function isAbortLike(error: unknown, signal: AbortSignal | undefined): boolean {
  if (signal?.aborted) return true;
  return error instanceof DOMException && error.name === 'AbortError';
}

function waitForLatency(ms: number, signal: AbortSignal | undefined): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => {
      cleanup();
      resolve();
    }, ms);

    const onAbort = (): void => {
      clearTimeout(timer);
      cleanup();
      reject(new DOMException('The request was aborted', 'AbortError'));
    };

    const cleanup = (): void => {
      signal?.removeEventListener('abort', onAbort);
    };

    if (signal) {
      if (signal.aborted) {
        onAbort();
      } else {
        signal.addEventListener('abort', onAbort, { once: true });
      }
    }
  });
}
