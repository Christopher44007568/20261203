/**
 * 本地数据适配器的公共类型与错误定义。
 *
 * 页面（Lit 组件）只依赖 `DataAdapter` 接口与 Store，
 * 不感知数据来自固定样例、延迟模拟还是失败注入。
 */

/** 开发环境下适配器的三种工作模式。 */
export type AdapterMode = 'sample' | 'delay' | 'fail';

export const ADAPTER_MODES: readonly AdapterMode[] = ['sample', 'delay', 'fail'] as const;

export const MODE_LABEL: Record<AdapterMode, string> = {
  sample: '固定样例',
  delay: '延迟响应',
  fail: '失败响应',
};

export const MODE_DESCRIPTION: Record<AdapterMode, string> = {
  sample: '立即返回内置固定样例数据，用于正常开发与基线验证。',
  delay: '每次响应注入可配置延迟，用于观察加载态与在途操作。',
  fail: '所有请求被模拟拒绝，用于验证错误态、取消与恢复重试。',
};

/** 任务实体（固定样例与适配器内部存储共用）。 */
export interface Task {
  id: string;
  title: string;
  done: boolean;
  createdAt: number;
  updatedAt: number;
}

/** 第二个只读数据区域：适配器活动流。 */
export interface ActivityEvent {
  id: string;
  at: number;
  kind: 'seed' | 'task' | 'system';
  message: string;
}

export interface CreateTaskInput {
  title: string;
}

export interface UpdateTaskPatch {
  title?: string;
  done?: boolean;
}

export type AdapterCallStatus = 'ok' | 'error' | 'aborted';

/** 一次适配器调用的可观测记录，供“调用日志”面板展示。 */
export interface AdapterCallRecord {
  seq: number;
  method: string;
  mode: AdapterMode;
  requestId: string;
  /** 幂等键：同一业务操作的重试复用同一键。 */
  idempotencyKey?: string;
  startedAt: number;
  durationMs: number;
  status: AdapterCallStatus;
  errorCode?: string;
  errorMessage?: string;
  /** 命中适配器幂等缓存，未再次执行提交。 */
  replayed?: boolean;
}

/** 适配器模拟的业务失败（fail 模式或数据不存在）。 */
export class AdapterError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'AdapterError';
    this.code = code;
  }
}

/** 模式切换导致在途请求被中止时抛出。 */
export class OperationAbortedError extends Error {
  constructor(message = '请求因适配器模式切换被取消') {
    super(message);
    this.name = 'OperationAbortedError';
  }
}

export function isAbortError(error: unknown): boolean {
  if (error instanceof OperationAbortedError) return true;
  if (error instanceof DOMException && error.name === 'AbortError') return true;
  return false;
}

export function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return String(error);
}

/**
 * 数据适配器接口。所有方法都接受可选 `AbortSignal`，
 * 并为写操作要求稳定的幂等键。
 */
export interface DataAdapter {
  readonly mode: AdapterMode;
  listTasks(signal?: AbortSignal): Promise<Task[]>;
  listActivity(signal?: AbortSignal): Promise<ActivityEvent[]>;
  createTask(
    input: CreateTaskInput,
    idempotencyKey: string,
    signal?: AbortSignal,
  ): Promise<Task>;
  updateTask(
    id: string,
    patch: UpdateTaskPatch,
    idempotencyKey: string,
    signal?: AbortSignal,
  ): Promise<Task>;
  deleteTask(id: string, idempotencyKey: string, signal?: AbortSignal): Promise<void>;
}
