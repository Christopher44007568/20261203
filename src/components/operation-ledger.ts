import { LitElement, css, html, type TemplateResult } from 'lit';
import { StoreController } from '../state/store-controller.js';
import { uiStyles } from '../styles/ui.js';
import type { OpRecord, OpStatus } from '../state/state-types.js';
import { formatClock } from '../utils/format.js';

const STATUS_META: Record<OpStatus, { label: string; badge: string }> = {
  pending: { label: '进行中', badge: 'badge-info' },
  succeeded: { label: '已完成', badge: 'badge-ok' },
  failed: { label: '失败', badge: 'badge-error' },
  canceled: { label: '已取消', badge: 'badge-warn' },
};

const TYPE_GLYPH: Record<OpRecord['type'], string> = {
  create: '＋',
  toggle: '✓',
  rename: '✎',
  delete: '🗑',
};

/** 操作台账：每个写操作一条，状态机 + 幂等键让恢复只重放未完成项。 */
export class OperationLedger extends LitElement {
  static styles = [uiStyles, css`
    .ledger-head-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    .count-pills { display: flex; gap: 6px; flex-wrap: wrap; }
    .count-pill {
      font-size: 11px; font-weight: 700; padding: 3px 9px; border-radius: 999px;
      border: 1px solid var(--border); color: var(--text-dim); background: rgba(255,255,255,.03);
      font-variant-numeric: tabular-nums;
    }
    .count-pill[data-tone='ok'] { color: var(--ok); border-color: rgba(52,211,153,.3); }
    .count-pill[data-tone='error'] { color: var(--error); border-color: rgba(248,113,113,.32); }
    .count-pill[data-tone='warn'] { color: var(--warn); border-color: rgba(251,191,36,.3); }
    .count-pill[data-tone='info'] { color: var(--info); border-color: rgba(56,189,248,.3); }
    .ledger-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; max-height: 380px; }
    .op-row {
      border: 1px solid var(--border);
      border-radius: 11px;
      background: rgba(255, 255, 255, 0.02);
      padding: 10px 12px;
      display: flex;
      flex-direction: column;
      gap: 7px;
    }
    .op-row[data-status='failed'] { border-color: rgba(248,113,113,.35); background: rgba(248,113,113,.05); }
    .op-row[data-status='canceled'] { border-color: rgba(251,191,36,.32); background: rgba(251,191,36,.045); }
    .op-top { display: flex; align-items: center; gap: 9px; min-width: 0; }
    .op-glyph {
      width: 26px; height: 26px; flex: none; border-radius: 8px;
      display: grid; place-items: center; font-size: 13px;
      border: 1px solid var(--border); background: rgba(255,255,255,.04);
    }
    .op-label { font-size: 12.5px; font-weight: 600; line-height: 1.45; word-break: break-word; flex: 1; min-width: 0; }
    .op-meta { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; font-size: 11px; color: var(--text-faint); }
    .op-error {
      font-size: 11.5px; color: #fca5a5; line-height: 1.5; word-break: break-word;
      display: flex; gap: 6px; align-items: flex-start;
    }
    .op-actions { display: flex; gap: 8px; align-items: center; }
    .policy-note {
      margin-top: 12px;
      padding: 10px 12px;
      border-radius: 10px;
      border: 1px dashed var(--border-strong);
      color: var(--text-dim);
      font-size: 11.5px;
      line-height: 1.6;
    }
    .recovery-strip {
      display: flex; align-items: center; gap: 9px;
      margin-bottom: 10px; padding: 9px 12px;
      border-radius: 10px;
      background: rgba(91, 140, 255, 0.12);
      border: 1px solid rgba(91, 140, 255, 0.35);
      color: #b9ccff; font-size: 12.5px; font-weight: 600;
    }
  `];

  private readonly storeController = new StoreController(this);

  private renderOp(op: OpRecord): TemplateResult {
    const meta = STATUS_META[op.status];
    return html`
      <li class="op-row" data-status=${op.status}>
        <div class="op-top">
          <span class="op-glyph" aria-hidden="true">${TYPE_GLYPH[op.type]}</span>
          <span class="op-label">${op.label}</span>
          <span class="badge ${meta.badge}">
            ${op.status === 'pending' ? html`<span class="spin" style="width:10px;height:10px;border-width:2px"></span>` : html`<span class="dot"></span>`}
            ${meta.label}
          </span>
        </div>
        <div class="op-meta">
          <span class="mono" title="幂等键（重试保持不变）">key=${op.id}</span>
          <span>·</span>
          <span>尝试 ${op.attempts} 次</span>
          <span>·</span>
          <span>${formatClock(op.updatedAt)}</span>
        </div>
        ${op.error ? html`<div class="op-error"><span aria-hidden="true">⚠</span><span>${op.error}</span></div>` : ''}
        ${(op.status === 'failed' || op.status === 'canceled')
          ? html`
            <div class="op-actions">
              <button class="btn btn-primary btn-small" @click=${() => this.storeController.store.retryOp(op.id)}>
                ${op.status === 'canceled' ? '重新提交此操作' : '重试此操作'}
              </button>
              <span class="mono" style="color:var(--text-faint)">复用同一幂等键，适配器侧去重</span>
            </div>`
          : ''}
      </li>
    `;
  }

  render(): TemplateResult {
    const { ops, recovery } = this.storeController.store.snapshot;
    const count = (status: OpStatus): number => ops.filter((op) => op.status === status).length;
    const unfinished = count('failed') + count('canceled');

    return html`
      <section class="panel" aria-label="操作台账">
        <div class="panel-head">
          <h2 class="panel-title">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#fbbf24" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 6h13M8 12h13M8 18h13"/><path d="M3 6h.01M3 12h.01M3 18h.01"/></svg>
            操作台账
          </h2>
          <span class="spacer"></span>
          <div class="ledger-head-actions">
            <div class="count-pills" aria-label="操作状态计数">
              <span class="count-pill" data-tone="info">进行中 ${count('pending')}</span>
              <span class="count-pill" data-tone="ok">已完成 ${count('succeeded')}</span>
              <span class="count-pill" data-tone="error">失败 ${count('failed')}</span>
              <span class="count-pill" data-tone="warn">取消 ${count('canceled')}</span>
            </div>
            <button
              class="btn btn-primary btn-small"
              ?disabled=${unfinished === 0 || recovery?.running === true}
              @click=${() => this.storeController.store.retryAllUnfinished()}
              title="仅重试失败/取消的操作；已完成操作不会再次提交"
            >
              ${recovery?.running ? html`<span class="spin" style="width:11px;height:11px;border-width:2px"></span> 恢复中…` : '重试全部未完成'}
            </button>
          </div>
        </div>
        <div class="panel-body">
          ${recovery?.running
            ? html`<div class="recovery-strip" role="status"><span class="spin"></span>正在恢复 ${recovery.count} 个未完成操作（已完成操作跳过）…</div>`
            : ''}
          ${ops.length === 0
            ? html`<div class="empty-state">台账为空：在任务看板中新增、勾选、重命名或删除任务，<br/>每个写操作都会在这里记录状态、尝试次数与幂等键。</div>`
            : html`<ul class="ledger-list scroll-area">${ops.map((op) => this.renderOp(op))}</ul>`}
          <div class="policy-note">
            恢复策略：模式切回可用模式时，仅自动重放 <strong style="color:var(--error)">失败</strong> 与 <strong style="color:var(--warn)">取消</strong> 的操作；
            <strong style="color:var(--ok)">已完成</strong> 操作保留结果且不会再次提交。每个操作的幂等键固定为操作 id，即使重试也不会在适配器侧产生重复数据。
          </div>
        </div>
      </section>
    `;
  }
}

customElements.define('operation-ledger', OperationLedger);
