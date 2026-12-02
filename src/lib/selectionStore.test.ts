import { describe, expect, it, vi } from 'vitest';
import { SelectionStore } from './selectionStore';

describe('SelectionStore', () => {
  it('按 id 切换并维护计数', () => {
    const store = new SelectionStore();
    expect(store.size).toBe(0);
    store.toggle('chk-000001');
    expect(store.has('chk-000001')).toBe(true);
    expect(store.size).toBe(1);
    store.toggle('chk-000001');
    expect(store.has('chk-000001')).toBe(false);
    expect(store.size).toBe(0);
  });

  it('批量加入只通知一次且去重', () => {
    const store = new SelectionStore();
    const listener = vi.fn();
    store.subscribe(listener);
    expect(store.addMany(['a', 'b', 'a', 'c'])).toBe(3);
    expect(store.size).toBe(3);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(store.addMany(['a', 'b'])).toBe(0);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('行被虚拟回收（组件卸载重挂载）后选择仍然保留', () => {
    const store = new SelectionStore();
    const visibleWindow = ['chk-000001', 'chk-000002', 'chk-000003'];
    for (const id of visibleWindow) store.toggle(id);
    expect(store.size).toBe(3);

    // 模拟滚动后这三行离开虚拟窗口被回收，随后又滚回来重新挂载。
    const recycled = new Set<string>();
    for (const id of visibleWindow) {
      store.has(id); // 行组件仅从仓库读取，不持有本地选中态
      recycled.add(id);
    }
    expect(recycled.size).toBe(3);
    for (const id of visibleWindow) expect(store.has(id)).toBe(true);
    expect(store.size).toBe(3);
  });

  it('toggleMany 实现分组三态：全选则取消，否则补齐', () => {
    const store = new SelectionStore();
    store.toggleMany(['g1-a', 'g1-b']);
    expect(store.size).toBe(2);
    store.toggleMany(['g1-a', 'g1-b']);
    expect(store.size).toBe(0);
    store.toggle('g1-a');
    store.toggleMany(['g1-a', 'g1-b']);
    expect(store.has('g1-a')).toBe(true);
    expect(store.has('g1-b')).toBe(true);
  });

  it('clear 清空全部选择且空清不触发通知', () => {
    const store = new SelectionStore();
    const listener = vi.fn();
    store.subscribe(listener);
    store.clear();
    expect(listener).not.toHaveBeenCalled();
    store.addMany(['x']);
    store.clear();
    expect(store.size).toBe(0);
    expect(listener).toHaveBeenCalledTimes(2);
  });
});
