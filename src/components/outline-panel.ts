import { LitElement, html, nothing, type TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { repeat } from 'lit/directives/repeat.js';
import { evaluateDrop } from '../core/outline-model';
import {
  headingLevelForDepth,
  type DropPosition,
  type HierarchyAction,
  type OutlineNode,
  type OutlineRow,
} from '../core/types';
import { outlineStyles } from '../styles';

export interface OutlineSelectDetail {
  id: string;
  via: 'pointer' | 'keyboard';
}

export interface QueryChangeDetail {
  value: string;
}

export interface HierarchyDetail {
  id: string;
  action: HierarchyAction;
}

export interface MoveDetail {
  dragId: string;
  targetId: string;
  position: DropPosition;
}

interface DropIndicator {
  id: string;
  position: DropPosition;
  valid: boolean;
  reason?: string;
}

interface FocusOptions {
  reveal?: boolean;
  preventScroll?: boolean;
}

@customElement('outline-panel')
export class OutlinePanel extends LitElement {
  static styles = outlineStyles;

  @property({ type: Array })
  rows: OutlineRow[] = [];

  @property({ type: Array })
  roots: OutlineNode[] = [];

  @property({ type: String })
  activeId = '';

  @property({ type: String })
  query = '';

  @property({ type: Number })
  matchCount = 0;

  @property({ type: Number })
  totalCount = 0;

  @state()
  private draggingId: string | null = null;

  @state()
  private dropIndicator: DropIndicator | null = null;

  private dropKey = '';

  focusNode(id: string, options: FocusOptions = {}): boolean {
    const row = this.renderRoot.querySelector<HTMLElement>(
      `[data-testid="outline-row"][data-node-id="${id}"]`,
    );
    if (!row) return false;
    row.focus({ preventScroll: options.preventScroll ?? true });
    if (options.reveal) {
      row.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
    return true;
  }

  revealNode(id: string): boolean {
    const row = this.renderRoot.querySelector<HTMLElement>(
      `[data-testid="outline-row"][data-node-id="${id}"]`,
    );
    if (!row) return false;
    row.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    return true;
  }

  private emitEvent(name: string, detail?: unknown): void {
    this.dispatchEvent(
      new CustomEvent(name, { detail, bubbles: true, composed: true }),
    );
  }

  private activateRow(id: string, via: OutlineSelectDetail['via']): void {
    this.emitEvent('select', { id, via } satisfies OutlineSelectDetail);
  }

  private onSearchInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.emitEvent('query-change', { value: input.value } satisfies QueryChangeDetail);
  }

  private onSearchKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      this.emitEvent('clear-query');
    }
  }

  private onTreeKeydown(event: KeyboardEvent): void {
    const rowElement = (event.target as HTMLElement).closest<HTMLElement>('.tree-row');
    if (!rowElement?.dataset.nodeId) return;

    const id = rowElement.dataset.nodeId;
    const index = this.rows.findIndex((row) => row.id === id);
    if (index < 0) return;
    const row = this.rows[index];

    if (event.altKey && ['ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown'].includes(event.key)) {
      event.preventDefault();
      const action: HierarchyAction =
        event.key === 'ArrowRight'
          ? 'indent'
          : event.key === 'ArrowLeft'
            ? 'outdent'
            : event.key === 'ArrowUp'
              ? 'moveUp'
              : 'moveDown';
      this.emitEvent('hierarchy', { id, action } satisfies HierarchyDetail);
      return;
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      const next = this.rows[Math.min(index + 1, this.rows.length - 1)];
      this.activateRow(next.id, 'keyboard');
      this.focusNode(next.id, { reveal: true, preventScroll: false });
      return;
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault();
      const previous = this.rows[Math.max(index - 1, 0)];
      this.activateRow(previous.id, 'keyboard');
      this.focusNode(previous.id, { reveal: true, preventScroll: false });
      return;
    }

    if (event.key === 'ArrowRight') {
      event.preventDefault();
      if (row.hasChildren && !row.expanded) {
        this.emitEvent('toggle', { id });
      } else if (row.hasChildren) {
        const child = this.rows[index + 1];
        if (child && child.depth > row.depth) {
          this.activateRow(child.id, 'keyboard');
          this.focusNode(child.id, { reveal: true, preventScroll: false });
        }
      }
      return;
    }

    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      if (row.hasChildren && row.expanded) {
        this.emitEvent('toggle', { id });
      } else if (row.parentId) {
        const parent = this.rows.find((candidate) => candidate.id === row.parentId);
        if (parent) {
          this.activateRow(parent.id, 'keyboard');
          this.focusNode(parent.id, { reveal: true, preventScroll: false });
        }
      }
      return;
    }

    if (event.key === 'Home') {
      event.preventDefault();
      const first = this.rows[0];
      if (first) {
        this.activateRow(first.id, 'keyboard');
        this.focusNode(first.id, { reveal: true, preventScroll: false });
      }
      return;
    }

    if (event.key === 'End') {
      event.preventDefault();
      const last = this.rows[this.rows.length - 1];
      if (last) {
        this.activateRow(last.id, 'keyboard');
        this.focusNode(last.id, { reveal: true, preventScroll: false });
      }
      return;
    }

    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      this.activateRow(id, 'keyboard');
    }
  }

  private clearDrag(): void {
    this.draggingId = null;
    this.dropIndicator = null;
    this.dropKey = '';
  }

  private onDragStart(event: DragEvent): void {
    const handle = (event.target as HTMLElement).closest<HTMLElement>('[data-drag-handle]');
    const rowElement = handle?.closest<HTMLElement>('.tree-row');
    const id = rowElement?.dataset.nodeId;
    if (!handle || !rowElement || !id || !event.dataTransfer) {
      event.preventDefault();
      return;
    }

    this.draggingId = id;
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', id);
    event.dataTransfer.setDragImage(rowElement, 28, 16);
  }

  private onDragOver(event: DragEvent): void {
    if (!this.draggingId || !event.dataTransfer) return;
    const rowElement = (event.target as HTMLElement).closest<HTMLElement>('.tree-row');
    const targetId = rowElement?.dataset.nodeId;
    if (!rowElement || !targetId) {
      event.dataTransfer.dropEffect = 'none';
      return;
    }

    event.preventDefault();
    const rect = rowElement.getBoundingClientRect();
    const ratio = (event.clientY - rect.top) / rect.height;
    const position: DropPosition = ratio < 0.26 ? 'before' : ratio > 0.74 ? 'after' : 'inside';
    const plan = evaluateDrop(this.roots, this.draggingId, targetId, position);
    const key = `${targetId}:${position}:${plan?.valid ? 'ok' : 'bad'}`;

    if (key !== this.dropKey) {
      this.dropKey = key;
      this.dropIndicator = {
        id: targetId,
        position,
        valid: Boolean(plan?.valid),
        reason: plan?.reason,
      };
    }
    event.dataTransfer.dropEffect = plan?.valid ? 'move' : 'none';
  }

  private onDrop(event: DragEvent): void {
    event.preventDefault();
    const dragId = this.draggingId ?? event.dataTransfer?.getData('text/plain') ?? '';
    const indicator = this.dropIndicator;
    if (dragId && indicator?.valid) {
      this.emitEvent('move', {
        dragId,
        targetId: indicator.id,
        position: indicator.position,
      } satisfies MoveDetail);
    }
    this.clearDrag();
  }

  private renderTitle(title: string): string | Array<string | TemplateResult> {
    const query = this.query.trim();
    if (!query) return title;

    const lowerTitle = title.toLocaleLowerCase('zh-CN');
    const lowerQuery = query.toLocaleLowerCase('zh-CN');
    const fragments: Array<string | TemplateResult> = [];
    let cursor = 0;
    let matchIndex = lowerTitle.indexOf(lowerQuery);

    while (matchIndex >= 0) {
      if (matchIndex > cursor) fragments.push(title.slice(cursor, matchIndex));
      fragments.push(
        html`<mark class="search-mark">${title.slice(matchIndex, matchIndex + query.length)}</mark>`,
      );
      cursor = matchIndex + query.length;
      matchIndex = lowerTitle.indexOf(lowerQuery, cursor);
    }
    fragments.push(title.slice(cursor));
    return fragments;
  }

  render(): TemplateResult {
    return html`<section class="panel" data-testid="outline-panel" aria-label="文档大纲">
      <div class="toolbar">
        <label class="search-field">
          <span class="search-icon" aria-hidden="true">⌕</span>
          <span class="sr-only">搜索大纲标题</span>
          <input
            class="search-input"
            data-testid="outline-search"
            type="search"
            placeholder="搜索标题，例如：焦点、滚动、拖放"
            autocomplete="off"
            spellcheck="false"
            .value=${this.query}
            @input=${this.onSearchInput}
            @keydown=${this.onSearchKeydown}
          />
          ${this.query
            ? html`<button
                class="clear-search"
                data-testid="clear-search"
                type="button"
                aria-label="清空搜索"
                title="清空搜索（Esc）"
                @click=${() => this.emitEvent('clear-query')}
              >×</button>`
            : nothing}
        </label>
        <div class="actions" role="group" aria-label="大纲结构操作">
          <button class="tool-button" type="button" data-testid="expand-all" @click=${() => this.emitEvent('expand-all')}>全部展开</button>
          <button class="tool-button" type="button" data-testid="collapse-all" @click=${() => this.emitEvent('collapse-all')}>全部折叠</button>
          <button class="tool-button" type="button" data-testid="reset-outline" @click=${() => this.emitEvent('reset')}>重置结构</button>
        </div>
      </div>
      <div class="meta" data-testid="outline-meta">
        <span>
          ${this.query.trim()
            ? html`匹配 <strong data-testid="match-count">${this.matchCount}</strong> / ${this.totalCount} 个标题`
            : html`共 <strong>${this.totalCount}</strong> 个标题`}
        </span>
        <span>层级 H1–H6</span>
      </div>
      <div class="outline-scroll" data-testid="outline-scroll">
        ${this.rows.length === 0
          ? html`<div class="empty-state" data-testid="outline-empty">没有找到匹配的大纲标题。</div>`
          : html`
            <div
              class="outline-tree"
              data-testid="outline-tree"
              role="tree"
              aria-label="超长文档大纲树"
              @keydown=${this.onTreeKeydown}
              @dragstart=${this.onDragStart}
              @dragover=${this.onDragOver}
              @drop=${this.onDrop}
              @dragend=${this.clearDrag}
            >
              ${repeat(this.rows, (row) => row.id, (row) => this.renderRow(row))}
            </div>
          `}
      </div>
      <div class="key-hint" aria-label="键盘和拖放快捷提示">
        <span class="key-hint-group"><kbd>↑</kbd><kbd>↓</kbd> 移动同步</span>
        <span class="key-hint-group"><kbd>→</kbd><kbd>←</kbd> 展开折叠</span>
        <span class="key-hint-group"><kbd>Alt</kbd> + <kbd>←</kbd>/<kbd>→</kbd> 升降级</span>
        <span class="key-hint-group">拖拽 <span class="key-hint-grip" aria-hidden="true">⠿</span> 调整层级</span>
      </div>
    </section>`;
  }

  private renderRow(row: OutlineRow): TemplateResult {
    const active = row.id === this.activeId;
    const indicator = this.dropIndicator?.id === row.id ? this.dropIndicator : null;
    const indicatorClass = indicator
      ? `drop-${indicator.position}${indicator.valid ? '' : ' is-invalid'}`
      : '';
    const level = headingLevelForDepth(row.depth);

    return html`
      <div
        class=${`tree-row${active ? ' is-active' : ''}${this.draggingId === row.id ? ' is-dragging' : ''} ${indicatorClass}`}
        data-testid="outline-row"
        data-node-id=${row.id}
        data-depth=${row.depth}
        data-heading-level=${level}
        data-drop-position=${indicator ? indicator.position : nothing}
        data-drop-valid=${indicator ? String(indicator.valid) : nothing}
        style=${`--depth:${row.depth};`}
        role="treeitem"
        aria-level=${level}
        aria-selected=${active ? 'true' : 'false'}
        aria-expanded=${row.hasChildren ? (row.expanded ? 'true' : 'false') : 'false'}
        tabindex=${active ? 0 : -1}
        @click=${() => this.onRowClick(row)}
      >
        <span class="row-indent" aria-hidden="true" style=${`width:${row.depth * 18}px;`}></span>
        ${row.hasChildren
          ? html`<button
              class="caret"
              type="button"
              tabindex="-1"
              aria-label=${row.expanded ? `折叠 ${row.node.title}` : `展开 ${row.node.title}`}
              @click=${(event: MouseEvent) => {
                event.stopPropagation();
                this.emitEvent('toggle', { id: row.id });
              }}
            >${row.expanded ? '▾' : '▸'}</button>`
          : html`<span class="caret caret-placeholder" aria-hidden="true"></span>`}
        <span
          class="drag-grip"
          data-drag-handle=${row.id}
          draggable="true"
          title="拖拽以调整层级；也可使用 Alt+方向键"
          aria-hidden="true"
        >⠿</span>
        <span class="row-title" title=${row.node.title}>${this.renderTitle(row.node.title)}</span>
        <span class="row-level" aria-hidden="true">H${level}</span>
      </div>
    `;
  }

  private onRowClick(row: OutlineRow): void {
    this.activateRow(row.id, 'pointer');
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'outline-panel': OutlinePanel;
  }
}
