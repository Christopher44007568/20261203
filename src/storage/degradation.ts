import type { CleanupCandidate, Snapshot } from './types.js';

/** 使用率达到该阈值即进入降级模式 */
export const DEGRADED_THRESHOLD = 0.9;

export function usageRatio(used: number, quota: number): number {
  return quota <= 0 ? 1 : used / quota;
}

export function isDegraded(used: number, quota: number): boolean {
  return usageRatio(used, quota) >= DEGRADED_THRESHOLD;
}

/**
 * 未导出的快照中，"唯一未导出版本"永远不得成为清理候选。
 * 若存在多个未导出快照，除最后一个（最新）外可被清理——
 * 但删除时仍会由 canDelete 再次校验，保证不变量成立。
 */
export function computeCleanupCandidates(snapshots: Snapshot[]): CleanupCandidate[] {
  const unexported = snapshots.filter((s) => !s.exported);
  const soleUnexportedId = unexported.length === 1 ? unexported[0]!.id : null;
  const newestUnexportedId =
    unexported.length > 0 ? unexported[unexported.length - 1]!.id : null;

  const candidates: CleanupCandidate[] = [];
  for (const snapshot of snapshots) {
    if (snapshot.exported) {
      candidates.push({ snapshot, reason: '已导出，可安全清理' });
      continue;
    }
    if (snapshot.id === soleUnexportedId || snapshot.id === newestUnexportedId) {
      continue;
    }
    candidates.push({ snapshot, reason: '存在更新的未导出版本' });
  }
  return candidates;
}

/**
 * 删除前的硬校验：不允许删除"唯一未导出版本"。
 * 返回 null 表示允许删除，否则返回拒绝原因。
 */
export function canDeleteSnapshot(snapshots: Snapshot[], id: string): string | null {
  const target = snapshots.find((s) => s.id === id);
  if (!target) return '快照不存在';
  if (!target.exported) {
    const unexportedCount = snapshots.filter((s) => !s.exported).length;
    if (unexportedCount <= 1) {
      return '该版本是唯一未导出版本，禁止清理，请先导出';
    }
  }
  return null;
}

/**
 * "仅保留未提交内容"策略的前置校验：
 * 存在任何未导出快照时拒绝执行，必须先导出。
 */
export function canKeepOnlyDraft(snapshots: Snapshot[]): string | null {
  const unexported = snapshots.filter((s) => !s.exported);
  if (unexported.length > 0) {
    return `仍有 ${unexported.length} 个未导出版本，请先执行"导出"策略`;
  }
  return null;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
