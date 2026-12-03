import { LitElement, css, html, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { map } from 'lit/directives/map.js';
import type { DraftSession, DraftVersion, FilterMode } from '../types.js';
import { formatTime } from '../lib/format.js';

type SaveState = 'idle' | 'saved' | 'quota';

@customElement('session-editor')
export class SessionEditor extends LitElement {
  @property({ attribute: false }) session: DraftSession | null = null;
  @property() now = Date.now();

  @state() private saveState: SaveState = 'idle';
  @state() private saveMessage = '';
  @state() private filterMode: FilterMode = 'all';

  static override styles = css`
    :host {
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
    }
    .meta {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem 1rem;
      color: var(--muted, #64748b);
      font-size: 0.85rem;
    }
    textarea {
      width: 100%;
      min-height: 180px;
      resize: vertical;
      box-sizing: border-box;
      padding: 0.75rem;
      border: 1px solid var(--border, #cbd5e1);
      border-radius: 0.6rem;
      font: inherit;
      line-height: 1.5;
    }
    textarea:focus {
      outline: 2px solid var(--accent, #2563eb);
      outline-offset: 1px;
    }
    .toolbar {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
      align-items: center;
    }
    button {
      border: 1px solid var(--border, #cbd5e1);
      background: #fff;
      border-radius: 0.5rem;
      padding: 0.45rem 0.9rem;
      font: inherit;
      cursor: pointer;
    }
    button.primary {
      background: var(--accent, #2563eb);
      border-color: var(--accent, #2563eb);
      color: #fff;
    }
    button.ghost {
      border-color: transparent;
      color: var(--accent, #2563eb);
      background: transparent;
    }
    .message {
      font-size: 0.85rem;
    }
    .message.quota {
      color: #b91c1c;
    }
    .message.saved {
      color: #15803d;
    }
    .filter-row {
      display: flex;
      gap: 0.5rem;
      flex-wrap: wrap;
    }
    .filter-row input,
    .filter-row select {
      padding: 0.4rem 0.6rem;
      border: 1px solid var(--border, #cbd5e1);
      border-radius: 0.5rem;
      font: inherit;
    }
    .versions {
      border: 1px solid var(--border, #e2e8f0);
      border-radius: 0.6rem;
      padding: 0.75rem;
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
      background: #f8fafc;
    }
    .version {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 0.75rem;
      background: #fff;
      border: 1px solid var(--border, #e2e8f0);
      border-radius: 0.5rem;
      padding: 0.5rem 0.7rem;
    }
    .version p {
      margin: 0;
      font-size: 0.85rem;
    }
    .empty {
      color: var(--muted, #64748b);
      font-size: 0.9rem;
      margin: 0;
    }
  `;

  override connectedCallback(): void {
    super.connectedCallback();
    if (this.session) this.filterMode = this.session.filterMode;
  }

  protected override willUpdate(changed: Map<string, unknown>): void {
    if (changed.has('session') && this.session) {
      this.filterMode = this.session.filterMode;
    }
  }

  private onFocus() {
    if (!this.session) return;
    this.dispatchEvent(
      new CustomEvent('touch-session', {
        detail: { id: this.session.id, at: Date.now() },
        bubbles: true,
        composed: true,
      }),
    );
  }

  private onInput(event: Event) {
    if (!this.session) return;
    const value = (event.target as HTMLTextAreaElement).value;
    this.dispatchEvent(
      new CustomEvent('pending-input', {
        detail: { id: this.session.id, value },
        bubbles: true,
        composed: true,
      }),
    );
  }

  private onSave() {
    if (!this.session) return;
    this.dispatchEvent(
      new CustomEvent('save-draft', {
        detail: {
          id: this.session.id,
          report: (state: SaveState, message: string) => {
            this.saveState = state;
            this.saveMessage = message;
          },
        },
        bubbles: true,
        composed: true,
      }),
    );
  }

  private onFilterInput(event: Event) {
    if (!this.session) return;
    const value = (event.target as HTMLInputElement).value;
    this.dispatchEvent(
      new CustomEvent('filter-change', {
        detail: { id: this.session.id, filter: value, filterMode: this.filterMode },
        bubbles: true,
        composed: true,
      }),
    );
  }

  private onFilterMode(event: Event) {
    if (!this.session) return;
    this.filterMode = (event.target as HTMLSelectElement).value as FilterMode;
    this.dispatchEvent(
      new CustomEvent('filter-change', {
        detail: { id: this.session.id, filter: this.session.filter, filterMode: this.filterMode },
        bubbles: true,
        composed: true,
      }),
    );
  }

  private onRestore(versionId: string) {
    if (!this.session) return;
    this.dispatchEvent(
      new CustomEvent('restore-version', {
        detail: { id: this.session.id, versionId },
        bubbles: true,
        composed: true,
      }),
    );
    this.saveState = 'idle';
  }

  private onUndoRestore() {
    if (!this.session) return;
    this.dispatchEvent(
      new CustomEvent('undo-restore', {
        detail: { id: this.session.id },
        bubbles: true,
        composed: true,
      }),
    );
  }

  private filteredVersions(): DraftVersion[] {
    if (!this.session) return [];
    const keyword = this.session.filter.trim().toLowerCase();
    if (!keyword) return this.session.versions;
    return this.session.versions.filter((version) => {
      const haystack = `${version.label} ${version.content}`.toLowerCase();
      if (this.filterMode === 'starts') return version.content.trimStart().toLowerCase().startsWith(keyword);
      if (this.filterMode === 'contains') return haystack.includes(keyword);
      return haystack.includes(keyword);
    });
  }

  protected override render() {
    const session = this.session;
    if (!session) {
      return html`<p class="empty">从左侧选择或新建一个编辑会话。</p>`;
    }
    const versions = this.filteredVersions();
    const hasCheckpoint = session.versions.some((version) => version.label === '恢复前自动快照');
    return html`
      <div class="meta">
        <span>创建于 ${formatTime(session.createdAt, this.now)}</span>
        <span>最后焦点 ${formatTime(session.lastFocus, this.now)}</span>
        <span>最近保存 ${formatTime(session.updatedAt, this.now)}</span>
        <span>版本 ${session.versions.length}</span>
      </div>

      <textarea
        .value=${session.pendingInput}
        placeholder="未提交的输入会自动保存在本地草稿中…"
        @focus=${this.onFocus}
        @input=${this.onInput}
      ></textarea>

      <div class="toolbar">
        <button class="primary" @click=${this.onSave}>提交并生成版本</button>
        ${hasCheckpoint
          ? html`<button class="ghost" @click=${this.onUndoRestore}>撤销最近一次恢复</button>`
          : nothing}
        ${this.saveState !== 'idle'
          ? html`<span class="message ${this.saveState}">${this.saveMessage}</span>`
          : nothing}
      </div>

      <div class="filter-row">
        <input
          type="search"
          placeholder="筛选历史版本内容…"
          .value=${session.filter}
          @input=${this.onFilterInput}
        />
        <select .value=${this.filterMode} @change=${this.onFilterMode}>
          <option value="all">包含关键字</option>
          <option value="starts">正文开头匹配</option>
          <option value="contains">标签与正文匹配</option>
        </select>
      </div>

      <div class="versions">
        <strong>版本时间线（${versions.length}/${session.versions.length}）</strong>
        ${versions.length === 0
          ? html`<p class="empty">没有匹配的历史版本。</p>`
          : map(
              versions,
              (version) => html`
                <div class="version">
                  <div>
                    <strong>${version.label}</strong>
                    <p>${formatTime(version.createdAt, this.now)} · ${this.preview(version.content)}</p>
                  </div>
                  <button @click=${() => this.onRestore(version.id)}>恢复此版本</button>
                </div>
              `,
            )}
      </div>
    `;
  }

  private preview(content: string): string {
    const compact = content.replace(/\s+/g, ' ').trim();
    return compact.length === 0 ? '（空版本）' : compact.slice(0, 60);
  }
}
