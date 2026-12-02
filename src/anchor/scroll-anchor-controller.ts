import type { ReactiveController, ReactiveControllerHost } from 'lit';
import {
  buildFlatRows,
  computeRestoreScrollTop,
  resolveAnchor,
} from './anchor-logic.js';
import type {
  AnchorReason,
  AnchorSnapshot,
  FeedGroup,
  FeedItem,
  FlatRow,
  ResolveKind,
} from './types.js';

export interface RestoreOutcome {
  kind: ResolveKind;
  row: FlatRow;
  snapshot: AnchorSnapshot;
}

const ROW_KEY_ATTR = 'data-row-key';

/**
 * 长列表滚动锚点控制器。
 *
 * 职责：
 * - 监听滚动，持续记录“首可见行 + 视口偏移”锚点快照
 * - 数据变更后按快照恢复 scrollTop，保证可视内容不跳动
 * - 通过 ResizeObserver 补偿可视区上方行高变化带来的位移
 */
export class ScrollAnchorController implements ReactiveController {
  private container: HTMLElement | null = null;
  private rows: FlatRow[] = [];
  private resizeObserver: ResizeObserver | null = null;
  private readonly sizeBaseline = new Map<string, number>();
  private lastSnapshot: AnchorSnapshot | null = null;
  private restoring = false;
  private restoreFrame = 0;

  constructor(host: ReactiveControllerHost) {
    host.addController(this);
  }

  hostConnected(): void {
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(this.handleResize);
    }
  }

  hostDisconnected(): void {
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.sizeBaseline.clear();
    if (this.restoreFrame) cancelAnimationFrame(this.restoreFrame);
  }

  /** 绑定滚动容器（渲染后调用）。 */
  setContainer(container: HTMLElement | null): void {
    if (this.container === container) return;
    this.container = container;
    if (container) {
      container.addEventListener('scroll', this.handleScroll, { passive: true });
    }
  }

  /** 同步当前数据模型，并重新计算扁平行序列。 */
  setData(groups: readonly FeedGroup[], items: readonly FeedItem[]): FlatRow[] {
    this.rows = buildFlatRows(groups, items);
    return this.rows;
  }

  getRows(): readonly FlatRow[] {
    return this.rows;
  }

  getLastSnapshot(): AnchorSnapshot | null {
    return this.lastSnapshot;
  }

  /** 仅解析快照对应的行与回退类型，不读取/修改 DOM。 */
  resolvePending(snapshot: AnchorSnapshot): RestoreOutcome | null {
    if (this.rows.length === 0) return null;
    const resolved = resolveAnchor(this.rows, snapshot);
    if (!resolved) return null;
    return { kind: resolved.kind, row: resolved.row, snapshot };
  }

  /**
   * 在当前 DOM 中捕获锚点：取第一条与视口顶相交的行。
   * 列表为空或尚未渲染时回退到最近一次快照。
   */
  captureSnapshot(reason: AnchorReason): AnchorSnapshot | null {
    const container = this.container;
    if (!container || this.rows.length === 0) {
      return this.lastSnapshot;
    }

    const containerRect = container.getBoundingClientRect();
    const rowElements = Array.from(
      container.querySelectorAll<HTMLElement>(`[${ROW_KEY_ATTR}]`),
    );
    let anchorIndex = -1;
    let anchorElement: HTMLElement | undefined;

    // 使用视口坐标而非 offsetTop：sticky 分组头的 offsetTop 不随滚动变化，
    // 只有 getBoundingClientRect 能反映它被吸顶后的真实位置。
    const containerTop = containerRect.top;
    let intersectingIndex = -1;
    let intersectingElement: HTMLElement | undefined;
    for (const [index, element] of rowElements.entries()) {
      const rect = element.getBoundingClientRect();
      const isPinnedGroup =
        element.classList.contains('group-row') &&
        Math.abs(rect.top - containerTop) <= 0.5;
      if (isPinnedGroup || rect.bottom <= containerTop + 0.5) continue;
      if (intersectingIndex === -1) {
        intersectingIndex = index;
        intersectingElement = element;
      }
      if (rect.top >= containerTop - 0.5) {
        anchorIndex = index;
        anchorElement = element;
        break;
      }
    }

    if (anchorIndex === -1) {
      anchorIndex = intersectingIndex;
      anchorElement = intersectingElement;
    }

    if (anchorIndex === -1 && rowElements.length > 0) {
      anchorIndex = 0;
      anchorElement = rowElements[0];
    }

    if (anchorIndex === -1 || !anchorElement) {
      return this.lastSnapshot;
    }

    const row = this.rows[anchorIndex];
    if (!row) return this.lastSnapshot;

    const rect = anchorElement.getBoundingClientRect();
    const snapshot: AnchorSnapshot = {
      itemId: row.itemId,
      groupId: row.groupId,
      index: anchorIndex,
      offsetFromViewportTop: rect.top - containerRect.top,
      capturedAt: Date.now(),
      reason,
    };
    this.lastSnapshot = snapshot;
    return snapshot;
  }

  /**
   * 渲染完成后调用：为新行建立高度基线，并补齐观察。
   */
  syncObservedRows(): void {
    const container = this.container;
    if (!container) return;
    const rowElements = container.querySelectorAll<HTMLElement>(
      `[${ROW_KEY_ATTR}]`,
    );
    const liveKeys = new Set<string>();
    rowElements.forEach((element) => {
      const key = element.dataset.rowKey;
      if (!key) return;
      liveKeys.add(key);
      if (!this.sizeBaseline.has(key)) {
        this.sizeBaseline.set(key, element.offsetHeight);
      }
      this.resizeObserver?.observe(element);
    });
    for (const key of this.sizeBaseline.keys()) {
      if (!liveKeys.has(key)) this.sizeBaseline.delete(key);
    }
  }

  /**
   * 按快照恢复滚动位置。
   * 精确命中条目时保持原偏移；条目/分组缺失时回退到最近分组头。
   */
  restore(snapshot: AnchorSnapshot): RestoreOutcome | null {
    const container = this.container;
    if (!container || this.rows.length === 0) return null;

    const resolved = resolveAnchor(this.rows, snapshot);
    if (!resolved) return null;

    const element = container.querySelector<HTMLElement>(
      `[${ROW_KEY_ATTR}="${cssEscape(resolved.row.key)}"]`,
    );
    if (!element) return null;

    const maxScrollTop = container.scrollHeight - container.clientHeight;
    const target = computeRestoreScrollTop(
      element.offsetTop,
      resolved.desiredViewportOffset,
      maxScrollTop,
    );

    this.beginRestore();
    container.scrollTop = target;
    this.lastSnapshot = snapshot;
    this.rebaseline();
    return { kind: resolved.kind, row: resolved.row, snapshot };
  }

  private beginRestore(): void {
    this.restoring = true;
    if (this.restoreFrame) cancelAnimationFrame(this.restoreFrame);
    this.restoreFrame = requestAnimationFrame(() => {
      this.restoring = false;
      this.restoreFrame = 0;
    });
  }

  private rebaseline(): void {
    const container = this.container;
    if (!container) return;
    this.sizeBaseline.clear();
    container
      .querySelectorAll<HTMLElement>(`[${ROW_KEY_ATTR}]`)
      .forEach((element) => {
        const key = element.dataset.rowKey;
        if (key) this.sizeBaseline.set(key, element.offsetHeight);
      });
  }

  private readonly handleScroll = (): void => {
    if (this.restoring) return;
    this.captureSnapshot('scroll');
  };

  /**
   * 行高变化补偿：只有完全位于可视区上方的行高变化才会推动锚点，
   * 对这些 delta 调整 scrollTop，视觉内容即可保持不动。
   */
  private readonly handleResize: ResizeObserverCallback = (entries) => {
    const container = this.container;
    if (!container || this.restoring) {
      entries.forEach((entry) => {
        const target = entry.target as HTMLElement;
        const key = target.dataset.rowKey;
        if (key && !this.sizeBaseline.has(key)) {
          this.sizeBaseline.set(key, target.offsetHeight);
        }
      });
      return;
    }

    let delta = 0;
    for (const entry of entries) {
      const element = entry.target as HTMLElement;
      const key = element.dataset.rowKey;
      if (!key) continue;
      const previous = this.sizeBaseline.get(key);
      const current = element.offsetHeight;
      if (previous === undefined) {
        this.sizeBaseline.set(key, current);
        continue;
      }
      // ResizeObserver 可能先发出高度未变的布局确认通知，
      // 此时不能刷新基线，否则后续真实变化会被拆成两段而少算 delta。
      if (current === previous) continue;
      this.sizeBaseline.set(key, current);
      const isAboveViewport =
        element.getBoundingClientRect().bottom <=
        container.getBoundingClientRect().top + 0.5;
      if (isAboveViewport) delta += current - previous;
    }

    if (delta !== 0) {
      this.beginRestore();
      container.scrollTop += delta;
    }
  };
}

function cssEscape(value: string): string {
  if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') {
    return CSS.escape(value);
  }
  return value.replace(/(["\\])/g, '\\$1');
}
