import { LitElement, css, html } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import type { CleanupCandidate, DraftSession } from './types.js';
import { DraftStore } from './lib/draft-store.js';
import { downloadJson } from './lib/format.js';
import './components/session-editor.js';
import './components/recovery-center.js';
import './components/cleanup-dialog.js';

@customElement('app-root')
export class AppRoot extends LitElement {
  private store!: DraftStore;

  @state() private sessions: DraftSession[] = [];
  @state() private activeId: string | null = null;
  @state() private now = Date.now();
  @state() private totalBytes = 0;
  @state() private overLimit = false;
  @state() private candidates: CleanupCandidate[] = [];
  @state() private cleanupOpen = false;
  @state() private toast = '';

  private tickTimer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    super();
    this.store = new DraftStore();
  }

  static override styles = css`
    :host {
      display: block;
      max-width: 1100px;
      margin: 0 auto;
      padding: 1.5rem;
      font-family: 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', sans-serif;
      color: #0f172a;
    }
    .layout {
      display: grid;
      grid-template-columns: minmax(280px, 360px) 1fr;
      gap: 1.25rem;
    }
    @media (max-width: 820px) {
      .layout {
        grid-template-columns: 1fr;
      }
    }
    .panel {
      border: 1px solid var(--border, #e2e8f0);
      border-radius: 0.8rem;
      padding: 1rem;
      background: #fff;
    }
    h1 {
      font-size: 1.35rem;
      margin: 0 0 1rem;
    }
    h2 {
      font-size: 1rem;
      margin: 0 0 0.75rem;
    }
    .topbar {
      display: flex;
      gap: 0.5rem;
      flex-wrap: wrap;
      margin-bottom: 1rem;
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
    .title-input {
      width: 100%;
      box-sizing: border-box;
      padding: 0.5rem 0.65rem;
      border: 1px solid var(--border, #cbd5e1);
      border-radius: 0.5rem;
      font: inherit;
      font-weight: 600;
      margin-bottom: 0.75rem;
    }
    .toast {
      position: fixed;
      right: 1.25rem;
      bottom: 1.25rem;
      background: #0f172a;
      color: #fff;
      padding: 0.6rem 1rem;
      border-radius: 0.5rem;
      font-size: 0.85rem;
      z-index: 30;
    }
  `;

  override connectedCallback(): void {
    super.connectedCallback();
    this.sessions = this.store.listSessions();
    this.activeId = this.sessions[0]?.id ?? null;
    this.refreshQuota();
    this.store.subscribe((sessions) => {
      this.sessions = sessions;
      if (this.activeId && !sessions.some((session) => session.id === this.activeId)) {
        this.activeId = sessions[0]?.id ?? null;
      }
      this.refreshQuota();
    });
    this.tickTimer = setInterval(() => {
      this.now = Date.now();
    }, 30_000);
    this.addEventListener('open-session', this.onOpenSession);
    this.addEventListener('discard-session', this.onDiscardSession);
    this.addEventListener('export-session', this.onExportSession);
    this.addEventListener('open-cleanup', () => (this.cleanupOpen = true));
    this.addEventListener('close-cleanup', () => (this.cleanupOpen = false));
    this.addEventListener('export-selected', this.onExportSelected);
    this.addEventListener('delete-selected', this.onDeleteSelected);
    this.addEventListener('touch-session', this.onTouch);
    this.addEventListener('pending-input', this.onPendingInput);
    this.addEventListener('save-draft', this.onSaveDraft);
    this.addEventListener('filter-change', this.onFilterChange);
    this.addEventListener('restore-version', this.onRestoreVersion);
    this.addEventListener('undo-restore', this.onUndoRestore);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    if (this.tickTimer) clearInterval(this.tickTimer);
    this.store.flush();
  }

  private refreshQuota() {
    this.totalBytes = this.store.totalBytes();
    this.overLimit = this.totalBytes > this.store.storageLimitBytes;
    this.candidates = this.store.cleanupCandidates();
  }

  private showToast(message: string) {
    this.toast = message;
    setTimeout(() => {
      if (this.toast === message) this.toast = '';
    }, 2600);
  }

  private activeSession(): DraftSession | null {
    return this.activeId ? this.store.getSession(this.activeId) : null;
  }

  private onOpenSession = (event: Event) => {
    const detail = (event as CustomEvent<{ id: string }>).detail;
    this.activeId = detail.id;
    this.store.touch(detail.id);
  };

  private onDiscardSession = (event: Event) => {
    const detail = (event as CustomEvent<{ id: string }>).detail;
    const session = this.store.getSession(detail.id);
    const confirmed = window.confirm(
      `确定丢弃草稿「${session?.title ?? detail.id}」？该操作只删除这一个会话。`,
    );
    if (confirmed) {
      this.store.discardSession(detail.id);
      this.showToast('草稿已丢弃，其它会话不受影响');
    }
  };

  private onExportSession = (event: Event) => {
    const detail = (event as CustomEvent<{ id: string }>).detail;
    downloadJson(`draft-${detail.id}.json`, this.store.exportAsJson([detail.id]));
  };

  private onExportSelected = (event: Event) => {
    const detail = (event as CustomEvent<{ ids: string[] }>).detail;
    downloadJson('draft-cleanup-export.json', this.store.exportAsJson(detail.ids));
    this.showToast('已导出所选草稿，可放心清理');
  };

  private onDeleteSelected = (event: Event) => {
    const detail = (event as CustomEvent<{ ids: string[] }>).detail;
    const removed = this.store.deleteSessions(detail.ids);
    this.showToast(`已清理 ${removed.length} 个草稿`);
  };

  private onTouch = (event: Event) => {
    const detail = (event as CustomEvent<{ id: string }>).detail;
    this.store.touch(detail.id);
  };

  private onPendingInput = (event: Event) => {
    const detail = (event as CustomEvent<{ id: string; value: string }>).detail;
    this.store.updatePending(detail.id, detail.value);
  };

  private onSaveDraft = (event: Event) => {
    const detail = (event as CustomEvent<{
      id: string;
      report: (state: 'idle' | 'saved' | 'quota', message: string) => void;
    }>).detail;
    const outcome = this.store.saveDraft(detail.id);
    if (outcome.kind === 'quota-exceeded') {
      detail.report('quota', `存储失败：${outcome.error}。请先在恢复中心导出并清理候选。`);
      this.cleanupOpen = true;
      return;
    }
    if (outcome.overLimit) {
      detail.report('quota', '已保存，但已超过存储上限，请导出清理候选后释放空间。');
      this.cleanupOpen = true;
      return;
    }
    detail.report('saved', '已提交为新版本，未提交输入已清空。');
  };

  private onFilterChange = (event: Event) => {
    const detail = (event as CustomEvent<{
      id: string;
      filter: string;
      filterMode: DraftSession['filterMode'];
    }>).detail;
    this.store.updateMeta(detail.id, {
      filter: detail.filter,
      filterMode: detail.filterMode,
    });
  };

  private onRestoreVersion = (event: Event) => {
    const detail = (event as CustomEvent<{ id: string; versionId: string }>).detail;
    const restored = this.store.restoreVersion(detail.id, detail.versionId);
    if (restored) this.showToast('已恢复旧版本，当前草稿已存为快照，可随时回退');
  };

  private onUndoRestore = (event: Event) => {
    const detail = (event as CustomEvent<{ id: string }>).detail;
    const undone = this.store.undoRestore(detail.id);
    if (undone) this.showToast('已回退到恢复前的草稿');
  };

  private createSession = () => {
    const session = this.store.createSession();
    this.activeId = session.id;
  };

  private renameSession = (event: Event) => {
    if (!this.activeId) return;
    const title = (event.target as HTMLInputElement).value;
    this.store.updateMeta(this.activeId, { title });
  };

  private exportAll = () => {
    downloadJson('draft-recovery-all.json', this.store.exportAsJson());
  };

  protected override render() {
    const active = this.activeSession();
    return html`
      <h1>本地草稿恢复中心</h1>
      <div class="topbar">
        <button class="primary" @click=${this.createSession}>新建编辑会话</button>
        <button @click=${this.exportAll}>导出全部草稿</button>
        <button @click=${() => (this.cleanupOpen = true)}>打开清理候选</button>
      </div>
      <div class="layout">
        <div class="panel">
          <recovery-center
            .sessions=${this.sessions}
            .candidates=${this.candidates}
            .overLimit=${this.overLimit}
            .totalBytes=${this.totalBytes}
            .limitBytes=${this.store.storageLimitBytes}
            .activeId=${this.activeId}
            .now=${this.now}
          ></recovery-center>
        </div>
        <div class="panel">
          ${active
            ? html`
                <input
                  class="title-input"
                  .value=${active.title}
                  @change=${this.renameSession}
                  aria-label="会话标题"
                />
                <session-editor .session=${active} .now=${this.now}></session-editor>
              `
            : html`<p>还没有草稿，点击“新建编辑会话”开始。</p>`}
        </div>
      </div>
      <cleanup-dialog
        .open=${this.cleanupOpen}
        .candidates=${this.candidates}
        .now=${this.now}
      ></cleanup-dialog>
      ${this.toast ? html`<div class="toast">${this.toast}</div>` : null}
    `;
  }
}
