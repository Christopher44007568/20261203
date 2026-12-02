/** 已提交的快照版本 */
export interface Snapshot {
  id: string;
  label: string;
  createdAt: number;
  /** 占用字节数 */
  size: number;
  /** 是否已导出到外部文件 */
  exported: boolean;
  content: string;
}

/** 保存状态机：失败时绝不允许停留在 saved */
export type SaveStatus =
  | { kind: 'idle' }
  | { kind: 'dirty' }
  | { kind: 'saving' }
  | { kind: 'saved'; at: number }
  | { kind: 'save-failed'; reason: string; at: number };

/** 因空间不足而失败、待空间释放后重试的操作 */
export interface FailedOperation {
  kind: 'commit-draft';
  failedAt: number;
  reason: string;
}

export type StrategyId = 'export' | 'clean-snapshots' | 'keep-only-draft';

export interface CleanupCandidate {
  snapshot: Snapshot;
  /** 展示用：为何可以被清理 */
  reason: string;
}

export interface StoreState {
  quota: number;
  used: number;
  snapshots: Snapshot[];
  draft: string;
  draftDirty: boolean;
  saveStatus: SaveStatus;
  failedOperation: FailedOperation | null;
  /** 是否处于降级模式（接近或超过容量上限） */
  degraded: boolean;
}

export class QuotaExceededError extends Error {
  constructor(
    message: string,
    public readonly required: number,
    public readonly available: number,
  ) {
    super(message);
    this.name = 'QuotaExceededError';
  }
}
