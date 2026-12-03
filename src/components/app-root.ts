import { LitElement, html } from 'lit';
import { customElement, query, state } from 'lit/decorators.js';
import {
  createLongDocument,
  FIRST_NODE_ID,
  getDefaultExpandedIds,
} from '../core/document-data';
import {
  applyHierarchyAction,
  buildOutlineView,
  collectParentIds,
  evaluateDrop,
  expandPath,
  locateNode,
  moveNode,
} from '../core/outline-model';
import { headingLevelForDepth, type OutlineNode } from '../core/types';
import { appStyles } from '../styles';
import './outline-panel';
import './document-view';
import type {
  HierarchyDetail,
  MoveDetail,
  OutlineSelectDetail,
  QueryChangeDetail,
} from './outline-panel';
import type { DocumentView } from './document-view';
import type { OutlinePanel } from './outline-panel';

interface ActiveChangeDetail {
  id: string;
}

@customElement('app-root')
export class AppRoot extends LitElement {
  static styles = appStyles;

  @state()
  private roots: OutlineNode[] = createLongDocument();

  @state()
  private expandedIds: Set<string> = getDefaultExpandedIds(this.roots);

  @state()
  private query = '';

  @state()
  private activeId = FIRST_NODE_ID;

  @state()
  private statusMessage =
    '就绪：聚焦大纲后用 ↑↓ 同步正文，Alt+方向键调整层级，拖拽手柄跨级移动。';

  @query('outline-panel')
  private outlinePanel?: OutlinePanel;

  @query('document-view')
  private documentView?: DocumentView;

  connectedCallback(): void {
    super.connectedCallback();
    window.addEventListener('keydown', this.handleGlobalKeydown);
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    window.removeEventListener('keydown', this.handleGlobalKeydown);
  }

  firstUpdated(): void {
    void this.outlinePanel?.updateComplete.then(() => {
      this.outlinePanel?.focusNode(this.activeId, { preventScroll: true });
    });
  }

  private handleGlobalKeydown = (event: KeyboardEvent): void => {
    if (event.key !== '/') return;
    const target = event.target as HTMLElement | null;
    const typing =
      target instanceof HTMLInputElement ||
      target instanceof HTMLTextAreaElement ||
      target?.isContentEditable === true;
    if (typing) return;
    event.preventDefault();
    const search = this.outlinePanel?.shadowRoot?.querySelector<HTMLInputElement>(
      '[data-testid="outline-search"]',
    );
    search?.focus();
    search?.select();
  };

  private async revealBody(id: string): Promise<void> {
    this.activeId = id;
    await this.updateComplete;
    await this.documentView?.updateComplete;
    this.documentView?.scrollToNode(id);
  }

  private async afterStructureChange(id: string): Promise<void> {
    await this.updateComplete;
    await this.outlinePanel?.updateComplete;
    await this.documentView?.updateComplete;
    this.documentView?.scrollToNode(id);
    this.outlinePanel?.focusNode(id, { reveal: true, preventScroll: false });
  }

  private handleSelect = (event: Event): void => {
    const detail = (event as CustomEvent<OutlineSelectDetail>).detail;
    this.activeId = detail.id;
    this.expandedIds = expandPath(this.expandedIds, detail.id, this.roots);
    void this.revealBody(detail.id);
  };

  private handleActiveChange = (event: Event): void => {
    const detail = (event as CustomEvent<ActiveChangeDetail>).detail;
    if (!detail.id || detail.id === this.activeId) return;
    this.activeId = detail.id;
    this.expandedIds = expandPath(this.expandedIds, detail.id, this.roots);
    void this.updateComplete.then(async () => {
      await this.outlinePanel?.updateComplete;
      this.outlinePanel?.revealNode(detail.id);
    });
  };

  private handleToggle = (event: Event): void => {
    const detail = (event as CustomEvent<{ id: string }>).detail;
    const next = new Set(this.expandedIds);
    if (next.has(detail.id)) next.delete(detail.id);
    else next.add(detail.id);
    this.expandedIds = next;
  };

  private handleQueryChange = (event: Event): void => {
    const detail = (event as CustomEvent<QueryChangeDetail>).detail;
    this.query = detail.value;
    if (!detail.value.trim()) {
      void this.updateComplete.then(() => this.outlinePanel?.revealNode(this.activeId));
    }
  };

  private handleClearQuery = (): void => {
    this.query = '';
    this.expandedIds = expandPath(this.expandedIds, this.activeId, this.roots);
    this.statusMessage = '查询已清空：已恢复完整大纲，并保持原标题的焦点与定位。';
    void this.updateComplete.then(async () => {
      await this.outlinePanel?.updateComplete;
      this.outlinePanel?.focusNode(this.activeId, { reveal: true, preventScroll: false });
      await this.documentView?.updateComplete;
      this.documentView?.scrollToNode(this.activeId);
    });
  };

  private handleExpandAll = (): void => {
    this.expandedIds = collectParentIds(this.roots);
    this.statusMessage = '已展开全部多级大纲。';
  };

  private handleCollapseAll = (): void => {
    this.expandedIds = new Set<string>();
    this.statusMessage = '已折叠全部大纲，仅显示顶级标题。';
  };

  private handleReset = (): void => {
    this.roots = createLongDocument();
    this.expandedIds = getDefaultExpandedIds(this.roots);
    this.query = '';
    this.activeId = FIRST_NODE_ID;
    this.statusMessage = '文档树与正文层级已重置为初始状态。';
    void this.updateComplete.then(async () => {
      await this.outlinePanel?.updateComplete;
      await this.documentView?.updateComplete;
      this.documentView?.scrollToNode(FIRST_NODE_ID);
      this.outlinePanel?.focusNode(FIRST_NODE_ID, { reveal: true, preventScroll: false });
    });
  };

  private handleMove = (event: Event): void => {
    const detail = (event as CustomEvent<MoveDetail>).detail;
    const plan = evaluateDrop(this.roots, detail.dragId, detail.targetId, detail.position);
    if (!plan?.valid) {
      this.statusMessage = plan?.reason ?? '该拖放位置无效。';
      return;
    }

    const nextRoots = moveNode(this.roots, detail.dragId, detail.targetId, detail.position);
    if (!nextRoots) {
      this.statusMessage = '拖放未执行：目标层级超过 H6 或会形成循环。';
      return;
    }

    this.roots = nextRoots;
    this.activeId = detail.dragId;
    this.expandedIds = expandPath(this.expandedIds, detail.dragId, nextRoots);
    const moved = locateNode(nextRoots, detail.dragId);
    const target = locateNode(nextRoots, detail.targetId);
    const positionLabel =
      detail.position === 'before' ? '之前' : detail.position === 'after' ? '之后' : '内部';
    const level = moved ? headingLevelForDepth(moved.depth) : '?';
    this.statusMessage = `已将「${moved?.node.title ?? detail.dragId}」放到「${
      target?.node.title ?? detail.targetId
    }」${positionLabel}，正文同步为 H${level}。`;
    void this.afterStructureChange(detail.dragId);
  };

  private handleHierarchy = (event: Event): void => {
    const detail = (event as CustomEvent<HierarchyDetail>).detail;
    const nextRoots = applyHierarchyAction(this.roots, detail.id, detail.action);
    if (!nextRoots) {
      this.statusMessage = '当前节点已到边界，不能继续执行该层级操作。';
      return;
    }

    this.roots = nextRoots;
    this.activeId = detail.id;
    this.expandedIds = expandPath(this.expandedIds, detail.id, nextRoots);
    const moved = locateNode(nextRoots, detail.id);
    const actionLabel =
      detail.action === 'indent'
        ? '降级为子级'
        : detail.action === 'outdent'
          ? '升级为父级兄弟'
          : detail.action === 'moveUp'
            ? '上移'
            : '下移';
    const level = moved ? headingLevelForDepth(moved.depth) : '?';
    this.statusMessage = `已执行${actionLabel}，正文标题层级同步为 H${level}。`;
    void this.afterStructureChange(detail.id);
  };

  render() {
    const view = buildOutlineView(this.roots, this.expandedIds, this.query);
    return html`
      <div class="app-shell">
        <header class="app-header">
          <div class="brand">
            <div class="brand-mark" aria-hidden="true">纲</div>
            <div class="brand-text">
              <h1 class="app-title">超长文档大纲树</h1>
              <p class="app-subtitle">Lit + TypeScript · 多级折叠 · 搜索过滤 · 拖放改层级 · 双向定位</p>
            </div>
          </div>
          <div class="header-status" role="status" aria-live="polite" data-testid="status">
            <span class="status-dot" aria-hidden="true"></span>
            <span>${this.statusMessage}</span>
          </div>
        </header>

        <main class="workspace">
          <outline-panel
            .rows=${view.rows}
            .roots=${this.roots}
            .activeId=${this.activeId}
            .query=${this.query}
            .matchCount=${view.matchCount}
            .totalCount=${view.totalCount}
            @select=${this.handleSelect}
            @toggle=${this.handleToggle}
            @query-change=${this.handleQueryChange}
            @clear-query=${this.handleClearQuery}
            @expand-all=${this.handleExpandAll}
            @collapse-all=${this.handleCollapseAll}
            @reset=${this.handleReset}
            @move=${this.handleMove}
            @hierarchy=${this.handleHierarchy}
          ></outline-panel>
          <document-view
            .roots=${this.roots}
            .activeId=${this.activeId}
            @active-change=${this.handleActiveChange}
          ></document-view>
        </main>
      </div>
    `;
  }
}
declare global {
  interface HTMLElementTagNameMap {
    'app-root': AppRoot;
  }
}
