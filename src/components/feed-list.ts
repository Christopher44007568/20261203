import { LitElement, html, nothing, type PropertyValues } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import { repeat } from 'lit/directives/repeat.js';
import { ScrollAnchorController } from '../anchor/scroll-anchor-controller.js';
import type {
  AnchorSnapshot,
  FeedGroup,
  FeedItem,
  FlatRow,
} from '../anchor/types.js';
import { feedStore } from '../store/feed-store.js';
import { loadSnapshot, saveSnapshot } from '../state/view-state.js';
import { feedListStyles } from './feed-list.styles.js';

interface StatusMessage {
  text: string;
  fallback: boolean;
}

@customElement('feed-list')
export class FeedList extends LitElement {
  static styles = feedListStyles;

  private anchor = new ScrollAnchorController(this);

  @state() private groups: FeedGroup[] = [];
  @state() private items: FeedItem[] = [];
  private rows: FlatRow[] = [];
  @state() private busy = false;
  @state() private status: StatusMessage | null = null;
  @state() private anchorKey: string | null = null;

  private viewport: HTMLElement | null = null;
  private restoreSnapshot: AnchorSnapshot | null = null;
  private firstRender = true;

  connectedCallback(): void {
    super.connectedCallback();
    feedStore.addEventListener('change', this.handleStoreChange);
    const state = feedStore.getState();
    this.groups = state.groups;
    this.items = state.items;
    this.rows = this.anchor.setData(this.groups, this.items);
    this.restoreSnapshot = loadSnapshot();
  }

  disconnectedCallback(): void {
    feedStore.removeEventListener('change', this.handleStoreChange);
    super.disconnectedCallback();
  }

  protected willUpdate(changed: PropertyValues): void {
    if (this.firstRender || changed.has('groups') || changed.has('items')) {
      this.rows = this.anchor.setData(this.groups, this.items);
      if (this.restoreSnapshot) {
        const outcome = this.anchor.resolvePending(this.restoreSnapshot);
        if (outcome) {
          this.anchorKey = outcome.row.key;
          this.status = {
            text:
              outcome.kind === 'exact'
                ? `已恢复到原锚点 ${outcome.row.key}，视口偏移保持不变`
                : `目标条目已不存在，回退到最近分组 ${outcome.row.groupId}`,
            fallback: outcome.kind === 'group-fallback',
          };
        }
      }
    }
  }

  protected updated(changed: PropertyValues): void {
    if (this.firstRender || !this.viewport?.isConnected) {
      this.viewport = this.renderRoot.querySelector('.viewport');
      this.anchor.setContainer(this.viewport);
    }
    if (this.firstRender || changed.has('groups') || changed.has('items')) {
      this.anchor.syncObservedRows();
      if (this.restoreSnapshot) {
        const snapshot = this.restoreSnapshot;
        queueMicrotask(() => this.anchor.restore(snapshot));
        this.restoreSnapshot = null;
      }
    }
    this.firstRender = false;
  }

  private readonly handleStoreChange = (event: Event) => {
    const detail = (event as CustomEvent<{ groups: FeedGroup[]; items: FeedItem[] }>)
      .detail;
    this.groups = detail.groups;
    this.items = detail.items;
    this.rows = this.anchor.setData(this.groups, this.items);
  };

  /** 统一的异步变更模板：先捕获锚点，等待数据落地，渲染后再恢复。 */
  private async runWithAnchor(
    action: () => Promise<unknown>,
    description: string,
  ): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    const snapshot = this.anchor.captureSnapshot('mutation');
    this.status = { text: `${description}进行中（模拟网络延迟）…`, fallback: false };
    try {
      await action();
      // store change 事件已更新数据，等待 Lit 完成 DOM 更新后恢复
      await this.updateComplete;
      if (snapshot) {
        const outcome = this.anchor.restore(snapshot);
        if (outcome) {
          this.anchorKey = outcome.row.key;
          this.status = {
            text:
              outcome.kind === 'exact'
                ? `${description}完成，锚点 ${outcome.row.key} 位置保持不变`
                : `${description}完成，但目标条目已消失，已回退到最近分组 ${outcome.row.groupId}`,
            fallback: outcome.kind === 'group-fallback',
          };
        }
      }
    } catch (error) {
      this.status = {
        text: `${description}失败：${(error as Error).message}`,
        fallback: true,
      };
    } finally {
      this.busy = false;
    }
  }

  private handlePrepend = () => {
    void this.runWithAnchor(
      () => feedStore.prependAbove(6),
      '可视区上方插入 6 条记录',
    );
  };

  private handleInsertMissingGroup = () => {
    void this.runWithAnchor(
      () => feedStore.insertIntoGroup('g-not-exist', 3),
      '向已删除分组插入',
    );
  };

  private handleDeleteAnchorGroup = () => {
    const snapshot = this.anchor.captureSnapshot('mutation');
    if (!snapshot?.groupId) {
      this.status = { text: '当前没有可删除的锚点分组', fallback: true };
      return;
    }
    const groupId = snapshot.groupId;
    void this.runWithAnchor(
      () => feedStore.deleteGroup(groupId),
      `删除锚点所在分组 ${groupId}`,
    );
  };

  private handleDeleteItem = (itemId: string) => {
    void this.runWithAnchor(() => feedStore.deleteItem(itemId), `删除条目 ${itemId}`);
  };

  private handleToggle = (itemId: string) => {
    // 高度变化由 ResizeObserver 自动补偿，无需手动恢复
    feedStore.toggleExpanded(itemId);
    this.status = { text: `条目 ${itemId} 高度变化，锚点自动补偿`, fallback: false };
  };

  private handleOpenDetail = (itemId: string) => {
    const snapshot = this.anchor.captureSnapshot('navigation');
    if (snapshot) saveSnapshot(snapshot);
    window.location.hash = `#/detail/${itemId}`;
  };

  private handleReset = () => {
    feedStore.reset();
    this.status = { text: '数据已重置，滚动到顶部', fallback: false };
  };

  render() {
    return html`
      <div class="toolbar">
        <button
          class="primary"
          ?disabled=${this.busy}
          @click=${this.handlePrepend}
        >
          上方异步插入 6 条
        </button>
        <button ?disabled=${this.busy} @click=${this.handleInsertMissingGroup}>
          插入到不存在的分组
        </button>
        <button
          class="danger"
          ?disabled=${this.busy}
          @click=${this.handleDeleteAnchorGroup}
        >
          删除锚点分组（触发回退）
        </button>
        <button ?disabled=${this.busy} @click=${this.handleReset}>
          重置数据
        </button>
      </div>
      <div class="status">
        ${this.status
          ? html`<span class=${this.status.fallback ? 'fallback' : ''}
              >${this.status.text}</span
            >`
          : '滚动后操作工具栏按钮，可视内容应保持不跳动'}
      </div>
      <div class="viewport">
        ${this.rows.length === 0
          ? html`<div class="empty">列表为空</div>`
          : repeat(
                this.rows,
                (row) => row.key,
                (row) => this.renderRow(row),
              )}
      </div>
    `;
  }

  private renderRow(row: FlatRow) {
    if (row.kind === 'group') {
      const count = this.items.filter((item) => item.groupId === row.groupId).length;
      return html`
        <div
          class="row group-row ${this.anchorKey === row.key ? 'anchor-mark' : ''}"
          data-row-key=${row.key}
        >
          ${this.groupLabel(row.groupId)}
          <span class="count">${count} 条</span>
        </div>
      `;
    }
    const item = this.items.find((entry) => entry.id === row.itemId);
    if (!item) return nothing;
    return html`
      <div
        class="row item-row ${this.anchorKey === row.key ? 'anchor-mark' : ''}"
        data-row-key=${row.key}
        data-item-id=${item.id}
        style=${this.itemStyle(item)}
        @click=${() => this.handleOpenDetail(item.id)}
      >
        <div class="title">
          <span class="level-dot"></span>${item.title}
        </div>
        <div class="meta">
          ${item.id} · 高度档位 ${item.heightLevel} · ${item.expanded ? '已展开' : '已折叠'}
        </div>
        ${item.expanded ? html`<div class="body">${item.body}</div>` : nothing}
        <div class="actions" @click=${(event: Event) => event.stopPropagation()}>
          <button @click=${() => this.handleToggle(item.id)}>
            ${item.expanded ? '折叠' : '展开'}（行高变化）
          </button>
          <button @click=${() => this.handleDeleteItem(item.id)}>删除本条</button>
        </div>
      </div>
    `;
  }

  private groupLabel(groupId: string): string {
    return this.groups.find((group) => group.id === groupId)?.label ?? groupId;
  }

  private itemStyle(item: FeedItem): string {
    const base = 48 + item.heightLevel * 22;
    const expanded = item.expanded ? 90 : 0;
    return `min-height: ${base + expanded}px;`;
  }
}
