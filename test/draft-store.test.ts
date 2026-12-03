import { beforeEach, describe, expect, it } from 'vitest';
import { DraftStore } from '../src/lib/draft-store.js';
import type { ExportPayload, StorageAdapter } from '../src/types.js';

class MemoryStorage implements StorageAdapter {
  private map = new Map<string, string>();
  getItem(key: string): string | null {
    return this.map.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
}

function makeStore(limitBytes = 4096, maxVersions = 5) {
  let clock = 1_000;
  let counter = 0;
  const storage = new MemoryStorage();
  const store = new DraftStore({
    storage,
    storageKey: 'test:drafts',
    storageLimitBytes: limitBytes,
    maxVersions,
    debounceMs: 0,
    now: () => clock,
    idFactory: () => `id-${Math.random().toString(36).slice(2, 8)}-${++counter}`,
  });
  return {
    store,
    storage,
    advance(ms: number) {
      clock += ms;
    },
  };
}

describe('DraftStore 多会话草稿', () => {
  let harness: ReturnType<typeof makeStore>;
  beforeEach(() => {
    harness = makeStore();
  });

  it('创建多个独立会话并保存最后焦点、筛选与未提交输入', () => {
    const first = harness.store.createSession('周报');
    const second = harness.store.createSession('设计稿');
    harness.advance(500);
    harness.store.touch(first.id);
    harness.store.updateMeta(first.id, { filter: '风险', filterMode: 'contains' });
    harness.store.updatePending(first.id, '尚未提交的段落');
    harness.store.updatePending(second.id, '另一个会话的输入');
    harness.store.flush();

    const reloaded = new DraftStore({
      storage: harness.storage,
      storageKey: 'test:drafts',
      debounceMs: 0,
    });
    const restoredFirst = reloaded.getSession(first.id)!;
    const restoredSecond = reloaded.getSession(second.id)!;

    expect(restoredFirst.pendingInput).toBe('尚未提交的段落');
    expect(restoredFirst.filter).toBe('风险');
    expect(restoredFirst.filterMode).toBe('contains');
    expect(restoredFirst.lastFocus).toBeGreaterThan(restoredSecond.lastFocus);
    expect(restoredSecond.pendingInput).toBe('另一个会话的输入');
  });

  it('提交草稿会生成带时间戳的版本并清空未提交输入', () => {
    const session = harness.store.createSession();
    harness.store.updatePending(session.id, '第一版正文');
    const first = harness.store.saveDraft(session.id);
    harness.advance(1000);
    harness.store.updatePending(session.id, '第二版正文');
    const second = harness.store.saveDraft(session.id);

    expect(first.kind).toBe('saved');
    expect(second.kind).toBe('saved');
    const saved = harness.store.getSession(session.id)!;
    expect(saved.content).toBe('第二版正文');
    expect(saved.pendingInput).toBe('');
    expect(saved.versions).toHaveLength(2);
    expect(saved.versions[0].content).toBe('第一版正文');
    expect(saved.versions[1].createdAt).toBeLessThan(saved.versions[0].createdAt);
  });

  it('恢复一个会话不会影响其他草稿', () => {
    const target = harness.store.createSession('目标');
    const other = harness.store.createSession('其它');
    harness.store.updatePending(target.id, '目标内容');
    harness.store.saveDraft(target.id);
    harness.store.updatePending(other.id, '其它内容');
    harness.store.saveDraft(other.id);
    harness.store.updatePending(target.id, '目标新内容');
    harness.store.saveDraft(target.id);

    const oldVersion = harness.store.getSession(target.id)!.versions[0];
    harness.store.restoreVersion(target.id, oldVersion.id);

    expect(harness.store.getSession(target.id)!.content).toBe('目标内容');
    expect(harness.store.getSession(other.id)!.content).toBe('其它内容');
    expect(harness.store.getSession(other.id)!.versions).toHaveLength(1);
  });

  it('恢复旧版本前创建快照，当前草稿仍可回退', () => {
    const session = harness.store.createSession();
    harness.store.updatePending(session.id, 'v1');
    harness.store.saveDraft(session.id);
    harness.advance(100);
    harness.store.updatePending(session.id, 'v2 当前草稿');
    harness.store.saveDraft(session.id);
    const original = harness.store.getSession(session.id)!;
    const targetVersion = original.versions.find((version) => version.content === 'v1')!;

    const restored = harness.store.restoreVersion(session.id, targetVersion.id)!;
    expect(restored.content).toBe('v1');
    expect(restored.versions[0].label).toBe('恢复前自动快照');
    expect(restored.versions[0].content).toBe('v2 当前草稿');

    const undone = harness.store.undoRestore(session.id)!;
    expect(undone.content).toBe('v2 当前草稿');
  });

  it('丢弃单个会话不影响其它草稿', () => {
    const first = harness.store.createSession('保留');
    const second = harness.store.createSession('丢弃');
    expect(harness.store.discardSession(second.id)).toBe(true);
    const ids = harness.store.listSessions().map((session) => session.id);
    expect(ids).toEqual([first.id]);
  });

  it('超过存储上限时返回可导出的清理候选', () => {
    const tight = makeStore(120);
    const one = tight.store.createSession('大草稿');
    tight.store.updatePending(one.id, 'x'.repeat(300));
    const outcome = tight.store.saveDraft(one.id);

    expect(outcome.kind).toBe('saved');
    if (outcome.kind !== 'saved') return;
    expect(outcome.overLimit).toBe(true);
    expect(outcome.candidates.length).toBeGreaterThan(0);
    expect(outcome.candidates[0]).toHaveProperty('reason');

    const exported: ExportPayload = JSON.parse(tight.store.exportAsJson([one.id]));
    expect(exported.sessions[0].id).toBe(one.id);
  });

  it('写入抛出配额错误时回滚内存状态并给出候选', () => {
    const storage = new MemoryStorage();
    let writes = 0;
    const originalSet = storage.setItem.bind(storage);
    storage.setItem = (key: string, value: string) => {
      writes += 1;
      if (writes > 1) throw new DOMException('配额不足', 'QuotaExceededError');
      originalSet(key, value);
    };
    const store = new DraftStore({
      storage,
      storageKey: 'test:drafts',
      storageLimitBytes: 10,
      debounceMs: 0,
    });
    const session = store.createSession();
    store.updatePending(session.id, '失败的内容');
    const outcome = store.saveDraft(session.id);

    expect(outcome.kind).toBe('quota-exceeded');
    const current = store.getSession(session.id)!;
    expect(current.content).toBe('');
    expect(current.pendingInput).toBe('失败的内容');
    expect(current.versions).toHaveLength(0);
  });

  it('版本数量超过上限时修剪最旧版本', () => {
    const capped = makeStore(4096, 3);
    const session = capped.store.createSession();
    for (let index = 0; index < 5; index += 1) {
      capped.advance(10);
      capped.store.updatePending(session.id, `内容 ${index}`);
      capped.store.saveDraft(session.id);
    }
    const saved = capped.store.getSession(session.id)!;
    expect(saved.versions).toHaveLength(3);
    expect(saved.versions.map((version) => version.content)).not.toContain('内容 0');
  });

  it('导出再导入可以恢复草稿，重复 id 自动重新分配', () => {
    const session = harness.store.createSession('迁移');
    harness.store.updatePending(session.id, '待迁移');
    harness.store.saveDraft(session.id);
    const payload: ExportPayload = JSON.parse(harness.store.exportAsJson());

    const target = makeStore();
    const firstCount = target.store.importSessions(payload);
    const secondCount = target.store.importSessions(payload);
    expect(firstCount).toBe(1);
    expect(secondCount).toBe(1);
    expect(target.store.listSessions()).toHaveLength(2);
  });
});
