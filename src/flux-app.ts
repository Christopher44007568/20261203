import { html, LitElement } from 'lit';
import { customElement, query, state } from 'lit/decorators.js';
import { repeat } from 'lit/directives/repeat.js';
import './note-card';
import { appStyles } from './app-styles';
import {
  ALL_NOTES,
  createInsertedNotes,
  type NoteItem,
} from './data';
import {
  captureViewportAnchor,
  computeMasonryLayout,
  getVirtualEntries,
  resolveAnchoredScroll,
  type LayoutEntry,
  type MasonryLayout,
  type ViewportAnchor,
} from './layout';

const INITIAL_BATCH = 48;
const LOAD_BATCH = 18;
const GAP = 16;
const PADDING = 16;
const INSERT_COUNT = 3;
const OVERSCAN = 280;
const COLUMN_COLORS = ['#b9a15d', '#bd573a', '#73977e', '#718aa2'];

interface HeightDetail {
  id: string;
  height: number;
}

interface AnchorDisplay {
  id: string;
  offset: number;
}

export interface MasonryDiagnostics {
  columns: number;
  loaded: number;
  rendered: number;
  measured: number;
  contentHeight: number;
  scrollHeight: number;
  columnHeights: number[];
  columnItemCounts: number[];
  checksum: string;
  scrollTop: number;
  viewportHeight: number;
  anchor: AnchorDisplay | null;
  compensation: number;
  revision: number;
}

@customElement('flux-app')
export class FluxApp extends LitElement {
  static styles = appStyles;

  @state()
  private items: NoteItem[] = ALL_NOTES.slice(0, INITIAL_BATCH);

  @state()
  private columns = 3;

  @state()
  private layout: MasonryLayout = computeMasonryLayout([], {
    columns: 3,
    width: 0,
    gap: GAP,
    padding: PADDING,
  });

  @state()
  private virtualEntries: LayoutEntry[] = [];

  @state()
  private scrollOffset = 0;

  @state()
  private viewportHeight = 0;

  @state()
  private anchorDisplay: AnchorDisplay | null = null;

  @state()
  private compensation = 0;

  @state()
  private revision = 0;

  @state()
  private status = 'READY';

  @state()
  private toast = '';

  @state()
  private loading = false;

  @state()
  private heightWave = 0;

  @query('#canvas-viewport')
  private viewport!: HTMLElement;

  private readonly measuredHeights = new Map<string, number>();
  private viewportWidth = 0;
  private nextBatchStart = INITIAL_BATCH;
  private insertSerial = 0;
  private taskQueue: Promise<void> = Promise.resolve();
  private layoutQueue: Promise<void> = Promise.resolve();
  private resizeObserver?: ResizeObserver;
  private scrollFrame = 0;
  private suppressScroll = false;
  private toastTimer = 0;
  private toastSequence = 0;
  private stickyAnchor: ViewportAnchor | null = null;

  protected firstUpdated(): void {
    this.viewportWidth = this.viewport.clientWidth;
    this.viewportHeight = this.viewport.clientHeight;
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.viewport);
    this.enqueueLayout(null);
    window.fluxMasonry = this;
  }

  disconnectedCallback(): void {
    this.resizeObserver?.disconnect();
    cancelAnimationFrame(this.scrollFrame);
    window.clearTimeout(this.toastTimer);
    if (window.fluxMasonry === this) {
      window.fluxMasonry = undefined;
    }
    super.disconnectedCallback();
  }

  public getDiagnostics(): MasonryDiagnostics {
    return {
      columns: this.columns,
      loaded: this.items.length,
      rendered: this.virtualEntries.length,
      measured: this.measuredHeights.size,
      contentHeight: Math.round(this.layout.contentHeight),
      scrollHeight: Math.round(this.layout.scrollHeight),
      columnHeights: this.layout.columnHeights.map((height) => Math.round(height)),
      columnItemCounts: [...this.layout.columnItemCounts],
      checksum: this.layout.checksum,
      scrollTop: Math.round(this.viewport?.scrollTop ?? this.scrollOffset),
      viewportHeight: Math.round(this.viewport?.clientHeight ?? this.viewportHeight),
      anchor: this.anchorDisplay ? { ...this.anchorDisplay } : null,
      compensation: Math.round(this.compensation),
      revision: this.revision,
    };
  }

  private enqueueTask(task: () => Promise<void>): void {
    this.taskQueue = this.taskQueue.then(task, task).catch((error: unknown) => {
      console.error('[flux-masonry] layout task failed', error);
    });
  }

  private enqueueLayout(anchor: ViewportAnchor | null): void {
    const task = this.layoutQueue.then(() => this.commitLayout(anchor), () =>
      this.commitLayout(anchor),
    );
    this.layoutQueue = task.catch((error: unknown) => {
      console.error('[flux-masonry] layout commit failed', error);
    });
  }

  private recomputeLayout(): void {
    this.layout = computeMasonryLayout(
      this.items.map((item) => ({
        id: item.id,
        estimateHeight: item.estimateHeight,
        measuredHeight: this.measuredHeights.get(item.id),
      })),
      {
        columns: this.columns,
        width: this.viewportWidth,
        gap: GAP,
        padding: PADDING,
      },
    );
  }

  private captureAnchor(): ViewportAnchor | null {
    return captureViewportAnchor(
      this.layout,
      this.viewport.scrollTop,
      this.viewport.clientHeight,
    );
  }

  private async commitLayout(anchor: ViewportAnchor | null): Promise<void> {
    const previousScrollTop = this.viewport.scrollTop;
    this.recomputeLayout();
    this.syncViewport();
    this.requestUpdate();
    await this.updateComplete;

    const maxScrollTop = Math.max(
      0,
      this.layout.scrollHeight - this.viewport.clientHeight,
    );
    if (anchor) {
      const target = resolveAnchoredScroll(anchor, this.layout, maxScrollTop);
      if (target !== null) {
        this.suppressScroll = true;
        this.lastProgrammaticScrollAt = performance.now();
        this.viewport.scrollTop = target;
        const delta = this.viewport.scrollTop - previousScrollTop;
        if (Math.abs(delta) > 0.5) {
          this.compensation += delta;
        }
        requestAnimationFrame(() => {
          this.suppressScroll = false;
        });
      }
    }

    this.syncViewport();
    this.revision += 1;
    this.requestUpdate();
    await this.updateComplete;
    this.dispatchEvent(
      new CustomEvent<MasonryDiagnostics>('layout-settled', {
        detail: this.getDiagnostics(),
      }),
    );
  }

  private syncViewport(): void {
    if (!this.viewport) {
      return;
    }

    this.scrollOffset = this.viewport.scrollTop;
    this.viewportHeight = this.viewport.clientHeight;
    this.virtualEntries = getVirtualEntries(
      this.layout,
      this.scrollOffset,
      this.viewportHeight,
      OVERSCAN,
    );
    const stickyEntry = this.stickyAnchor
      ? this.layout.entriesById.get(this.stickyAnchor.itemId)
      : undefined;
    if (
      stickyEntry &&
      stickyEntry.top + stickyEntry.height > this.scrollOffset &&
      stickyEntry.top < this.scrollOffset + this.viewportHeight
    ) {
      this.anchorDisplay = {
        id: stickyEntry.id,
        offset: stickyEntry.top - this.scrollOffset,
      };
      return;
    }

    const candidate = captureViewportAnchor(
      this.layout,
      this.scrollOffset,
      this.viewportHeight,
    );
    this.anchorDisplay = candidate
      ? { id: candidate.itemId, offset: candidate.offset }
      : null;
  }

  private lastProgrammaticScrollAt = 0;

  private handleScroll = (): void => {
    if (this.scrollFrame) {
      return;
    }

    this.scrollFrame = requestAnimationFrame(() => {
      this.scrollFrame = 0;
      if (
        !this.suppressScroll &&
        performance.now() - this.lastProgrammaticScrollAt > 180
      ) {
        this.compensation = 0;
        this.stickyAnchor = null;
      }
      this.syncViewport();
      this.maybeLoadMore();
    });
  };

  private handleResize = (): void => {
    if (!this.viewport) {
      return;
    }

    const width = this.viewport.clientWidth;
    const height = this.viewport.clientHeight;
    const widthChanged = Math.abs(width - this.viewportWidth) > 0.5;
    const heightChanged = Math.abs(height - this.viewportHeight) > 0.5;

    if (widthChanged) {
      this.enqueueTask(async () => {
        const anchor = this.stickyAnchor ?? this.captureAnchor();
        this.stickyAnchor = anchor;
        this.viewportWidth = width;
        this.viewportHeight = height;
        await this.commitLayout(anchor);
      });
      return;
    }

    if (heightChanged) {
      this.viewportHeight = height;
      this.syncViewport();
      this.requestUpdate();
    }
  };

  private handleNoteHeight = (event: Event): void => {
    const detail = (event as CustomEvent<HeightDetail>).detail;
    if (!detail || detail.height <= 0) {
      return;
    }

    const previous = this.measuredHeights.get(detail.id);
    if (previous !== undefined && Math.abs(previous - detail.height) < 1) {
      return;
    }

    this.enqueueTask(async () => {
      const current = this.measuredHeights.get(detail.id);
      if (current !== undefined && Math.abs(current - detail.height) < 1) {
        return;
      }

      const anchor = this.stickyAnchor ?? this.captureAnchor();
      this.stickyAnchor = anchor;
      this.measuredHeights.set(detail.id, detail.height);
      await this.commitLayout(anchor);
    });
  };

  private setColumns = (columns: number): void => {
    if (columns === this.columns) {
      return;
    }

    this.enqueueTask(async () => {
      const anchor = this.stickyAnchor ?? this.captureAnchor();
      this.stickyAnchor = anchor;
      this.compensation = 0;
      this.columns = columns;
      this.status = 'REFLOW';
      await this.commitLayout(anchor);
      this.status = 'READY';
    });
  };

  private locateMiddle = (): void => {
    this.enqueueTask(async () => {
      this.syncViewport();
      const maxScrollTop = Math.max(
        0,
        this.layout.scrollHeight - this.viewport.clientHeight,
      );
      const target = Math.min(
        maxScrollTop,
        Math.max(0, this.layout.contentHeight * 0.48 - this.viewport.clientHeight * 0.45),
      );
      this.suppressScroll = true;
      this.lastProgrammaticScrollAt = performance.now();
      this.viewport.scrollTop = target;
      this.compensation = 0;
      this.stickyAnchor = null;
      this.syncViewport();
      this.requestUpdate();
      requestAnimationFrame(() => {
        this.suppressScroll = false;
      });
      this.showToast('已定位到列表中部；插入时锚点将保持原位');
    });
  };

  private insertAbove = (): void => {
    this.enqueueTask(async () => {
      const anchor = this.stickyAnchor ?? this.captureAnchor();
      this.stickyAnchor = anchor;
      this.compensation = 0;
      const startScrollTop = this.viewport.scrollTop;
      this.insertSerial += 1;
      const firstNumber =
        Math.max(0, ...this.items.map((item) => item.number)) + 1;
      const inserted = createInsertedNotes(
        this.insertSerial,
        INSERT_COUNT,
        firstNumber,
      );
      this.items = [...inserted, ...this.items];
      this.status = `INSERT +${INSERT_COUNT}`;
      await this.commitLayout(anchor);
      this.showNetCompensationToast(
        `${INSERT_COUNT} 条已插入锚点上方`,
        startScrollTop,
      );
      this.status = 'READY';
    });
  };

  private changeHeights = (): void => {
    this.enqueueTask(async () => {
      const anchor = this.stickyAnchor ?? this.captureAnchor();
      this.stickyAnchor = anchor;
      this.compensation = 0;
      const nextWave = this.heightWave === 0 ? 1 : 0;
      let changed = 0;
      this.items = this.items.map((item, index) => {
        const expanded = nextWave === 1 ? index % 3 === 0 : false;
        if (expanded !== Boolean(item.expanded)) {
          changed += 1;
        }
        return { ...item, expanded };
      });
      this.heightWave = nextWave;
      this.status = 'HEIGHT PROBE';
      await this.commitLayout(anchor);
      this.showToast(
        `${changed} 张卡片高度已改变 · 锚点偏差 ${formatSigned(this.anchorDisplay?.offset ?? 0)} px`,
      );
      this.status = 'READY';
    });
  };

  private maybeLoadMore(): void {
    if (
      this.loading ||
      this.nextBatchStart >= ALL_NOTES.length ||
      this.scrollOffset + this.viewportHeight < this.layout.contentHeight - 360
    ) {
      return;
    }

    this.loading = true;
    this.status = 'REFILL';
    this.enqueueTask(async () => {
      const anchor = this.stickyAnchor ?? this.captureAnchor();
      this.stickyAnchor = anchor;
      this.compensation = 0;
      const end = Math.min(
        ALL_NOTES.length,
        this.nextBatchStart + LOAD_BATCH,
      );
      const batch = ALL_NOTES.slice(this.nextBatchStart, end);
      this.nextBatchStart = end;
      this.items = [...this.items, ...batch];
      await this.commitLayout(anchor);
      this.loading = false;
      this.status = 'READY';
    });
  }

  private showToast(message: string): void {
    this.toastSequence += 1;
    window.clearTimeout(this.toastTimer);
    this.toast = message;
    this.toastTimer = window.setTimeout(() => {
      this.toast = '';
    }, 2600);
  }

  private showNetCompensationToast(message: string, startScrollTop: number): void {
    const sequence = ++this.toastSequence;
    const render = (): void => {
      if (sequence !== this.toastSequence) {
        return;
      }
      const net = this.viewport.scrollTop - startScrollTop;
      this.toast = `${message} · 滚动补偿 ${formatSigned(net)} px`;
    };

    window.clearTimeout(this.toastTimer);
    render();
    window.setTimeout(render, 360);
    this.toastTimer = window.setTimeout(() => {
      if (sequence === this.toastSequence) {
        this.toast = '';
      }
    }, 2800);
  }

  private itemForEntry(entry: LayoutEntry): NoteItem | undefined {
    return this.items.find((item) => item.id === entry.id);
  }

  protected render() {
    const maxColumnHeight = Math.max(1, ...this.layout.columnHeights);
    const measuredCount = this.measuredHeights.size;
    return html`
      <div class="page">
        <header class="masthead">
          <div class="brand">
            <span class="brand-mark">FN</span>
            <div class="brand-copy">
              <span class="brand-title">FIELD NOTES</span>
              <span class="brand-subtitle">VIRTUAL MASONRY STUDY</span>
            </div>
          </div>
          <div class="status-line">
            <span class="live-dot">Live layout</span>
            <span class="divider"></span>
            <span>Vol. 01 / 2026</span>
          </div>
        </header>

        <section class="hero">
          <div class="hero-copy">
            <div class="eyebrow">Anchored · Virtual · Responsive</div>
            <h1>Notes in <em>flux.</em></h1>
            <p class="hero-note">
              高度变化时自动重排，滚动位置保持在原地。向上插入内容，也不会让眼前的笔记跳走。
            </p>
          </div>
          <div class="hero-count" aria-label="已加载条目">
            <div class="hero-count-number">${this.items.length}</div>
            <div class="hero-count-copy">
              <span>Notes loaded</span>
              <span>${this.nextBatchStart >= ALL_NOTES.length ? 'Archive complete' : 'Scroll to refill'}</span>
            </div>
          </div>
        </section>

        <div class="controls" role="toolbar" aria-label="瀑布流控制">
          <div class="control-group">
            <span class="control-label">COLUMNS</span>
            <div class="segments">
              ${[2, 3, 4].map(
                (value) => html`
                  <button
                    class="segment"
                    type="button"
                    aria-label="${value} 列"
                    aria-pressed=${this.columns === value}
                    @click=${() => this.setColumns(value)}
                  >
                    ${value}
                  </button>
                `,
              )}
            </div>
          </div>

          <div class="control-group">
            <button class="tool" type="button" @click=${this.locateMiddle}>
              <span class="tool-icon" aria-hidden="true">◎</span>
              定位中部
            </button>
            <button class="tool tool-accent" type="button" @click=${this.insertAbove}>
              <span aria-hidden="true">＋</span>
              上方插入 ${INSERT_COUNT} 条
            </button>
            <button class="tool tool-plain" type="button" @click=${this.changeHeights}>
              <span class="tool-icon" aria-hidden="true">↕</span>
              改变卡片高度
            </button>
          </div>

          <div class="control-status">${this.status}</div>
        </div>

        <div class="workspace">
          <section
            class="canvas-panel"
            data-content-height=${Math.round(this.layout.contentHeight)}
            data-scroll-height=${Math.round(this.layout.scrollHeight)}
            data-column-count=${this.columns}
            data-column-heights=${this.layout.columnHeights
              .map((height) => Math.round(height))
              .join(',')}
            data-checksum=${this.layout.checksum}
            data-loaded=${this.items.length}
            data-rendered=${this.virtualEntries.length}
            data-scroll-top=${Math.round(this.scrollOffset)}
            data-anchor-id=${this.anchorDisplay?.id ?? ''}
            data-anchor-offset=${Math.round(this.anchorDisplay?.offset ?? 0)}
            data-compensation=${Math.round(this.compensation)}
          >
            <div class="panel-head">
              <div class="panel-head-left">
                <span class="panel-title">Virtual canvas</span>
                <span class="anchor-chip">
                  Anchor / <strong>${this.anchorDisplay?.id ?? '—'}</strong>
                </span>
              </div>
              <div class="panel-head-right">
                <span class="dom-count">${this.virtualEntries.length} / ${this.items.length} DOM</span>
                <span class="intersection-label">Intersection</span>
              </div>
            </div>

            <div
              id="canvas-viewport"
              class="canvas-viewport"
              @scroll=${this.handleScroll}
            >
              <div
                class="masonry-layer"
                style="height: ${this.layout.scrollHeight}px"
              >
                ${repeat(
                  this.virtualEntries,
                  (entry) => entry.id,
                  (entry) => {
                    const item = this.itemForEntry(entry);
                    if (!item) {
                      return html``;
                    }
                    return html`
                      <note-card
                        .item=${item}
                        data-note-id=${entry.id}
                        style="top: ${entry.top}px; left: ${entry.left}px; width: ${entry.width}px"
                        @note-height=${this.handleNoteHeight}
                      ></note-card>
                    `;
                  },
                )}
              </div>
            </div>

            <div class="canvas-foot">
              <span>
                Scroll <strong>${formatNumber(this.scrollOffset)} px</strong>
                &nbsp;·&nbsp; Content <strong>${formatNumber(this.layout.contentHeight)} px</strong>
              </span>
              <span class="batch-label">
                Measured ${measuredCount} / ${this.items.length} · RAF batched
              </span>
            </div>
          </section>

          <aside class="probe-panel" aria-label="列高统计">
            <div class="probe-head">
              <span>Layout probe</span>
              <span class="live-pill">● Live</span>
            </div>

            <h2 class="probe-title">列高统计</h2>
            <div class="probe-metrics">
              <div class="metric">
                <span class="metric-label">Columns</span>
                <span class="metric-value">${this.columns}</span>
              </div>
              <div class="metric">
                <span class="metric-label">Rendered</span>
                <span class="metric-value">
                  ${this.virtualEntries.length}<small> / ${this.items.length}</small>
                </span>
              </div>
            </div>

            <div class="content-stat">
              <span class="content-stat-label">Content height</span>
              <span class="content-stat-value">
                ${formatNumber(this.layout.contentHeight)}<small> PX</small>
              </span>
            </div>

            <div class="column-stat-head">
              <span>Column heights</span>
              <span>Last bottom / items</span>
            </div>
            <div class="columns-stat-list">
              ${this.layout.columnHeights.map((height, index) => {
                const count = this.layout.columnItemCounts[index] ?? 0;
                const color = COLUMN_COLORS[index % COLUMN_COLORS.length];
                const width = Math.max(2, (height / maxColumnHeight) * 100);
                return html`
                  <div
                    class="column-stat"
                    data-column-index=${index}
                    data-column-height=${Math.round(height)}
                    data-item-count=${count}
                    style="--bar: ${width}%; --column-color: ${color}"
                  >
                    <div class="column-stat-top">
                      <span class="column-name">C${String(index + 1).padStart(2, '0')}</span>
                      <span class="column-height">${formatNumber(height)} <small>px</small></span>
                    </div>
                    <div class="column-detail">
                      <span>${count} ITEMS</span>
                      <span>LAST BOTTOM</span>
                    </div>
                  </div>
                `;
              })}
            </div>

            <div class="anchor-stat">
              <div class="anchor-stat-head">
                <span>Visible anchor</span>
                <span class="anchor-marker" aria-hidden="true"></span>
              </div>
              <div class="anchor-id" title=${this.anchorDisplay?.id ?? ''}>
                ${this.anchorDisplay?.id ?? '等待可视锚点'}
              </div>
              <div class="anchor-values">
                <span>OFFSET <b>${formatSigned(this.anchorDisplay?.offset ?? 0)} px</b></span>
                <span>COMP <b>${formatSigned(this.compensation)} px</b></span>
              </div>
            </div>

            <div class="checksum">
              <span class="checksum-label">
                <span>Checksum / column bottoms</span>
                <span>PX</span>
              </span>
              <span class="checksum-value">${this.layout.checksum}</span>
            </div>

            <div class="probe-spacer"></div>
            <div class="probe-foot">
              <span>${this.loading ? 'Refilling' : 'Auto load on scroll'}</span>
              <strong>${this.items.length} / ${ALL_NOTES.length}</strong>
            </div>
          </aside>
        </div>

        <footer class="bottom-line">
          <span>· 每一项高度来自实时 DOM 测量</span>
          <span>Insert above. Stay in place.</span>
          <span>Lit 3 + TypeScript</span>
        </footer>
      </div>
      ${this.toast ? html`<div class="toast" role="status">${this.toast}</div>` : null}
    `;
  }
}

function formatNumber(value: number): string {
  return Math.round(value).toLocaleString('en-US');
}

function formatSigned(value: number): string {
  const rounded = Math.round(value);
  if (rounded === 0) {
    return '0';
  }
  return rounded > 0 ? `+${rounded}` : `−${Math.abs(rounded)}`;
}

declare global {
  interface Window {
    fluxMasonry?: FluxApp;
  }

  interface HTMLElementTagNameMap {
    'flux-app': FluxApp;
  }
}
