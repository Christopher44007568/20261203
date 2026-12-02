import {
  canDeleteSnapshot,
  canKeepOnlyDraft,
  isDegraded,
} from './degradation.js';
import {
  QuotaExceededError,
  type FailedOperation,
  type SaveStatus,
  type Snapshot,
  type StoreState,
} from './types.js';

type Listener = (state: StoreState) => void;

let seq = 0;
function nextId(): string {
  seq += 1;
  return `snap-${Date.now()}-${seq}`;
}

function byteSize(content: string): number {
  return new TextEncoder().encode(content).length;
}

/**
 * 带配额限制的本地快照存储。
 * 核心不变量：
 * 1. 空间不足时保存失败，状态绝不进入 saved，草稿保留，失败操作入队待重试；
 * 2. 唯一未导出版本不可删除；
 * 3. 释放空间后可重试失败操作，成功后状态才变为 saved。
 */
export class SnapshotStore {
  private quota: number;
  private snapshots: Snapshot[] = [];
  private draft = '';
  private draftDirty = false;
  private saveStatus: SaveStatus = { kind: 'idle' };
  private failedOperation: FailedOperation | null = null;
  private listeners = new Set<Listener>();

  constructor(quota: number) {
    this.quota = quota;
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    listener(this.getState());
    return () => this.listeners.delete(listener);
  }

  getState(): StoreState {
    const used = this.usedBytes();
    return {
      quota: this.quota,
      used,
      snapshots: [...this.snapshots],
      draft: this.draft,
      draftDirty: this.draftDirty,
      saveStatus: this.saveStatus,
      failedOperation: this.failedOperation,
      degraded: isDegraded(used, this.quota) || this.failedOperation !== null,
    };
  }

  private usedBytes(): number {
    return this.snapshots.reduce((sum, s) => sum + s.size, 0);
  }

  private emit(): void {
    const state = this.getState();
    for (const listener of this.listeners) listener(state);
  }

  updateDraft(content: string): void {
    this.draft = content;
    this.draftDirty = true;
    if (this.saveStatus.kind === 'saved') {
      this.saveStatus = { kind: 'dirty' };
    }
    this.emit();
  }

  /** 尝试提交草稿为新快照。空间不足时进入失败态并登记待重试操作。 */
  commitDraft(): boolean {
    const size = byteSize(this.draft);
    const available = this.quota - this.usedBytes();
    this.saveStatus = { kind: 'saving' };
    if (size > available) {
      const reason = `空间不足：需要 ${size} B，仅剩 ${available} B（未保存）`;
      this.saveStatus = { kind: 'save-failed', reason, at: Date.now() };
      this.failedOperation = { kind: 'commit-draft', failedAt: Date.now(), reason };
      this.emit();
      return false;
    }
    this.snapshots.push({
      id: nextId(),
      label: `版本 ${this.snapshots.length + 1}`,
      createdAt: Date.now(),
      size,
      exported: false,
      content: this.draft,
    });
    this.draftDirty = false;
    this.saveStatus = { kind: 'saved', at: Date.now() };
    this.failedOperation = null;
    this.emit();
    return true;
  }

  /** 空间释放后重试失败的操作；成功才允许进入 saved。 */
  retryFailedOperation(): boolean {
    if (!this.failedOperation) return false;
    return this.commitDraft();
  }

  /** 导出指定快照（返回导出载荷），并标记为已导出。 */
  exportSnapshot(id: string): { filename: string; payload: string } | null {
    const snapshot = this.snapshots.find((s) => s.id === id);
    if (!snapshot) return null;
    snapshot.exported = true;
    this.emit();
    return {
      filename: `${snapshot.id}.json`,
      payload: JSON.stringify(snapshot, null, 2),
    };
  }

  /** 导出全部未导出快照，返回导出载荷列表。 */
  exportAllUnexported(): { filename: string; payload: string }[] {
    const results: { filename: string; payload: string }[] = [];
    for (const snapshot of this.snapshots) {
      if (!snapshot.exported) {
        snapshot.exported = true;
        results.push({
          filename: `${snapshot.id}.json`,
          payload: JSON.stringify(snapshot, null, 2),
        });
      }
    }
    this.emit();
    return results;
  }

  /** 删除快照；唯一未导出版本会被拒绝。返回实际释放的字节数。 */
  deleteSnapshots(ids: string[]): { freed: number; rejected: string[] } {
    let freed = 0;
    const rejected: string[] = [];
    for (const id of ids) {
      const refusal = canDeleteSnapshot(this.snapshots, id);
      if (refusal) {
        rejected.push(`${id}: ${refusal}`);
        continue;
      }
      const index = this.snapshots.findIndex((s) => s.id === id);
      if (index >= 0) {
        freed += this.snapshots[index]!.size;
        this.snapshots.splice(index, 1);
      }
    }
    this.emit();
    this.afterSpaceMaybeFreed(freed);
    return { freed, rejected };
  }

  /** 策略三：仅保留未提交内容（删除全部快照）。有未导出版本时拒绝。 */
  keepOnlyDraft(): { ok: boolean; freed: number; reason?: string } {
    const refusal = canKeepOnlyDraft(this.snapshots);
    if (refusal) return { ok: false, freed: 0, reason: refusal };
    const freed = this.usedBytes();
    this.snapshots = [];
    this.emit();
    this.afterSpaceMaybeFreed(freed);
    return { ok: true, freed };
  }

  /** 释放空间后，若存在失败操作则自动重试。 */
  private afterSpaceMaybeFreed(freed: number): void {
    if (freed > 0 && this.failedOperation) {
      this.retryFailedOperation();
    }
  }

  /** Demo 用：调整配额以模拟容量变化。 */
  setQuota(quota: number): void {
    this.quota = quota;
    this.emit();
  }

  /** Demo 用：填充无关数据占用空间。 */
  fillSpace(bytes: number): void {
    const filler: Snapshot = {
      id: nextId(),
      label: '其他应用数据',
      createdAt: Date.now(),
      size: bytes,
      exported: true,
      content: '',
    };
    this.snapshots.push(filler);
    this.emit();
  }
}

export { QuotaExceededError };
