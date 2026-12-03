import { parseLocation, type HistoryAdapter, type ParsedLocation } from './types';

/** 真实浏览器历史适配器：基于 History API 与 popstate。 */
export class BrowserHistoryAdapter implements HistoryAdapter {
  constructor(private readonly win: Window = window) {}

  get location(): ParsedLocation {
    const { pathname, search, hash } = this.win.location;
    return parseLocation(`${pathname}${search}${hash}`);
  }

  get length(): number {
    return this.win.history.length;
  }

  push(url: string, state: unknown = { app: 'route-error-recovery' }): void {
    this.win.history.pushState(state, '', url);
  }

  replace(url: string, state: unknown = { app: 'route-error-recovery' }): void {
    this.win.history.replaceState(state, '', url);
  }

  back(): void {
    this.win.history.back();
  }

  reload(): void {
    this.win.location.reload();
  }

  subscribe(listener: () => void): () => void {
    this.win.addEventListener('popstate', listener);
    return () => this.win.removeEventListener('popstate', listener);
  }
}

interface MemoryEntry {
  url: string;
  state?: unknown;
}

/**
 * 内存历史适配器：供单元测试使用，同步触发订阅者，
 * 行为模拟 pushState / replaceState / back 与 popstate。
 */
export class MemoryHistoryAdapter implements HistoryAdapter {
  private entries: MemoryEntry[] = [{ url: '/' }];
  private index = 0;
  private listeners = new Set<() => void>();
  reloadCalls = 0;
  reloadSpy: () => void = () => {};

  get location(): ParsedLocation {
    return parseLocation(this.current().url);
  }

  get length(): number {
    return this.entries.length;
  }

  private current(): MemoryEntry {
    return this.entries[this.index];
  }

  push(url: string, state?: unknown): void {
    const normalized = parseLocation(url).url;
    this.entries = this.entries.slice(0, this.index + 1);
    this.entries.push({ url: normalized, state });
    this.index = this.entries.length - 1;
    // 与 history.pushState 一致：push 不触发 popstate，
    // 路由由调用方在导航后直接加载。
  }

  replace(url: string, state?: unknown): void {
    const normalized = parseLocation(url).url;
    this.entries[this.index] = { url: normalized, state };
    // replaceState 同样不触发 popstate。
  }

  back(): void {
    if (this.index > 0) {
      this.index -= 1;
      this.emit();
    }
  }

  /** 测试辅助：模拟浏览器前进。 */
  forward(): void {
    if (this.index < this.entries.length - 1) {
      this.index += 1;
      this.emit();
    }
  }

  reload(): void {
    this.reloadCalls += 1;
    this.reloadSpy();
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit(): void {
    for (const listener of [...this.listeners]) listener();
  }
}

/** 应用单例使用的浏览器历史。 */
export const browserHistory = new BrowserHistoryAdapter();
