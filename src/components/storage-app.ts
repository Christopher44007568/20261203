import { LitElement, css, html, nothing } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import { formatBytes } from '../storage/degradation.js';
import { SnapshotStore } from '../storage/store.js';
import type { StoreState } from '../storage/types.js';
import './degradation-panel.js';

/** Demo 应用：编辑器 + 保存状态 + 降级面板 */
@customElement('storage-app')
export class StorageApp extends LitElement {
  private store = new SnapshotStore(64 * 1024);

  @state() private state: StoreState = this.store.getState();

  static styles = css`
    :host {
      display: block;
      max-width: 760px;
      margin: 24px auto;
      padding: 0 16px;
    }
    h1 {
      font-size: 20px;
    }
    textarea {
      width: 100%;
      min-height: 120px;
      box-sizing: border-box;
      border: 1px solid #d0d3d9;
      border-radius: 8px;
      padding: 10px;
      font-size: 14px;
      resize: vertical;
    }
    .bar {
      display: flex;
      align-items: center;
      gap: 12px;
      margin: 10px 0 16px;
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
    .status {
      font-size: 13px;
    }
    .status.saved {
      color: #1a7f37;
    }
    .status.failed {
      color: #d03050;
      font-weight: 600;
    }
    .status.dirty {
      color: #8a5a00;
    }
    .panel-wrap {
      margin: 16px 0;
    }
    .snapshots {
      font-size: 13px;
      color: #555;
    }
    .snapshots li {
      padding: 3px 0;
    }
    .demo {
      margin-top: 20px;
      padding-top: 12px;
      border-top: 1px solid #e3e5e8;
      display: flex;
      gap: 8px;
      font-size: 12px;
      color: #999;
      align-items: center;
    }
  `;

  connectedCallback(): void {
    super.connectedCallback();
    this.store.subscribe((s) => {
      this.state = s;
    });
  }

  private onInput(e: Event) {
    this.store.updateDraft((e.target as HTMLTextAreaElement).value);
  }

  private onSave() {
    this.store.commitDraft();
  }

  private onExportAll() {
    for (const file of this.store.exportAllUnexported()) {
      this.download(file.filename, file.payload);
    }
  }

  private download(filename: string, payload: string) {
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  private statusView() {
    const status = this.state.saveStatus;
    switch (status.kind) {
      case 'saved':
        return html`<span class="status saved">✓ 已保存 ${new Date(status.at).toLocaleTimeString()}</span>`;
      case 'save-failed':
        return html`<span class="status failed">✗ 保存失败：${status.reason}</span>`;
      case 'saving':
        return html`<span class="status">保存中…</span>`;
      case 'dirty':
        return html`<span class="status dirty">有未保存的修改</span>`;
      default:
        return this.state.draftDirty
          ? html`<span class="status dirty">有未保存的修改</span>`
          : html`<span class="status">空闲</span>`;
    }
  }

  render() {
    const s = this.state;
    return html`
      <h1>文档编辑器（本地快照存储）</h1>
      <textarea
        placeholder="在此编辑草稿…"
        .value=${s.draft}
        @input=${this.onInput}
      ></textarea>
      <div class="bar">
        <button class="primary" @click=${this.onSave}>保存快照</button>
        ${this.statusView()}
        <span class="status">用量 ${formatBytes(s.used)} / ${formatBytes(s.quota)}</span>
      </div>

      ${s.degraded
        ? html`<div class="panel-wrap">
            <degradation-panel
              .used=${s.used}
              .quota=${s.quota}
              .snapshots=${s.snapshots}
              .failedOperation=${s.failedOperation}
              @strategy-export=${this.onExportAll}
              @strategy-clean-snapshots=${(e: CustomEvent<{ ids: string[] }>) =>
                this.store.deleteSnapshots(e.detail.ids)}
              @strategy-keep-only-draft=${() => this.store.keepOnlyDraft()}
            ></degradation-panel>
          </div>`
        : nothing}

      <ul class="snapshots">
        ${s.snapshots.map(
          (snap) => html`
            <li>
              ${snap.label} — ${formatBytes(snap.size)}
              ${snap.exported ? '（已导出）' : '（未导出）'}
            </li>
          `,
        )}
      </ul>

      <div class="demo">
        Demo 操作：
        <button @click=${() => this.store.fillSpace(56 * 1024)}>填充 56KB 占用</button>
        <button @click=${() => this.store.setQuota(512 * 1024)}>扩容到 512KB</button>
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'storage-app': StorageApp;
  }
}
