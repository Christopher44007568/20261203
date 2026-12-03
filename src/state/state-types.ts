import type { AdapterCallRecord, AdapterMode, ActivityEvent, Task } from '../adapter/types.js';

export type RegionId = 'tasks' | 'activity';

export type RegionStatus = 'idle' | 'loading' | 'ready' | 'error';

/** 一个数据区域（任务看板 / 活动流）独立的加载状态。 */
export interface RegionState<T> {
  status: RegionStatus;
  data: T[];
  error?: string;
  loadedAt?: number;
  /** 最近一次成功/失败加载时使用的适配器模式。 */
  mode?: AdapterMode;
}

export type OpType = 'create' | 'toggle' | 'rename' | 'delete';

export type OpStatus = 'pending' | 'succeeded' | 'failed' | 'canceled';

/** 写操作的可重试载荷；幂等键就是操作 id，跨重试保持不变。 */
export type OpPayload =
  | { kind: 'create'; title: string }
  | { kind: 'toggle'; id: string; done: boolean }
  | { kind: 'rename'; id: string; title: string }
  | { kind: 'delete'; id: string };

/** 操作台账记录：每个用户写操作一条，状态机驱动恢复策略。 */
export interface OpRecord {
  id: string;
  type: OpType;
  /** 受影响任务 id（create 时为乐观临时 id 的前缀来源）。 */
  targetId?: string;
  label: string;
  status: OpStatus;
  attempts: number;
  error?: string;
  createdAt: number;
  updatedAt: number;
  payload: OpPayload;
}

export type NoticeTone = 'info' | 'success' | 'warn' | 'error';

export interface Notice {
  id: number;
  tone: NoticeTone;
  text: string;
  createdAt: number;
}

export interface RecoveryState {
  running: boolean;
  at: number;
  count: number;
}

export interface AppState {
  mode: AdapterMode;
  delayMs: number;
  regions: {
    tasks: RegionState<Task>;
    activity: RegionState<ActivityEvent>;
  };
  /** 操作台账，最新在前。 */
  ops: OpRecord[];
  /** 适配器调用日志镜像，最新在前。 */
  calls: readonly AdapterCallRecord[];
  notices: Notice[];
  recovery: RecoveryState | null;
  switchedAt?: number;
}

export function createInitialState(delayMs: number): AppState {
  return {
    mode: 'sample',
    delayMs,
    regions: {
      tasks: { status: 'idle', data: [] },
      activity: { status: 'idle', data: [] },
    },
    ops: [],
    calls: [],
    notices: [],
    recovery: null,
  };
}
