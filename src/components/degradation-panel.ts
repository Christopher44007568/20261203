import { LitElement, css, html, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import {
  canKeepOnlyDraft,
  computeCleanupCandidates,
  formatBytes,
  usageRatio,
} from '../storage/degradation.js';
import type { FailedOperation, Snapshot } from '../storage/types.js';

/**
 * 存储接近容量上限时的降级面板。
 * 提供三种策略：导出、清理快照、仅保留未提交内容。
 * 纯展示组件：通过事件把决策交给外部控制器。
 */
@customElement('degradation-panel')
export class DegradationPanel extends LitElement {
  @property({ type: Number }) used = 0;
  @property({ type: Number }) quota = 0;
  @property({ type: Array }) snapshots: Snapshot[] = [];
  @property({ type: Object }) failedOperation: FailedOperation | null = null;

  @state() private selected = new Set<string>();
  @state() private notice = '';

  static styles = css`
    :host {
      display: block;
      border: 1px solid #f0a020;
      border-radius: 10px;
      background: #fff8ec;
      padding: 16px 20px;
      max-width: 720px;
    }
    h2 {
      margin: 0 0 8px;
      font-size: 17px;
      color: #8a5a00;
    }
    .meter {
      height: 10px;
      border-radius: 5px;
      background: #eee;
      overflow: hidden;
      margin: 6px 0 4px;
    }
    .meter > div {
      height: 100%;
      background: #f0a020;
    }
    .meter.critical > div {
      background: #d03050;
    }
    .usage {
      font-size: 13px;
      color: #666;
      margin-bottom: 12px;
    }
    .failed {
      background: #fde8ec;
      border: 1px solid #d03050;
      color: #a02340;
      border-radius: 6px;
      padding: 8px 10px;
      font-size: 13px;
      margin-bottom: 12px;
    }
    .strategies {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
      margin-bottom: 12px;
    }
    button {
      border: 1px solid #d0d3d9;
      background: #fff;
      border-radius: 6px;
      padding: 7px 14px;
      font-size: 13px;
      cursor: pointer;
    }
    button.primary {
      background: #2b5aed;
      border-color: #2b5aed;
      color: #fff;
    }
    button.danger {
      border-color: #d03050;
      color: #d03050;
    }
    button:disabled {
      opacity: 0.45;
      cursor: not-allowed;
    }
    ul.candidates {
      list-style: none;
      margin: 0 0 12px;
      padding: 0;
      max-height: 180px;
      overflow: auto;
    }
    ul.candidates li {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 5px 2px;
      font-size: 13px;
      border-bottom: 1px dashed #eee;
    }
    .protected {
      color: #8a5a00;
      font-size: 12px;
      padding: 5px 2px;
    }
    .notice {
      font-size: 13px;
      color: #2b5aed;
      margin-top: 6px;
    }
    .hint {
      font-size: 12px;
      color: #999;
      margin-top: 4px;
    }
  `;

  private emit(name: string, detail: unknown = {}) {
    this.dispatchEvent(new CustomEvent(name, { detail, bubbles: true, composed: true }));
  }

  private onExport() {
    this.emit('strategy-export');
    this.notice = '已导出全部未导出版本，现在可以安全清理。';
  }

  private onDeleteSelected() {
    if (this.selected.size === 0) return;
    this.emit('strategy-clean-snapshots', { ids: [...this.selected] });
    this.selected = new Set();
    this.notice = '已清理所选快照，释放的空间可用于继续保存。';
  }

  private onKeepOnlyDraft() {
    const refusal = canKeepOnlyDraft(this.snapshots);
    if (refusal) {
      this.notice = refusal;
      return;
    }
    this.emit('strategy-keep-only-draft');
    this.notice = '已删除全部快照，仅保留当前未提交内容。';
  }

  private toggle(id: string, checked: boolean) {
    const next = new Set(this.selected);
    if (checked) next.add(id);
    else next.delete(id);
    this.selected = next;
  }

  render() {
    const ratio = usageRatio(this.used, this.quota);
    const candidates = computeCleanupCandidates(this.snapshots);
    const candidateIds = new Set(candidates.map((c) => c.snapshot.id));
    const protectedSnapshots = this.snapshots.filter((s) => !candidateIds.has(s.id));
    const keepOnlyRefusal = canKeepOnlyDraft(this.snapshots);

    return html`
      <h2>⚠ 存储空间接近上限，已进入降级模式</h2>
      <div class="meter ${ratio >= 1 ? 'critical' : ''}">
        <div style="width: ${Math.min(100, ratio * 100)}%"></div>
      </div>
      <div class="usage">
        已用 ${formatBytes(this.used)} / ${formatBytes(this.quota)}
        （${(ratio * 100).toFixed(1)}%）
      </div>

      ${this.failedOperation
        ? html`<div class="failed">
            上次保存失败：${this.failedOperation.reason}。
            当前草稿未丢失，释放空间后将自动重试。
          </div>`
        : nothing}

      <div class="strategies">
        <button class="primary" @click=${this.onExport}>① 导出未导出版本</button>
        <button
          @click=${this.onDeleteSelected}
          ?disabled=${this.selected.size === 0}
        >
          ② 清理所选快照（${this.selected.size}）
        </button>
        <button
          class="danger"
          @click=${this.onKeepOnlyDraft}
          ?disabled=${keepOnlyRefusal !== null}
          title=${keepOnlyRefusal ?? ''}
        >
          ③ 仅保留未提交内容
        </button>
      </div>
      ${keepOnlyRefusal
        ? html`<div class="hint">策略③ 暂不可用：${keepOnlyRefusal}</div>`
        : nothing}

      ${candidates.length > 0
        ? html`<ul class="candidates">
            ${candidates.map(
              ({ snapshot, reason }) => html`
                <li>
                  <input
                    type="checkbox"
                    .checked=${this.selected.has(snapshot.id)}
                    @change=${(e: Event) =>
                      this.toggle(snapshot.id, (e.target as HTMLInputElement).checked)}
                  />
                  <span>${snapshot.label}</span>
                  <span>（${formatBytes(snapshot.size)}）</span>
                  <span class="hint">${reason}</span>
                </li>
              `,
            )}
          </ul>`
        : html`<div class="hint">暂无可清理的快照，请先导出。</div>`}

      ${protectedSnapshots.map(
        (s) => html`
          <div class="protected">
            🔒 ${s.label}（${formatBytes(s.size)}）：唯一/最新未导出版本，受保护不可清理
          </div>
        `,
      )}

      ${this.notice ? html`<div class="notice">${this.notice}</div>` : nothing}
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'degradation-panel': DegradationPanel;
  }
}
