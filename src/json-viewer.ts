import { LitElement, css, html, nothing } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import { repeat } from 'lit/directives/repeat.js';
import { ALL_TYPES, JsonDocument, SearchMatch, TypeFilter, nodePath } from './model.js';
import type { JNode } from './parser.js';

const ROW_H = 24;
const OVERSCAN = 8;

interface Row {
  node: JNode;
  depth: number;
}

@customElement('json-viewer')
export class JsonViewer extends LitElement {
  static styles = css`
    :host {
      display: flex;
      flex-direction: column;
      height: 100%;
      font-family: 'SF Mono', Consolas, 'Courier New', monospace;
      font-size: 13px;
      color: #d4d4d4;
      background: #1e1f24;
    }
    .toolbar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
      padding: 6px 10px;
      background: #26272e;
      border-bottom: 1px solid #34353d;
    }
    .toolbar input[type='text'] {
      background: #1a1b1f;
      color: #d4d4d4;
      border: 1px solid #3c3d46;
      border-radius: 4px;
      padding: 4px 8px;
      width: 260px;
      font: inherit;
    }
    .toolbar button {
      background: #33343c;
      color: #d4d4d4;
      border: 1px solid #44454e;
      border-radius: 4px;
      padding: 3px 10px;
      cursor: pointer;
      font: inherit;
    }
    .toolbar button:hover { background: #3d3e47; }
    .toolbar button:disabled { opacity: 0.4; cursor: default; }
    .filters { display: flex; gap: 6px; align-items: center; font-size: 12px; color: #9a9ba3; }
    .filters label { display: flex; gap: 2px; align-items: center; cursor: pointer; }
    .match-info { color: #9a9ba3; font-size: 12px; min-width: 70px; }
    .viewport { flex: 1; min-height: 0; overflow: auto; position: relative; }
    .spacer { position: relative; }
    .row {
      position: absolute;
      left: 0;
      right: 0;
      height: 24px;
      line-height: 24px;
      display: flex;
      align-items: center;
      white-space: nowrap;
      overflow: hidden;
    }
    .row:hover { background: #2a2b32; }
    .row.match { background: #2e2a1e; }
    .row.current { background: #3a3a22; }
    .row.flash { animation: flash 1.2s ease-out; }
    @keyframes flash {
      0% { background: #6b6220; }
      100% { background: transparent; }
    }
    .toggle {
      width: 18px;
      flex: none;
      text-align: center;
      cursor: pointer;
      color: #8a8b93;
      user-select: none;
    }
    .key { color: #9cdcfe; }
    .colon { color: #6a6b73; margin-right: 6px; }
    .v-string { color: #ce9178; }
    .v-number { color: #b5cea8; }
    .v-boolean { color: #569cd6; }
    .v-null { color: #569cd6; font-style: italic; }
    .summary { color: #8a8b93; }
    .brace { color: #d4d4d4; }
    .actions { margin-left: auto; display: none; gap: 4px; padding-right: 8px; }
    .row:hover .actions { display: flex; }
    .actions button {
      background: #33343c;
      border: 1px solid #44454e;
      color: #b9bac2;
      border-radius: 3px;
      font-size: 11px;
      padding: 1px 6px;
      cursor: pointer;
    }
    .actions button:hover { background: #3d3e47; color: #fff; }
    .editor {
      background: #101116;
      color: #fff;
      border: 1px solid #4d6ea9;
      border-radius: 3px;
      font: inherit;
      padding: 1px 4px;
      min-width: 220px;
    }
    .statusbar {
      display: flex;
      gap: 16px;
      padding: 4px 10px;
      background: #26272e;
      border-top: 1px solid #34353d;
      font-size: 12px;
      color: #9a9ba3;
      overflow: hidden;
      white-space: nowrap;
    }
    .toast { color: #7ec87e; }
    .error { color: #e06c75; }
    .drawer {
      padding: 8px 10px;
      background: #232429;
      border-bottom: 1px solid #34353d;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .drawer textarea {
      height: 120px;
      background: #1a1b1f;
      color: #d4d4d4;
      border: 1px solid #3c3d46;
      border-radius: 4px;
      font: inherit;
      resize: vertical;
    }
    .drawer .btns { display: flex; gap: 8px; }
    .drawer button {
      background: #33343c;
      color: #d4d4d4;
      border: 1px solid #44454e;
      border-radius: 4px;
      padding: 3px 10px;
      cursor: pointer;
      font: inherit;
    }
  `;

  @state() private _doc = new JsonDocument();
  @state() private _rows: Row[] = [];
  @state() private _expanded = new Set<number>();
  @state() private _scrollTop = 0;
  @state() private _viewHeight = 600;
  @state() private _query = '';
  @state() private _filter: TypeFilter = { ...ALL_TYPES };
  @state() private _matches: SearchMatch[] = [];
  @state() private _matchIndex = -1;
  @state() private _editingId = -1;
  @state() private _flashId = -1;
  @state() private _hoverPath = '';
  @state() private _toast = '';
  @state() private _error = '';
  @state() private _drawerOpen = false;
  @state() private _draft = '';

  private _resizeObserver?: ResizeObserver;

  connectedCallback(): void {
    super.connectedCallback();
    this._resizeObserver = new ResizeObserver(() => {
      const vp = this.renderRoot.querySelector('.viewport');
      if (vp && vp.clientHeight > 0 && vp.clientHeight !== this._viewHeight) {
        this._viewHeight = vp.clientHeight;
      }
    });
  }

  firstUpdated(): void {
    const vp = this.renderRoot.querySelector('.viewport');
    if (vp) {
      this._resizeObserver?.observe(vp);
      this._viewHeight = vp.clientHeight;
    }
  }

  /** Load JSON text; keeps state isolated per document. */
  loadJson(text: string): boolean {
    try {
      this._doc.load(text);
      this._error = '';
      this._expanded = new Set(this._doc.root ? [this._doc.root.id] : []);
      this._matches = [];
      this._matchIndex = -1;
      this._editingId = -1;
      this._recomputeRows();
      const vp = this.renderRoot.querySelector('.viewport');
      if (vp) vp.scrollTop = 0;
      this._scrollTop = 0;
      return true;
    } catch (e) {
      this._error = e instanceof Error ? e.message : String(e);
      return false;
    }
  }

  get document(): JsonDocument {
    return this._doc;
  }

  private _recomputeRows(): void {
    const rows: Row[] = [];
    const walk = (node: JNode, depth: number) => {
      rows.push({ node, depth });
      if (node.children && this._expanded.has(node.id)) {
        for (const child of node.children) walk(child, depth + 1);
      }
    };
    if (this._doc.root) walk(this._doc.root, 0);
    this._rows = rows;
  }

  private _onScroll(e: Event): void {
    this._scrollTop = (e.target as HTMLElement).scrollTop;
  }

  private _toggle(node: JNode): void {
    const next = new Set(this._expanded);
    if (next.has(node.id)) next.delete(node.id);
    else next.add(node.id);
    this._expanded = next;
    this._recomputeRows();
  }

  private _runSearch(): void {
    this._matches = this._doc.search(this._query, this._filter);
    this._matchIndex = this._matches.length > 0 ? 0 : -1;
    if (this._matchIndex >= 0) this._focusMatch(0);
  }

  /** Expand ancestors, scroll the match into the viewport center, flash it. */
  private async _focusMatch(index: number): Promise<void> {
    const match = this._matches[index];
    if (!match) return;
    const expanded = new Set(this._expanded);
    for (const anc of this._doc.ancestorsOf(match.node)) expanded.add(anc.id);
    this._expanded = expanded;
    this._recomputeRows();
    // Wait for the spacer to reach its new height before scrolling,
    // otherwise the browser clamps scrollTop to the old scroll range.
    await this.updateComplete;
    const rowIndex = this._rows.findIndex((r) => r.node.id === match.node.id);
    if (rowIndex >= 0) {
      const vp = this.renderRoot.querySelector('.viewport');
      if (vp) {
        vp.scrollTop = Math.max(0, rowIndex * ROW_H - this._viewHeight / 2);
        this._scrollTop = vp.scrollTop;
      }
    }
    this._flashId = match.node.id;
    this._hoverPath = match.path;
    setTimeout(() => {
      if (this._flashId === match.node.id) this._flashId = -1;
    }, 1300);
  }

  private _stepMatch(delta: number): void {
    if (this._matches.length === 0) return;
    this._matchIndex =
      (this._matchIndex + delta + this._matches.length) % this._matches.length;
    this._focusMatch(this._matchIndex);
  }

  private _startEdit(node: JNode): void {
    if (node.type === 'object' || node.type === 'array') return;
    this._editingId = node.id;
  }

  private _commitEdit(node: JNode, input: HTMLInputElement): void {
    try {
      this._doc.editPrimitive(node, input.value);
      this._editingId = -1;
      this._error = '';
      this._toast = `已更新 ${nodePath(node)}`;
      setTimeout(() => (this._toast = ''), 2000);
    } catch (e) {
      this._error = `编辑失败: ${e instanceof Error ? e.message : String(e)}`;
      input.focus();
    }
  }

  private async _copy(text: string, label: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = window.document.createElement('textarea');
      ta.value = text;
      window.document.body.appendChild(ta);
      ta.select();
      window.document.execCommand('copy');
      ta.remove();
    }
    this._toast = `已复制${label}`;
    setTimeout(() => (this._toast = ''), 2000);
  }

  updated(): void {
    const editor = this.renderRoot.querySelector<HTMLInputElement>('.editor');
    if (editor && window.document.activeElement !== editor) {
      editor.focus();
      editor.select();
    }
  }

  private _renderRow(row: Row, index: number): unknown {
    const { node, depth } = row;
    const hasChildren = !!node.children && node.children.length > 0;
    const isOpen = this._expanded.has(node.id);
    const isMatch = this._matches.some((m) => m.node.id === node.id);
    const isCurrent =
      this._matchIndex >= 0 &&
      this._matches[this._matchIndex]?.node.id === node.id;
    const classes = [
      'row',
      isCurrent ? 'current' : isMatch ? 'match' : '',
      this._flashId === node.id ? 'flash' : '',
    ]
      .filter(Boolean)
      .join(' ');

    return html`
      <div
        class=${classes}
        style="transform: translateY(${index * ROW_H}px)"
        @mouseenter=${() => (this._hoverPath = nodePath(node))}
      >
        <span style="width:${depth * 16}px; flex:none"></span>
        <span class="toggle" @click=${() => hasChildren && this._toggle(node)}>
          ${hasChildren ? (isOpen ? '▾' : '▸') : ''}
        </span>
        ${node.key !== null
          ? html`<span class="key"
                >${node.parent!.type === 'array'
                  ? node.key
                  : JSON.stringify(node.key)}</span
              ><span class="colon">:</span>`
          : nothing}
        ${this._renderValue(node, isOpen)}
        <span class="actions">
          <button
            @click=${() => this._copy(this._doc.rawSlice(node), '节点 JSON')}
          >
            复制值
          </button>
          <button @click=${() => this._copy(nodePath(node), '路径')}>
            复制路径
          </button>
        </span>
      </div>
    `;
  }

  private _renderValue(node: JNode, isOpen: boolean): unknown {
    if (node.type === 'object' || node.type === 'array') {
      const open = node.type === 'object' ? '{' : '[';
      const close = node.type === 'object' ? '}' : ']';
      const count = node.children!.length;
      const unit = node.type === 'object' ? '键' : '项';
      return isOpen
        ? html`<span class="brace">${open}</span
            ><span class="summary"> ${count} ${unit}</span>`
        : html`<span class="brace">${open}</span
            ><span class="summary"> … ${count} ${unit} </span
            ><span class="brace">${close}</span>`;
    }
    if (this._editingId === node.id) {
      return html`<input
        class="editor"
        .value=${node.raw ?? ''}
        @keydown=${(e: KeyboardEvent) => {
          if (e.key === 'Enter')
            this._commitEdit(node, e.target as HTMLInputElement);
          if (e.key === 'Escape') this._editingId = -1;
        }}
        @blur=${(e: FocusEvent) =>
          this._commitEdit(node, e.target as HTMLInputElement)}
        @click=${(e: Event) => e.stopPropagation()}
      />`;
    }
    return html`<span
      class="v-${node.type}"
      title="双击编辑"
      @dblclick=${() => this._startEdit(node)}
      >${node.raw}</span
    >`;
  }

  private _renderToolbar(): unknown {
    const types: [keyof TypeFilter, string][] = [
      ['object', '对象'],
      ['array', '数组'],
      ['string', '字符串'],
      ['number', '数字'],
      ['boolean', '布尔'],
      ['null', 'null'],
    ];
    return html`
      <div class="toolbar">
        <input
          type="text"
          placeholder="搜索键 / 字符串值 / 路径（如 $.users[3].name）"
          .value=${this._query}
          @input=${(e: InputEvent) => {
            this._query = (e.target as HTMLInputElement).value;
            this._runSearch();
          }}
          @keydown=${(e: KeyboardEvent) => {
            if (e.key === 'Enter') this._stepMatch(e.shiftKey ? -1 : 1);
          }}
        />
        <button
          ?disabled=${this._matches.length === 0}
          @click=${() => this._stepMatch(-1)}
        >
          ↑
        </button>
        <button
          ?disabled=${this._matches.length === 0}
          @click=${() => this._stepMatch(1)}
        >
          ↓
        </button>
        <span class="match-info">
          ${this._query
            ? this._matches.length > 0
              ? `${this._matchIndex + 1} / ${this._matches.length}`
              : '无匹配'
            : ''}
        </span>
        <span class="filters">
          类型:
          ${types.map(
            ([t, label]) => html`<label
              ><input
                type="checkbox"
                .checked=${this._filter[t]}
                @change=${(e: Event) => {
                  this._filter = {
                    ...this._filter,
                    [t]: (e.target as HTMLInputElement).checked,
                  };
                  this._runSearch();
                }}
              />${label}</label
            >`,
          )}
        </span>
        <button @click=${() => (this._drawerOpen = !this._drawerOpen)}>
          ${this._drawerOpen ? '关闭加载' : '加载 JSON'}
        </button>
        <button
          @click=${() => {
            const expanded = new Set<number>();
            const walk = (n: JNode) => {
              if (n.children && n.children.length > 0) {
                expanded.add(n.id);
                n.children.forEach(walk);
              }
            };
            if (this._doc.root) walk(this._doc.root);
            this._expanded = expanded;
            this._recomputeRows();
          }}
        >
          全部展开
        </button>
        <button
          @click=${() => {
            this._expanded = new Set(
              this._doc.root ? [this._doc.root.id] : [],
            );
            this._recomputeRows();
          }}
        >
          全部折叠
        </button>
      </div>
      ${this._drawerOpen
        ? html`<div class="drawer">
            <textarea
              placeholder="粘贴 JSON 文本…"
              .value=${this._draft}
              @input=${(e: InputEvent) =>
                (this._draft = (e.target as HTMLTextAreaElement).value)}
            ></textarea>
            <div class="btns">
              <button
                @click=${() => {
                  if (this.loadJson(this._draft)) this._drawerOpen = false;
                }}
              >
                解析加载
              </button>
              <button
                @click=${() =>
                  this.dispatchEvent(
                    new CustomEvent('request-sample', { bubbles: true }),
                  )}
              >
                生成大体积示例
              </button>
            </div>
          </div>`
        : nothing}
    `;
  }

  render(): unknown {
    const start = Math.max(0, Math.floor(this._scrollTop / ROW_H) - OVERSCAN);
    const end = Math.min(
      this._rows.length,
      Math.ceil((this._scrollTop + this._viewHeight) / ROW_H) + OVERSCAN,
    );
    const visible = this._rows.slice(start, end);
    return html`
      ${this._renderToolbar()}
      <div class="viewport" @scroll=${this._onScroll}>
        <div class="spacer" style="height:${this._rows.length * ROW_H}px">
          ${repeat(
            visible,
            (r) => r.node.id,
            (r, i) => this._renderRow(r, start + i),
          )}
        </div>
      </div>
      <div class="statusbar">
        <span>节点: ${this._doc.nodes.length}</span>
        <span>可见行: ${this._rows.length}</span>
        <span>文档: ${this._doc.text.length} 字符</span>
        <span style="flex:1; overflow:hidden; text-overflow:ellipsis">
          ${this._hoverPath}
        </span>
        ${this._toast ? html`<span class="toast">${this._toast}</span>` : nothing}
        ${this._error ? html`<span class="error">${this._error}</span>` : nothing}
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'json-viewer': JsonViewer;
  }
}
