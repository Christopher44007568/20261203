import { parseUrl, serializeState, type ParseUrlOptions } from './codec';
import type {
  HistoryMode,
  HistoryPort,
  MigrationReport,
  PageState,
  UrlNotice,
} from './types';

/** 浏览器 History 适配器：push/replace 都只改 URL，popstate 只通知不回写。 */
export function createBrowserHistoryPort(): HistoryPort {
  return {
    getSearch: () => window.location.search,
    push: (url) => {
      window.history.pushState({ urlStateSync: 1 }, '', url);
    },
    replace: (url) => {
      window.history.replaceState({ urlStateSync: 1 }, '', url);
    },
    subscribePop: (handler) => {
      window.addEventListener('popstate', handler);
      return () => window.removeEventListener('popstate', handler);
    },
  };
}

export interface ControllerSnapshot {
  state: PageState;
  notices: UrlNotice[];
  migration: MigrationReport | null;
  /** 每次发布递增，供 useSyncExternalStore 判断快照变化。 */
  revision: number;
}

/**
 * URL ↔ 页面状态的唯一协调者。
 *
 * 历史语义（对应验收要求）：
 * 1. 首次加载解析 URL；旧版 / 非法 / 非规范参数只通过 `replaceState` 清洗，
 *    不新增历史条目，提示逐条保留在快照中。
 * 2. 用户的离散操作默认 `pushState` 一个条目；连续输入（关键字）可用 `replace`
 *    合并到当前条目，避免逐键产生“额外历史”。
 * 3. 前进 / 后退触发 `popstate` 时只从 URL 读取状态，绝不调用 push/replace，
 *    因此不会产生额外历史或同步环。
 */
export class UrlStateController {
  private snapshot: ControllerSnapshot;
  private readonly listeners = new Set<() => void>();
  private readonly unsubscribePop: () => void;
  private disposed = false;

  constructor(
    private readonly port: HistoryPort,
    options: ParseUrlOptions = {},
  ) {
    const parsed = parseUrl(port.getSearch(), options);
    if (parsed.needsNormalization) {
      port.replace(parsed.canonicalSearch);
    }
    this.snapshot = {
      state: parsed.state,
      notices: parsed.notices,
      migration: parsed.migration,
      revision: 0,
    };
    this.unsubscribePop = port.subscribePop(() => this.handlePop());
  }

  getSnapshot = (): ControllerSnapshot => this.snapshot;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  /** 用户操作提交新状态，并按 mode 写入一条历史。 */
  commit(next: PageState, mode: HistoryMode = 'push'): void {
    const url = serializeState(next);
    if (mode === 'push') {
      this.port.push(url);
    } else {
      this.port.replace(url);
    }
    this.publish({
      state: next,
      notices: this.snapshot.notices,
      migration: this.snapshot.migration,
    });
  }

  dismissNotice(id: string): void {
    if (!this.snapshot.notices.some((notice) => notice.id === id)) return;
    this.publish({ ...this.snapshot, notices: this.snapshot.notices.filter((n) => n.id !== id) });
  }

  dismissAllNotices(): void {
    if (this.snapshot.notices.length === 0) return;
    this.publish({ ...this.snapshot, notices: [] });
  }

  /** 可恢复动作：以当前合法状态重写规范链接并清空提示（replace，不增历史）。 */
  cleanUrlAndDismiss(): void {
    this.port.replace(serializeState(this.snapshot.state));
    this.publish({ ...this.snapshot, notices: [], migration: null });
  }

  dispose(): void {
    this.disposed = true;
    this.unsubscribePop();
    this.listeners.clear();
  }

  private handlePop(): void {
    if (this.disposed) return;
    const parsed = parseUrl(this.port.getSearch());
    this.publish({
      state: parsed.state,
      notices: parsed.notices,
      migration: parsed.migration,
    });
  }

  private publish(next: Omit<ControllerSnapshot, 'revision'>): void {
    this.snapshot = { ...next, revision: this.snapshot.revision + 1 };
    for (const listener of this.listeners) listener();
  }
}
