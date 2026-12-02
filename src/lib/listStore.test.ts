import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRecords } from './data';
import { ListStore } from './listStore.svelte';

describe('ListStore 草稿、展开与持久化', () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
  });

  function flushPersist(store: ListStore) {
    vi.advanceTimersByTime(200);
    return store;
  }

  it('展开与固定状态写入 sessionStorage，重建 store 后恢复', () => {
    const records = createRecords(8);
    const store = new ListStore(records);
    store.toggleExpand(records[2].id);
    store.togglePin(records[4].id);
    flushPersist(store);

    const restored = new ListStore(createRecords(8));
    expect(restored.getState(records[2].id).expanded).toBe(true);
    expect(restored.getState(records[4].id).pinned).toBe(true);
    expect(restored.pinnedRecords.map((record) => record.id)).toEqual([records[4].id]);
  });

  it('未提交草稿与编辑态在滚动离开（重建 store）后恢复', () => {
    const records = createRecords(8);
    const store = new ListStore(records);
    const id = records[1].id;
    store.startEdit(id);
    store.updateDraft(id, 'title', '未保存的新标题');
    store.updateDraft(id, 'progress', 73);
    flushPersist(store);

    const restored = new ListStore(createRecords(8));
    const state = restored.getState(id);
    expect(state.editing).toBe(true);
    expect(state.expanded).toBe(true);
    expect(state.draft.title).toBe('未保存的新标题');
    expect(state.draft.progress).toBe(73);
    // 原始记录未被污染。
    expect(restored.getRecord(id).title).not.toBe('未保存的新标题');
  });

  it('取消编辑后草稿被重置，不再持久化编辑态', () => {
    const records = createRecords(4);
    const store = new ListStore(records);
    const id = records[0].id;
    store.startEdit(id);
    store.updateDraft(id, 'title', '临时内容');
    store.cancelEdit(id);
    flushPersist(store);

    const restored = new ListStore(createRecords(4));
    expect(restored.getState(id).editing).toBe(false);
    expect(restored.getState(id).draft.title).toBe(records[0].title);
  });

  it('保存成功：记录更新并退出编辑态', async () => {
    vi.useRealTimers();
    const records = createRecords(4);
    const store = new ListStore(records);
    const id = records[1].id;
    store.startEdit(id);
    store.updateDraft(id, 'title', '已保存的标题');

    const ok = await store.save(id);
    expect(ok).toBe(true);
    expect(store.getRecord(id).title).toBe('已保存的标题');
    expect(store.getState(id).editing).toBe(false);
  });

  it('字段校验失败：保持编辑态并暴露具体字段错误', async () => {
    vi.useRealTimers();
    const records = createRecords(4);
    const store = new ListStore(records);
    const id = records[0].id;
    store.startEdit(id);
    store.updateDraft(id, 'title', '   ');
    store.updateDraft(id, 'progress', 150);

    const ok = await store.save(id);
    expect(ok).toBe(false);
    const state = store.getState(id);
    expect(state.editing).toBe(true);
    expect(state.fieldErrors.title).toContain('标题');
    expect(state.fieldErrors.progress).toContain('进度');
    expect(state.saveError).toBeTruthy();
    // 草稿仍然保留，用户可继续修正。
    expect(state.draft.progress).toBe(150);
  });

  it('服务端拒绝（标题含 fail）：错误落到具体字段且保持编辑态', async () => {
    vi.useRealTimers();
    const records = createRecords(4);
    const store = new ListStore(records);
    const id = records[2].id;
    store.startEdit(id);
    store.updateDraft(id, 'title', 'will fail now');

    const ok = await store.save(id);
    expect(ok).toBe(false);
    expect(store.getState(id).editing).toBe(true);
    expect(store.getState(id).fieldErrors.title).toContain('fail');
  });

  it('修改字段时清除该字段上一次的错误提示', () => {
    const records = createRecords(4);
    const store = new ListStore(records);
    const id = records[0].id;
    const state = store.getState(id);
    state.fieldErrors = { title: '旧错误', notes: '备注错误' };
    store.updateDraft(id, 'title', '新输入');
    expect(store.getState(id).fieldErrors.title).toBeUndefined();
    expect(store.getState(id).fieldErrors.notes).toBe('备注错误');
  });
});
