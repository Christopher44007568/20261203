import { LitElement, css, html, type TemplateResult } from 'lit';
import { StoreController } from '../state/store-controller.js';
import { uiStyles } from '../styles/ui.js';
import type { Task } from '../adapter/types.js';
import type { OpRecord } from '../state/state-types.js';
import { formatClock } from '../utils/format.js';

/**
 * 单个任务行：勾选完成、内联重命名、删除。
 * 忙碌/失败状态直接从台账派生，保证与 Store 状态一致。
 */
export class TaskItem extends LitElement {
  static properties = {
    task: { type: Object },
  };

  static styles = [uiStyles, css`
    :host { display: block; }
    .task-item {
      display: flex;
      align-items: flex-start;
      gap: 12px;
      padding: 12px 14px;
      border: 1px solid var(--border);
      border-radius: var(--radius-sm);
      background: rgba(255, 255, 255, 0.02);
      transition: border-color 0.15s ease, background 0.15s ease, opacity 0.15s;
    }
    .task-item:hover { border-color: var(--border-strong); background: rgba(255, 255, 255, 0.035); }
    .task-item[data-done='true'] { opacity: 0.72; }
    .task-item[data-busy='true'] { border-color: rgba(91, 140, 255, 0.5); }
    .check {
      width: 22px; height: 22px; margin-top: 1px; flex: none;
      border-radius: 7px;
      border: 1.5px solid var(--border-strong);
      background: rgba(11, 15, 26, 0.6);
      color: #fff;
      display: grid; place-items: center;
      cursor: pointer;
      padding: 0;
      transition: background 0.15s, border-color 0.15s, transform 0.08s;
    }
    .check:hover:not(:disabled) { border-color: var(--ok); }
    .check[aria-checked='true'] {
      background: linear-gradient(180deg, #3ddca6, #22b57f);
      border-color: transparent;
    }
    .check:active:not(:disabled) { transform: scale(0.92); }
    .check:disabled { cursor: progress; opacity: 0.7; }
    .task-main { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px; }
    .task-title {
      font-size: 13.5px;
      font-weight: 600;
      line-height: 1.5;
      word-break: break-word;
    }
    .task-item[data-done='true'] .task-title {
      text-decoration: line-through;
      color: var(--text-dim);
    }
    .task-meta { color: var(--text-faint); display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
    .task-actions { display: flex; align-items: center; gap: 4px; flex: none; }
    .icon-btn {
      width: 30px; height: 30px;
      border-radius: 8px;
      border: 1px solid transparent;
      background: transparent;
      color: var(--text-faint);
      display: grid; place-items: center;
      cursor: pointer;
      padding: 0;
      transition: color 0.15s, background 0.15s, border-color 0.15s;
    }
    .icon-btn:hover { color: var(--text); background: rgba(255, 255, 255, 0.07); border-color: var(--border); }
    .icon-btn.danger:hover { color: var(--error); background: rgba(248, 113, 113, 0.12); border-color: rgba(248, 113, 113, 0.35); }
    .rename-form { display: flex; gap: 8px; align-items: center; }
    .rename-input {
      flex: 1; min-width: 0;
      padding: 7px 10px;
      border-radius: 8px;
      border: 1px solid var(--accent);
      background: rgba(11, 15, 26, 0.7);
      color: var(--text);
      font-size: 13px;
    }
    .inline-op-error {
      margin-top: 5px;
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
      padding: 7px 10px;
      border-radius: 8px;
      background: rgba(248, 113, 113, 0.1);
      border: 1px solid rgba(248, 113, 113, 0.28);
      color: #fca5a5;
      font-size: 12px;
    }
    .inline-op-error .retry-link {
      appearance: none; border: 0; background: transparent;
      color: var(--error); font-weight: 800; cursor: pointer;
      text-decoration: underline; text-underline-offset: 3px; padding: 0;
      font-size: 12px;
    }
  `];

  declare task: Task;

  private readonly storeController = new StoreController(this);
  private editing = false;
  private editDraft = '';

  private findRelatedOp(): OpRecord | undefined {
    const { ops } = this.storeController.store.snapshot;
    return ops.find((op) => {
      if (op.status === 'succeeded') return false;
      if (op.payload.kind === 'create') return this.task.id === `tmp-${op.id}`;
      return op.payload.id === this.task.id;
    });
  }

  private get busy(): boolean {
    return this.storeController.store.snapshot.ops.some((op) => {
      if (op.status !== 'pending') return false;
      if (op.payload.kind === 'create') return this.task.id === `tmp-${op.id}`;
      return op.payload.id === this.task.id;
    });
  }

  private toggle(): void {
    this.storeController.store.submitToggle(this.task);
  }

  private removeTask(): void {
    this.storeController.store.submitDelete(this.task);
  }

  private startEdit(): void {
    this.editDraft = this.task.title;
    this.editing = true;
    this.requestUpdate();
    this.updateComplete.then(() => {
      const input = this.renderRoot.querySelector<HTMLInputElement>('.rename-input');
      input?.focus();
      input?.select();
    });
  }

  private cancelEdit(): void {
    this.editing = false;
    this.requestUpdate();
  }

  private onEditInput(event: Event): void {
    this.editDraft = (event.target as HTMLInputElement).value;
  }

  private saveEdit(): void {
    const title = this.editDraft.trim();
    if (title && title !== this.task.title) {
      this.storeController.store.submitRename(this.task, title);
    }
    this.editing = false;
    this.requestUpdate();
  }

  private onEditKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter') {
      event.preventDefault();
      this.saveEdit();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      this.cancelEdit();
    }
  }

  private renderRenameForm(): TemplateResult {
    return html`
      <form class="rename-form" @submit=${(event: SubmitEvent) => { event.preventDefault(); this.saveEdit(); }}>
        <input
          class="rename-input"
          type="text"
          maxlength="80"
          aria-label="重命名任务"
          .value=${this.editDraft}
          @input=${this.onEditInput}
          @keydown=${this.onEditKeydown}
        />
        <button type="submit" class="btn btn-primary btn-small">保存</button>
        <button type="button" class="btn btn-ghost btn-small" @click=${this.cancelEdit}>取消</button>
      </form>
    `;
  }

  render(): TemplateResult {
    const related = this.findRelatedOp();
    const busy = this.busy;
    return html`
      <li class="task-item" data-done=${this.task.done} data-busy=${busy}>
        <button
          type="button"
          class="check"
          role="checkbox"
          aria-checked=${this.task.done}
          aria-label=${this.task.done ? '标记为未完成' : '标记为完成'}
          ?disabled=${busy}
          @click=${this.toggle}
        >
          ${this.task.done
            ? html`<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>`
            : ''}
        </button>
        <div class="task-main">
          ${this.editing ? this.renderRenameForm() : html`
            <span class="task-title">${this.task.title}</span>
            <span class="task-meta">
              <span class="mono">${this.task.id}</span>
              <span>·</span>
              <span>创建于 ${formatClock(this.task.createdAt)}</span>
              ${busy ? html`<span class="badge badge-info"><span class="spin" style="width:10px;height:10px;border-width:2px"></span>同步中</span>` : ''}
            </span>
          `}
          ${related && (related.status === 'failed' || related.status === 'canceled')
            ? html`
              <div class="inline-op-error">
                <span>${related.status === 'canceled' ? '操作已取消：' : '提交失败：'}${related.error ?? '未知错误'}</span>
                <button type="button" class="retry-link" @click=${() => this.storeController.store.retryOp(related.id)}>
                  重试此操作
                </button>
              </div>`
            : ''}
        </div>
        <div class="task-actions">
          <button type="button" class="icon-btn" title="重命名" aria-label="重命名任务" ?disabled=${busy} @click=${this.startEdit}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
          </button>
          <button type="button" class="icon-btn danger" title="删除" aria-label="删除任务" ?disabled=${busy} @click=${this.removeTask}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/></svg>
          </button>
        </div>
      </li>
    `;
  }
}

customElements.define('task-item', TaskItem);
