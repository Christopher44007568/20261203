import { describe, expect, it, vi } from 'vitest';
import { UrlStateController } from './historySync';
import { createDefaultState } from './schema';
import type { HistoryPort, PageState } from './types';

/** 内存版 HistoryPort：记录所有写入，手动触发 popstate。 */
class MockHistoryPort implements HistoryPort {
  search: string;
  pushes: string[] = [];
  replaces: string[] = [];
  private popHandler: (() => void) | null = null;

  constructor(search = '') {
    this.search = search.startsWith('?') ? search : search ? `?${search}` : '';
  }

  getSearch(): string {
    return this.search;
  }

  push(url: string): void {
    this.pushes.push(url);
    this.search = url;
  }

  replace(url: string): void {
    this.replaces.push(url);
    this.search = url;
  }

  subscribePop(handler: () => void): () => void {
    this.popHandler = handler;
    return () => {
      this.popHandler = null;
    };
  }

  /** 模拟浏览器前进 / 后退后 URL 已变化，派发 popstate。 */
  firePop(newSearch: string): void {
    this.search = newSearch.startsWith('?') ? newSearch : `?${newSearch}`;
    this.popHandler?.();
  }
}

describe('UrlStateController 历史语义', () => {
  it('首次加载旧版 URL：仅 replace 规范化，不 push，提示进入快照', () => {
    const port = new MockHistoryPort('?ver=1&kw=退款&st=bogus');
    const controller = new UrlStateController(port);

    expect(port.pushes).toEqual([]);
    expect(port.replaces).toHaveLength(1);
    expect(port.replaces[0]).toContain('v=2');
    expect(port.replaces[0]).toContain('q=');
    expect(controller.getSnapshot().state.query).toBe('退款');
    expect(controller.getSnapshot().notices.some((n) => n.rawValue === 'bogus')).toBe(true);
    expect(controller.getSnapshot().migration?.fromVersion).toBe(1);
  });

  it('初始即为规范 URL 时不做任何历史写入', () => {
    const port = new MockHistoryPort('?v=2&q=hello');
    const controller = new UrlStateController(port);
    expect(port.pushes).toEqual([]);
    expect(port.replaces).toEqual([]);
    expect(controller.getSnapshot().state.query).toBe('hello');
  });

  it('离散用户操作默认 push 一个条目并发布新快照', () => {
    const port = new MockHistoryPort('?v=2');
    const controller = new UrlStateController(port);
    const listener = vi.fn();
    controller.subscribe(listener);

    const next: PageState = { ...createDefaultState(), statuses: ['open'] };
    controller.commit(next);

    expect(port.pushes).toHaveLength(1);
    expect(port.pushes[0]).toContain('status=open');
    expect(listener).toHaveBeenCalledTimes(1);
    expect(controller.getSnapshot().state.statuses).toEqual(['open']);
  });

  it('连续输入使用 replace，不增加历史条目', () => {
    const port = new MockHistoryPort('?v=2');
    const controller = new UrlStateController(port);

    for (const chunk of ['龙', '龙井', '龙井茶']) {
      controller.commit({ ...createDefaultState(), query: chunk }, 'replace');
    }
    expect(port.pushes).toEqual([]);
    expect(port.replaces).toHaveLength(3);
    expect(port.replaces.at(-1)).toContain(encodeURIComponent('龙井茶'));
  });

  it('popstate（前进/后退）只同步状态，绝不回写历史', () => {
    const port = new MockHistoryPort('?v=2&status=open');
    const controller = new UrlStateController(port);
    const pushesBefore = port.pushes.length;
    const replacesBefore = port.replaces.length;

    // 模拟后退到更早的规范链接
    port.firePop('?v=2');
    expect(controller.getSnapshot().state.statuses).toEqual([]);

    // 模拟前进到带筛选的链接
    port.firePop('?v=2&status=resolved&sort=title&dir=asc');
    const snap = controller.getSnapshot();
    expect(snap.state.statuses).toEqual(['resolved']);
    expect(snap.state.sortKey).toBe('title');
    expect(snap.state.sortDir).toBe('asc');

    // 关键不变量：遍历历史没有产生任何额外写入
    expect(port.pushes.length).toBe(pushesBefore);
    expect(port.replaces.length).toBe(replacesBefore);
  });

  it('popstate 遇到非法链接同样安全降级并携带提示', () => {
    const port = new MockHistoryPort('?v=2');
    const controller = new UrlStateController(port);
    port.firePop('?v=2&sort=evil');
    expect(controller.getSnapshot().state.sortKey).toBe('created_at');
    expect(controller.getSnapshot().notices.some((n) => n.rawValue === 'evil')).toBe(true);
    expect(port.pushes).toEqual([]);
  });

  it('关闭提示与一键清理使用 replace 且不改变合法状态', () => {
    const port = new MockHistoryPort('?ver=1&st=bogus');
    const controller = new UrlStateController(port);
    expect(controller.getSnapshot().notices.length).toBeGreaterThan(0);

    const firstNoticeId = controller.getSnapshot().notices[0].id;
    controller.dismissNotice(firstNoticeId);
    expect(controller.getSnapshot().notices.some((n) => n.id === firstNoticeId)).toBe(false);

    controller.cleanUrlAndDismiss();
    expect(controller.getSnapshot().notices).toEqual([]);
    expect(controller.getSnapshot().migration).toBeNull();
    // 构造时一次规范化 replace + 清理一次 replace；均不 push
    expect(port.pushes).toEqual([]);
    expect(port.replaces.length).toBe(2);
  });

  it('订阅取消后不再收到通知', () => {
    const port = new MockHistoryPort('?v=2');
    const controller = new UrlStateController(port);
    const listener = vi.fn();
    const unsubscribe = controller.subscribe(listener);
    unsubscribe();
    controller.commit(createDefaultState());
    expect(listener).not.toHaveBeenCalled();
  });
});
