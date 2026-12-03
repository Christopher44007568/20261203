import { afterEach, describe, expect, it, vi } from 'vitest';
import { get } from 'svelte/store';
import { createNotificationStore } from '../src/lib/network/notifications';

describe('notification store', () => {
  afterEach(() => vi.useRealTimers());

  it('相同 topic 的连续通知只替换不叠加', () => {
    const store = createNotificationStore();
    store.push({ topic: 'connectivity', title: '断网', sticky: true });
    store.push({ topic: 'connectivity', title: '重连中', sticky: true });
    store.push({ topic: 'connectivity', title: '断网', sticky: true });

    const items = get(store.notifications);
    expect(items).toHaveLength(1);
    expect(items[0]?.title).toBe('断网');
  });

  it('不同 topic 的通知可以并存', () => {
    const store = createNotificationStore();
    store.push({ topic: 'connectivity', title: '断网', sticky: true });
    store.push({ topic: 'queue-op-1', title: '已暂存' });

    expect(get(store.notifications)).toHaveLength(2);
  });

  it('非粘性通知按 ttl 自动消失，粘性通知保留', () => {
    vi.useFakeTimers();
    const store = createNotificationStore();
    store.push({ topic: 'banner', title: '横幅', sticky: true });
    store.push({ topic: 'toast', title: '提示', ttlMs: 1000 });

    vi.advanceTimersByTime(1001);
    const items = get(store.notifications);
    expect(items).toHaveLength(1);
    expect(items[0]?.topic).toBe('banner');
  });

  it('同主题替换时重置自动关闭计时', () => {
    vi.useFakeTimers();
    const store = createNotificationStore();
    store.push({ topic: 't', title: '第一次', ttlMs: 1000 });
    vi.advanceTimersByTime(800);
    store.push({ topic: 't', title: '第二次', ttlMs: 1000 });
    vi.advanceTimersByTime(800);
    expect(get(store.notifications)).toHaveLength(1);
    vi.advanceTimersByTime(300);
    expect(get(store.notifications)).toHaveLength(0);
  });

  it('dismissTopic 只清除指定主题', () => {
    const store = createNotificationStore();
    store.push({ topic: 'a', title: 'A', sticky: true });
    store.push({ topic: 'b', title: 'B', sticky: true });
    store.dismissTopic('a');

    const items = get(store.notifications);
    expect(items).toHaveLength(1);
    expect(items[0]?.topic).toBe('b');
  });
});
