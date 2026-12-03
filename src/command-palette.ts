import { LitElement, html, type PropertyValues } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { CommandIndex, parseScopedQuery } from './command-index';
import {
  SCOPES,
  type CommandOutcome,
  type PaletteContext,
  type RecentRecord,
  type ScopeFilter,
  type SearchHit,
  type SearchSnapshot,
} from './model';

const PALETTE_SHORTCUTS: Record<string, ScopeFilter> = {
  '1': 'all',
  '2': 'documents',
  '3': 'editor',
  '4': 'view',
  '5': 'workspace',
  '6': 'history',
};

@customElement('command-palette')
export class CommandPalette extends LitElement {
  @property({ type: Boolean, reflect: true }) open = false;
  @property({ attribute: false }) index: CommandIndex | undefined;
  @property({ attribute: false }) context: PaletteContext = {
    documents: [],
    canUndo: false,
    canRedo: false,
    sidebarVisible: true,
    focusMode: false,
    sortMode: 'updated',
    selectedCount: 0,
  };
  @property({ attribute: false }) recentRecords: readonly RecentRecord[] = [];
  @property({ attribute: false }) onSelect:
    | ((hit: SearchHit, outcome: CommandOutcome) => void)
    | undefined;

  @state() private query = '';
  @state() private manualScope: ScopeFilter = 'all';
  @state() private selectedIndex = 0;
  @state() private snapshot: SearchSnapshot | undefined;
  @state() private revealHidden = false;
  @state() private executing = false;
  @state() private announcement = '';
  @state() private feedback = '';

  private boundGlobalKeydown = (event: KeyboardEvent) => this.handleGlobalKeydown(event);

  createRenderRoot(): HTMLElement {
    return this;
  }

  connectedCallback(): void {
    super.connectedCallback();
    document.addEventListener('keydown', this.boundGlobalKeydown);
  }

  disconnectedCallback(): void {
    document.removeEventListener('keydown', this.boundGlobalKeydown);
    super.disconnectedCallback();
  }

  protected willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);
    const needsSearch =
      changed.has('open') ||
      changed.has('index') ||
      changed.has('context') ||
      changed.has('recentRecords');

    if (changed.has('open') && this.open) {
      this.query = '';
      this.manualScope = 'all';
      this.revealHidden = false;
      this.feedback = '';
      this.recalculate(false);
    } else if (needsSearch && this.open) {
      this.recalculate(true);
    }
  }

  protected updated(changed: PropertyValues): void {
    if (changed.has('open') && this.open) {
      queueMicrotask(() => this.focusSearch());
    }

    if (changed.has('selectedIndex') || changed.has('snapshot')) {
      const activeRow = this.querySelector<HTMLElement>('.palette-result.is-selected');
      activeRow?.scrollIntoView({ block: 'nearest' });
    }
  }

  public focusSearch(): void {
    this.querySelector<HTMLInputElement>('.palette-search-input')?.focus();
  }

  public setQuery(rawQuery: string, preserveSelection = false): void {
    this.query = rawQuery;
    this.recalculate(preserveSelection);
  }

  public moveSelection(delta: number): void {
    const hits = this.currentHits();
    if (hits.length === 0) return;
    this.selectedIndex = clamp(this.selectedIndex + delta, 0, hits.length - 1);
    this.announceSelection();
  }

  public setSelectedIndex(index: number): void {
    const hits = this.currentHits();
    if (hits.length === 0) return;
    this.selectedIndex = clamp(index, 0, hits.length - 1);
    this.announceSelection();
  }

  public executeActive(): void {
    void this.runActive();
  }

  public async runActive(): Promise<void> {
    if (this.executing) return;

    // Always resolve against the latest input state. This prevents a stale
    // highlighted row from being executed after a rapid query change.
    this.recalculateIfNeeded();
    const hit = this.currentHits()[this.selectedIndex];
    if (!hit) {
      this.feedback = '当前查询没有可执行结果';
      return;
    }
    if (!hit.availability.available) {
      this.feedback = hit.availability.reason ?? '该命令在当前上下文中不可用';
      this.announcement = this.feedback;
      return;
    }

    this.executing = true;
    this.feedback = '';
    try {
      let outcome: CommandOutcome;
      if (hit.entry.kind === 'command') {
        outcome = await hit.entry.run(this.context);
      } else {
        outcome = {
          message: `已打开「${hit.entry.title}」`,
          tone: 'success',
        };
      }
      this.onSelect?.(hit, outcome);
      this.dispatchEvent(
        new CustomEvent('palette-execute', {
          detail: { hit, outcome },
          bubbles: true,
          composed: true,
        }),
      );
      this.closePalette('executed');
    } catch (error) {
      this.feedback = error instanceof Error ? error.message : '命令执行失败';
      this.announcement = this.feedback;
    } finally {
      this.executing = false;
    }
  }

  public closePalette(reason: 'escape' | 'executed' | 'dismissed' = 'dismissed'): void {
    this.open = false;
    this.dispatchEvent(
      new CustomEvent('palette-close', {
        detail: { reason },
        bubbles: true,
        composed: true,
      }),
    );
  }

  private recalculate(preserveSelection: boolean): void {
    if (!this.index) {
      this.snapshot = undefined;
      this.selectedIndex = 0;
      return;
    }

    const previousId = preserveSelection
      ? this.currentHits()[this.selectedIndex]?.entry.id
      : undefined;
    const parsed = parseScopedQuery(this.query);
    const effectiveScope = parsed.scope ?? this.manualScope;
    this.snapshot = this.index.search(this.query, this.context, {
      scope: effectiveScope,
      recentRecords: this.recentRecords,
      revealHidden: this.revealHidden,
    });

    const hits = this.snapshot.hits;
    if (preserveSelection && previousId) {
      const previousIndex = hits.findIndex((hit) => hit.entry.id === previousId);
      this.selectedIndex =
        previousIndex >= 0 ? previousIndex : firstAvailableIndex(hits);
    } else {
      this.selectedIndex = firstAvailableIndex(hits);
    }
    this.feedback = '';
    this.announceSelection();
  }

  private recalculateIfNeeded(): void {
    const hits = this.snapshot?.hits;
    if (!this.snapshot || !hits) {
      this.recalculate(false);
      return;
    }
    const active = hits[this.selectedIndex];
    if (!active || !this.snapshotStillMatchesInput()) {
      this.recalculate(true);
    }
  }

  private snapshotStillMatchesInput(): boolean {
    if (!this.index || !this.snapshot) return false;
    const parsed = parseScopedQuery(this.query);
    const scope = parsed.scope ?? this.manualScope;
    return (
      this.snapshot.query === parsed.text &&
      this.snapshot.rawQuery === this.query &&
      this.snapshot.scope === scope
    );
  }

  private currentHits(): SearchHit[] {
    return this.snapshot?.hits ?? [];
  }

  private announceSelection(): void {
    const hit = this.currentHits()[this.selectedIndex];
    if (!hit) {
      this.announcement = '没有匹配结果';
      return;
    }
    const state = hit.availability.available
      ? '可用'
      : `不可用：${hit.availability.reason ?? '当前上下文不支持'}`;
    this.announcement = `${hit.entry.title}，${state}`;
  }

  private handleSearchInput(event: InputEvent): void {
    const input = event.currentTarget as HTMLInputElement;
    this.setQuery(input.value);
  }

  private handleSearchKeydown(event: KeyboardEvent): void {
    if (event.isComposing) return;

    if (event.altKey && PALETTE_SHORTCUTS[event.key]) {
      event.preventDefault();
      this.changeScope(PALETTE_SHORTCUTS[event.key]);
      return;
    }
    if ((event.ctrlKey || event.metaKey) && event.key.toLocaleLowerCase() === 'u') {
      event.preventDefault();
      this.toggleHidden();
      return;
    }

    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        this.moveSelection(1);
        break;
      case 'ArrowUp':
        event.preventDefault();
        this.moveSelection(-1);
        break;
      case 'PageDown':
        event.preventDefault();
        this.moveSelection(6);
        break;
      case 'PageUp':
        event.preventDefault();
        this.moveSelection(-6);
        break;
      case 'Home':
        event.preventDefault();
        this.setSelectedIndex(0);
        break;
      case 'End':
        event.preventDefault();
        this.setSelectedIndex(this.currentHits().length - 1);
        break;
      case 'Enter':
        event.preventDefault();
        this.executeActive();
        break;
      case 'Escape':
        event.preventDefault();
        this.closePalette('escape');
        break;
      default:
        break;
    }
  }

  private handleGlobalKeydown(event: KeyboardEvent): void {
    if (!this.open || event.defaultPrevented || event.key !== 'Escape') return;
    const targetInside = event.target instanceof Node && this.contains(event.target);
    if (targetInside) return;
    event.preventDefault();
    this.closePalette('escape');
  }

  private handleDialogKeydown(event: KeyboardEvent): void {
    if (event.key !== 'Tab' || !this.open) return;
    const focusables = this.focusableElements();
    if (focusables.length === 0) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    const active = document.activeElement;

    if (event.shiftKey && active === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  }

  private focusableElements(): HTMLElement[] {
    return Array.from(
      this.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled])'),
    ).filter((element) => element.tabIndex >= 0);
  }

  private changeScope(scope: ScopeFilter): void {
    const parsed = parseScopedQuery(this.query);
    if (parsed.scope) {
      this.query = parsed.text;
    }
    this.manualScope = scope;
    this.recalculate(false);
  }

  private toggleHidden(): void {
    this.revealHidden = !this.revealHidden;
    this.recalculate(true);
  }

  private chooseHit(hit: SearchHit): void {
    const index = this.currentHits().findIndex((candidate) => candidate.entry.id === hit.entry.id);
    if (index >= 0) this.setSelectedIndex(index);
  }

  private scopeLabel(scope: ScopeFilter): string {
    return scope === 'all' ? '全部' : SCOPES.find((item) => item.id === scope)?.label ?? scope;
  }

  private kindLabel(hit: SearchHit): string {
    if (hit.matchedOn === 'recent') return '最近';
    return hit.entry.kind === 'document' ? '文档' : '命令';
  }

  private resultId(index: number): string {
    return `palette-result-${index}`;
  }

  private renderScopeTabs() {
    const activeScope = this.snapshot?.scope ?? this.manualScope;
    return html`
      <div class="palette-scopes" role="tablist" aria-label="按作用域过滤">
        <button
          class="palette-scope ${activeScope === 'all' ? 'is-active' : ''}"
          role="tab"
          aria-selected=${activeScope === 'all'}
          @click=${() => this.changeScope('all')}
        >
          全部 <kbd>Alt+1</kbd>
        </button>
        ${SCOPES.map(
          (scope) => html`
            <button
              class="palette-scope ${activeScope === scope.id ? 'is-active' : ''}"
              role="tab"
              aria-selected=${activeScope === scope.id}
              title=${scope.description}
              @click=${() => this.changeScope(scope.id)}
            >
              ${scope.label} <kbd>${scope.shortcut}</kbd>
            </button>
          `,
        )}
      </div>
    `;
  }

  private renderResult(hit: SearchHit, index: number) {
    const selected = index === this.selectedIndex;
    const unavailable = !hit.availability.available;
    return html`
      <div
        id=${this.resultId(index)}
        class="palette-result ${selected ? 'is-selected' : ''} ${unavailable ? 'is-disabled' : ''}"
        role="option"
        aria-selected=${selected}
        aria-disabled=${unavailable}
        @mousedown=${(event: MouseEvent) => event.preventDefault()}
        @click=${() => this.chooseHit(hit)}
        @dblclick=${() => {
          this.chooseHit(hit);
          this.executeActive();
        }}
      >
        <span class="palette-result-icon" data-kind=${hit.entry.kind} aria-hidden="true"
          >${hit.matchedOn === 'recent' ? '↺' : hit.entry.kind === 'document' ? '¶' : '⌘'}</span
        >
        <span class="palette-result-copy">
          <span class="palette-result-title">${hit.entry.title}</span>
          <span class="palette-result-subtitle">
            ${unavailable
              ? hit.availability.reason
              : hit.matchedOn === 'alias'
                ? `别名匹配 · ${hit.entry.subtitle}`
                : hit.entry.subtitle}
          </span>
        </span>
        ${unavailable
          ? html`<span class="palette-badge is-warning">不可用</span>`
          : html`<span class="palette-badge">${this.kindLabel(hit)}</span>`}
        ${hit.entry.shortcut
          ? html`<kbd class="palette-row-shortcut">${hit.entry.shortcut}</kbd>`
          : null}
      </div>
    `;
  }

  private renderPreview() {
    const hit = this.currentHits()[this.selectedIndex];
    if (!hit) {
      return html`
        <div class="palette-preview-empty">
          <span class="palette-preview-mark">⌕</span>
          <strong>没有匹配结果</strong>
          <p>尝试更短的关键词、别名或作用域前缀，例如 <code>@文档 草稿</code>。</p>
        </div>
      `;
    }

    const preview = hit.preview;
    const unavailable = !hit.availability.available;
    return html`
      <div class="palette-preview-head">
        <span class="palette-eyebrow">影响预览</span>
        <span class="palette-preview-kind"
          >${hit.entry.kind === 'document' ? '文档' : this.scopeLabel(hit.entry.scope)}</span
        >
      </div>
      <h3>${hit.entry.title}</h3>
      <p class="palette-preview-summary">${preview.summary}</p>

      ${unavailable
        ? html`
            <div class="palette-callout is-danger" role="alert">
              <strong>当前不可执行</strong>
              <p>${hit.availability.reason}</p>
            </div>
          `
        : null}
      ${preview.warning
        ? html`<div class="palette-callout is-warning"><p>${preview.warning}</p></div>`
        : null}

      <div class="palette-preview-section">
        <span class="palette-eyebrow">执行后</span>
        <ul>
          ${preview.effects.map((effect) => html`<li>${effect}</li>`)}
        </ul>
      </div>
      ${preview.reversible
        ? html`
            <div class="palette-reversible">
              <span aria-hidden="true">↶</span>
              <span>${preview.reversible}</span>
            </div>
          `
        : null}
      ${hit.entry.aliases.length > 0
        ? html`
            <div class="palette-aliases">
              <span class="palette-eyebrow">别名</span>
              <div>
                ${hit.entry.aliases.map(
                  (alias) => html`<kbd class="palette-alias">${alias}</kbd>`,
                )}
              </div>
            </div>
          `
        : null}
    `;
  }

  protected render() {
    if (!this.open) return null;
    const hits = this.currentHits();
    const selected = hits[this.selectedIndex];
    const activeDescendant = selected ? this.resultId(this.selectedIndex) : undefined;
    return html`
      <div class="palette-overlay" @mousedown=${(event: MouseEvent) => {
        if (event.target === event.currentTarget) this.closePalette('dismissed');
      }}>
        <section
          class="palette-dialog"
          role="dialog"
          aria-modal="true"
          aria-labelledby="palette-title"
          @keydown=${this.handleDialogKeydown}
        >
          <h2 id="palette-title" class="palette-sr-only">本地命令面板</h2>
          <div class="palette-searchbar">
            <span class="palette-search-icon" aria-hidden="true">⌕</span>
            <input
              class="palette-search-input"
              type="text"
              role="combobox"
              aria-autocomplete="list"
              aria-controls="palette-results"
              aria-expanded="true"
              aria-activedescendant=${activeDescendant ?? ''}
              placeholder="搜索命令、文档或最近记录…"
              spellcheck="false"
              autocomplete="off"
              .value=${this.query}
              @input=${this.handleSearchInput}
              @keydown=${this.handleSearchKeydown}
            />
            <span class="palette-search-mode">${this.scopeLabel(this.snapshot?.scope ?? 'all')}</span>
            <kbd class="palette-escape">Esc</kbd>
          </div>

          <div class="palette-scopebar">
            ${this.renderScopeTabs()}
            <span class="palette-result-count" aria-live="polite">
              ${hits.length} 项
              ${this.snapshot?.unavailableCount
                ? ` · ${this.snapshot.unavailableCount} 项不可用`
                : ''}
            </span>
          </div>

          <div class="palette-main">
            <div
              id="palette-results"
              class="palette-results"
              role="listbox"
              aria-label="命令搜索结果"
              aria-activedescendant=${activeDescendant ?? ''}
            >
              ${hits.length > 0
                ? hits.map((hit, index) => this.renderResult(hit, index))
                : html`
                    <div class="palette-no-results">
                      <strong>没有匹配项</strong>
                      <span>按 <kbd>Esc</kbd> 关闭，或换一个别名/作用域试试。</span>
                    </div>
                  `}
            </div>
            <aside class="palette-preview" aria-label="命令影响预览">
              ${this.renderPreview()}
            </aside>
          </div>

          <footer class="palette-footer">
            <div class="palette-footer-status" aria-live="polite">
              ${this.feedback || this.announcement}
            </div>
            <div class="palette-footer-keys">
              ${this.snapshot?.hiddenCount
                ? html`
                    <button class="palette-hidden-toggle" @click=${this.toggleHidden}>
                      ${this.revealHidden ? '隐藏' : '显示'}
                      ${this.snapshot.hiddenCount} 个上下文隐藏项 <kbd>Ctrl+U</kbd>
                    </button>
                  `
                : null}
              <span><kbd>↑↓</kbd> 移动</span>
              <span><kbd>Enter</kbd> 执行</span>
              <span><kbd>Alt+1–6</kbd> 范围</span>
            </div>
          </footer>
        </section>
      </div>
    `;
  }
}

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value));
}

function firstAvailableIndex(hits: readonly SearchHit[]): number {
  if (hits.length === 0) return 0;
  const available = hits.findIndex((hit) => hit.availability.available);
  return available >= 0 ? available : 0;
}

declare global {
  interface HTMLElementTagNameMap {
    'command-palette': CommandPalette;
  }
}
