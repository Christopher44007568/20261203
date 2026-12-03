import { LitElement, css, html } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { map } from 'lit/directives/map.js';
import type { CleanupCandidate, DraftSession } from '../types.js';
import { formatBytes, formatTime } from '../lib/format.js';

@customElement('recovery-center')
export class RecoveryCenter extends LitElement {
  @property({ attribute: false }) sessions: DraftSession[] = [];
  @property({ attribute: false }) candidates: CleanupCandidate[] = [];
  @property({ attribute: false }) overLimit = false;
  @property() totalBytes = 0;
  @property() limitBytes = 0;
  @property() now = Date.now();
  @property() activeId: string | null = null;

  @state() private keyword = '';

  static override styles = css`
    :host {
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 0.5rem;
    }
    input[type='search'] {
      width: 100%;
      box-sizing: border-box;
      padding: 0.45rem 0.65rem;
      border: 1px solid var(--border, #cbd5e1);
      border-radius: 0.5rem;
      font: inherit;
    }
    ul {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
      max-height: 46vh;
      overflow: auto;
    }
    li.card {
      border: 1px solid var(--border, #e2e8f0);
      border-radius: 0.6rem;
      padding: 0.65rem 0.75rem;
      display: flex;
      flex-direction: column;
      gap: 0.4rem;
      background: #fff;
    }
    li.card.active {
      border-color: var(--accent, #2563eb);
      box-shadow: 0 0 0 1px var(--accent, #2563eb);
    }
    .title-row {
      display: flex;
      justify-content: space-between;
      gap: 0.5rem;
      align-items: center;
    }
    .meta {
      color: var(--muted, #64748b);
      font-size: 0.8rem;
      display: flex;
      flex-wrap: wrap;
      gap: 0.25rem 0.75rem;
    }
    .badge {
      font-size: 0.72rem;
      padding: 0.1rem 0.45rem;
      border-radius: 999px;
      background: #fef3c7;
      color: #92400e;
      white-space: nowrap;
    }
    .actions {
      display: flex;
      gap: 0.4rem;
      flex-wrap: wrap;
    }
    button {
      border: 1px solid var(--border, #cbd5e1);
      background: #fff;
      border-radius: 0.45rem;
      padding: 0.3rem 0.7rem;
      font: inherit;
      font-size: 0.85rem;
      cursor: pointer;
    }
    button.primary {
      background: var(--accent, #2563eb);
      border-color: var(--accent, #2563eb);
      color: #fff;
    }
    button.danger {
      color: #b91c1c;
      border-color: #fecaca;
    }
    .quota {
      border: 1px solid #fecaca;
      background: #fef2f2;
      color: #991b1b;
      border-radius: 0.6rem;
      padding: 0.6rem 0.75rem;
      font-size: 0.85rem;
      display: flex;
      flex-direction: column;
      gap: 0.4rem;
    }
    .empty {
      color: var(--muted, #64748b);
      font-size: 0.9rem;
    }
  `;

  private filteredSessions(): DraftSession[] {
    const keyword = this.keyword.trim().toLowerCase();
    if (!keyword) return this.sessions;
    return this.sessions.filter((session) =>
      `${session.title} ${session.content} ${session.pendingInput}`.toLowerCase().includes(keyword),
    );
  }

  private dispatchDetail(name: string, detail: Record<string, unknown>) {
    this.dispatchEvent(new CustomEvent(name, { detail, bubbles: true, composed: true }));
  }

  protected override render() {
    const sessions = this.filteredSessions();
    const ratio = this.limitBytes === 0 ? 0 : Math.min(1, this.totalBytes / this.limitBytes);
    return html`
      <div class="header">
        <strong>草稿恢复中心</strong>
        <span class="meta">${formatBytes(this.totalBytes)} / ${formatBytes(this.limitBytes)}</span>
      </div>
      <div style="height:6px;background:#e2e8f0;border-radius:999px;overflow:hidden">
        <div
          style="height:100%;width:${ratio * 100}%;background:${this.overLimit ? '#dc2626' : '#2563eb'}"
        ></div>
      </div>
      <input
        type="search"
        placeholder="按标题或正文筛选草稿…"
        .value=${this.keyword}
        @input=${(event: Event) => (this.keyword = (event.target as HTMLInputElement).value)}
      />
      ${this.overLimit
        ? html`
            <div class="quota">
              <strong>已超过本地存储上限</strong>
              <span>先导出或勾选清理候选，再继续保存；清理不会影响其它草稿。</span>
              <div class="actions">
                <button class="primary" @click=${() => this.dispatchDetail('open-cleanup', {})}>
                  查看清理候选（${this.candidates.length}）
                </button>
              </div>
            </div>
          `
        : ''}
      <ul>
        ${sessions.length === 0
          ? html`<p class="empty">没有可恢复的草稿。</p>`
          : map(sessions, (session) => this.renderCard(session))}
      </ul>
    `;
  }

  private renderCard(session: DraftSession) {
    const pending = session.pendingInput.length;
    return html`
      <li class="card ${session.id === this.activeId ? 'active' : ''}">
        <div class="title-row">
          <strong>${session.title}</strong>
          ${pending > 0 ? html`<span class="badge">未提交 ${pending} 字</span>` : ''}
        </div>
        <div class="meta">
          <span>最后焦点 ${formatTime(session.lastFocus, this.now)}</span>
          <span>版本 ${session.versions.length}</span>
          <span>筛选 “${session.filter || '无'}”</span>
        </div>
        <div class="actions">
          <button class="primary" @click=${() => this.dispatchDetail('open-session', { id: session.id })}>
            恢复
          </button>
          <button @click=${() => this.dispatchDetail('export-session', { id: session.id })}>
            导出
          </button>
          <button
            class="danger"
            @click=${() => this.dispatchDetail('discard-session', { id: session.id })}
          >
            丢弃
          </button>
        </div>
      </li>
    `;
  }
}
