import { LitElement, css, html } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { map } from 'lit/directives/map.js';
import type { CleanupCandidate } from '../types.js';
import { formatBytes, formatTime } from '../lib/format.js';

@customElement('cleanup-dialog')
export class CleanupDialog extends LitElement {
  @property({ attribute: false }) open = false;
  @property({ attribute: false }) candidates: CleanupCandidate[] = [];
  @property() now = Date.now();

  @state() private selected = new Set<string>();

  static override styles = css`
    .backdrop {
      position: fixed;
      inset: 0;
      background: rgba(15, 23, 42, 0.45);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 20;
    }
    .panel {
      background: #fff;
      border-radius: 0.8rem;
      width: min(640px, calc(100vw - 2rem));
      max-height: 82vh;
      overflow: auto;
      padding: 1.25rem;
      display: flex;
      flex-direction: column;
      gap: 0.85rem;
    }
    .row {
      display: flex;
      align-items: center;
      gap: 0.65rem;
      border: 1px solid var(--border, #e2e8f0);
      border-radius: 0.55rem;
      padding: 0.55rem 0.7rem;
    }
    .row .info {
      flex: 1;
      display: flex;
      flex-direction: column;
      gap: 0.15rem;
    }
    .meta {
      color: var(--muted, #64748b);
      font-size: 0.8rem;
    }
    .toolbar {
      display: flex;
      justify-content: space-between;
      gap: 0.5rem;
      flex-wrap: wrap;
    }
    button {
      border: 1px solid var(--border, #cbd5e1);
      background: #fff;
      border-radius: 0.5rem;
      padding: 0.45rem 0.9rem;
      font: inherit;
      cursor: pointer;
    }
    button.danger {
      background: #dc2626;
      border-color: #dc2626;
      color: #fff;
    }
    button:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }
  `;

  protected override willUpdate(changed: Map<string, unknown>): void {
    if (changed.has('open') && this.open) {
      this.selected = new Set(this.candidates.map((candidate) => candidate.id));
    }
  }

  private toggle(id: string, checked: boolean) {
    const next = new Set(this.selected);
    if (checked) next.add(id);
    else next.delete(id);
    this.selected = next;
  }

  private close() {
    this.dispatchEvent(new CustomEvent('close-cleanup', { bubbles: true, composed: true }));
  }

  private exportSelected() {
    this.dispatchEvent(
      new CustomEvent('export-selected', {
        detail: { ids: [...this.selected] },
        bubbles: true,
        composed: true,
      }),
    );
  }

  private deleteSelected() {
    this.dispatchEvent(
      new CustomEvent('delete-selected', {
        detail: { ids: [...this.selected] },
        bubbles: true,
        composed: true,
      }),
    );
    this.close();
  }

  protected override render() {
    if (!this.open) return null;
    const reclaim = this.candidates
      .filter((candidate) => this.selected.has(candidate.id))
      .reduce((sum, candidate) => sum + candidate.bytes, 0);
    return html`
      <div class="backdrop" @click=${this.close}>
        <div class="panel" @click=${(event: Event) => event.stopPropagation()}>
          <strong>清理候选（导出后再删除更安全）</strong>
          ${map(
            this.candidates,
            (candidate) => html`
              <label class="row">
                <input
                  type="checkbox"
                  .checked=${this.selected.has(candidate.id)}
                  @change=${(event: Event) =>
                    this.toggle(candidate.id, (event.target as HTMLInputElement).checked)}
                />
                <span class="info">
                  <strong>${candidate.title}</strong>
                  <span class="meta">
                    ${candidate.reason} · 更新于 ${formatTime(candidate.updatedAt, this.now)}
                  </span>
                </span>
                <span class="meta">${formatBytes(candidate.bytes)}</span>
              </label>
            `,
          )}
          <div class="toolbar">
            <span class="meta">已选 ${this.selected.size} 项，可释放约 ${formatBytes(reclaim)}</span>
            <div style="display:flex;gap:0.5rem">
              <button @click=${this.exportSelected} ?disabled=${this.selected.size === 0}>
                导出所选
              </button>
              <button class="danger" @click=${this.deleteSelected} ?disabled=${this.selected.size === 0}>
                删除所选
              </button>
              <button @click=${this.close}>关闭</button>
            </div>
          </div>
        </div>
      </div>
    `;
  }
}
