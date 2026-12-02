import { describe, expect, it } from 'vitest';
import {
  canDeleteSnapshot,
  canKeepOnlyDraft,
  computeCleanupCandidates,
} from '../src/storage/degradation.js';
import { SnapshotStore } from '../src/storage/store.js';

function makeStore(quota = 1024) {
  return new SnapshotStore(quota);
}

describe('空间不足时的保存诚实性', () => {
  it('保存失败时状态绝不进入 saved，草稿保留，失败操作入队', () => {
    const store = makeStore(100);
    store.updateDraft('x'.repeat(200));
    const ok = store.commitDraft();
    const state = store.getState();

    expect(ok).toBe(false);
    expect(state.saveStatus.kind).toBe('save-failed');
    expect(state.saveStatus.kind).not.toBe('saved');
    expect(state.draft).toBe('x'.repeat(200));
    expect(state.draftDirty).toBe(true);
    expect(state.failedOperation?.kind).toBe('commit-draft');
    expect(state.degraded).toBe(true);
  });

  it('释放空间后失败操作可重试，成功后才进入 saved', () => {
    const store = makeStore(100);
    store.updateDraft('x'.repeat(90));
    store.commitDraft();
    store.updateDraft('y'.repeat(50));
    expect(store.commitDraft()).toBe(false);

    store.exportAllUnexported();
    const { snapshots } = store.getState();
    const { freed } = store.deleteSnapshots(snapshots.map((s) => s.id));
    expect(freed).toBeGreaterThan(0);

    const state = store.getState();
    expect(state.failedOperation).toBeNull();
    expect(state.saveStatus.kind).toBe('saved');
    expect(state.snapshots.some((s) => s.content === 'y'.repeat(50))).toBe(true);
  });

  it('扩容后手动重试失败操作也能恢复', () => {
    const store = makeStore(50);
    store.updateDraft('z'.repeat(80));
    expect(store.commitDraft()).toBe(false);

    store.setQuota(1024);
    expect(store.retryFailedOperation()).toBe(true);
    expect(store.getState().saveStatus.kind).toBe('saved');
  });
});

describe('清理候选保护唯一未导出版本', () => {
  it('唯一未导出版本不出现在候选中，且删除被拒绝', () => {
    const store = makeStore();
    store.updateDraft('only one');
    store.commitDraft();
    const { snapshots } = store.getState();

    const candidates = computeCleanupCandidates(snapshots);
    expect(candidates).toHaveLength(0);

    const refusal = canDeleteSnapshot(snapshots, snapshots[0]!.id);
    expect(refusal).toContain('唯一未导出版本');

    const result = store.deleteSnapshots([snapshots[0]!.id]);
    expect(result.freed).toBe(0);
    expect(result.rejected).toHaveLength(1);
    expect(store.getState().snapshots).toHaveLength(1);
  });

  it('导出后该版本即可被清理', () => {
    const store = makeStore();
    store.updateDraft('export me');
    store.commitDraft();
    store.exportAllUnexported();

    const { snapshots } = store.getState();
    const candidates = computeCleanupCandidates(snapshots);
    expect(candidates.map((c) => c.snapshot.id)).toContain(snapshots[0]!.id);

    const result = store.deleteSnapshots([snapshots[0]!.id]);
    expect(result.freed).toBeGreaterThan(0);
    expect(store.getState().snapshots).toHaveLength(0);
  });

  it('多个未导出版本时，最新的未导出版本仍受保护', () => {
    const store = makeStore();
    store.updateDraft('v1');
    store.commitDraft();
    store.updateDraft('v2 longer');
    store.commitDraft();

    const { snapshots } = store.getState();
    const candidates = computeCleanupCandidates(snapshots);
    const candidateIds = candidates.map((c) => c.snapshot.id);
    expect(candidateIds).toContain(snapshots[0]!.id);
    expect(candidateIds).not.toContain(snapshots[1]!.id);
  });
});

describe('仅保留未提交内容策略', () => {
  it('存在未导出版本时拒绝执行', () => {
    const store = makeStore();
    store.updateDraft('unexported');
    store.commitDraft();

    expect(canKeepOnlyDraft(store.getState().snapshots)).not.toBeNull();
    const result = store.keepOnlyDraft();
    expect(result.ok).toBe(false);
    expect(store.getState().snapshots).toHaveLength(1);
  });

  it('全部导出后可执行，删除所有快照但保留草稿', () => {
    const store = makeStore();
    store.updateDraft('v1');
    store.commitDraft();
    store.updateDraft('draft in progress');
    store.exportAllUnexported();

    const result = store.keepOnlyDraft();
    expect(result.ok).toBe(true);
    expect(result.freed).toBeGreaterThan(0);

    const state = store.getState();
    expect(state.snapshots).toHaveLength(0);
    expect(state.draft).toBe('draft in progress');
    expect(state.draftDirty).toBe(true);
  });
});
