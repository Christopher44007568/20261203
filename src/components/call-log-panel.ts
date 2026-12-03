import { LitElement, css, html, type TemplateResult } from 'lit';
import { StoreController } from '../state/store-controller.js';
import { uiStyles } from '../styles/ui.js';
import { MODE_LABEL, type AdapterCallRecord, type AdapterMode, type AdapterCallStatus } from '../adapter/types.js';
import { formatClock, formatDuration, shortKey } from '../utils/format.js';

const MODE_BADGE: Record<AdapterMode, string> = {
  sample: 'badge-info',
  delay: 'badge-warn',
  fail: 'badge-error',
};

const STATUS_BADGE: Record<AdapterCallStatus, string> = {
  ok: 'badge-ok',
  error: 'badge-error',
  aborted: 'badge-warn',
};

const STATUS_LABEL: Record<AdapterCallStatus, string> = {
  ok: '成功',
  error: '失败',
  aborted: '取消',
};

/** 适配器调用日志：每条请求的模式、耗时、状态、幂等键与回放标记。 */
export class CallLogPanel extends LitElement {
  static styles = [uiStyles, css`
    .log-list { list-style: none; margin: 0; padding: 0; max-height: 420px; display: flex; flex-direction: column; }
    .log-row {
      display: grid;
      grid-template-columns: 34px minmax(0, 1fr) auto;
      gap: 10px;
      align-items: center;
      padding: 8px 10px;
      border-bottom: 1px solid rgba(43, 54, 80, 0.5);
      font-size: 12px;
    }
    .log-row:last-child { border-bottom: 0; }
    .log-seq { color: var(--text-faint); text-align: right; }
    .log-main { min-width: 0; display: flex; flex-direction: column; gap: 3px; }
    .log-method { font-weight: 700; color: var(--text); display: flex; align-items: center; gap: 7px; flex-wrap: wrap; }
    .log-detail { color: var(--text-faint); display: flex; gap: 7px; align-items: center; flex-wrap: wrap; }
    .log-right { display: flex; align-items: center; gap: 8px; justify-content: flex-end; }
    .log-duration { color: var(--text-dim); font-variant-numeric: tabular-nums; min-width: 52px; text-align: right; }
    .replay-tag {
      font-size: 10px; font-weight: 800; padding: 1px 6px; border-radius: 5px;
      color: var(--ok); background: rgba(52,211,153,.14); border: 1px solid rgba(52,211,153,.3);
    }
    .error-text { color: #fca5a5; }
    .log-stats { display: flex; gap: 6px; }
  `];

  private readonly storeController = new StoreController(this);

  private renderRow(record: AdapterCallRecord): TemplateResult {
    return html`
      <li class="log-row" title=${record.errorMessage ?? record.requestId}>
        <span class="log-seq mono">#${record.seq}</span>
        <span class="log-main">
          <span class="log-method">
            <span class="mono">${record.method}</span>
            <span class="badge ${MODE_BADGE[record.mode]}" style="padding:1px 7px">${MODE_LABEL[record.mode]}</span>
            ${record.replayed ? html`<span class="replay-tag">幂等回放</span>` : ''}
          </span>
          <span class="log-detail mono">
            <span>${formatClock(record.startedAt)}</span>
            <span>·</span>
            <span>key: ${shortKey(record.idempotencyKey)}</span>
            ${record.errorCode ? html`<span>·</span><span class="error-text">${record.errorCode}</span>` : ''}
          </span>
        </span>
        <span class="log-right">
          <span class="log-duration mono">${formatDuration(record.durationMs)}</span>
          <span class="badge ${STATUS_BADGE[record.status]}">${STATUS_LABEL[record.status]}</span>
        </span>
      </li>
    `;
  }

  render(): TemplateResult {
    const { calls } = this.storeController.store.snapshot;
    const ok = calls.filter((call) => call.status === 'ok').length;
    const error = calls.filter((call) => call.status === 'error').length;
    const aborted = calls.filter((call) => call.status === 'aborted').length;

    return html`
      <section class="panel" aria-label="适配器调用日志">
        <div class="panel-head">
          <h2 class="panel-title">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#34d399" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 17l6-6-6-6"/><path d="M12 19h8"/></svg>
            适配器调用日志
          </h2>
          <span class="spacer"></span>
          <div class="log-stats">
            <span class="count-pill" style="font-size:11px;font-weight:700;padding:3px 9px;border-radius:999px;border:1px solid var(--border);color:var(--ok)">成功 ${ok}</span>
            <span class="count-pill" style="font-size:11px;font-weight:700;padding:3px 9px;border-radius:999px;border:1px solid var(--border);color:var(--error)">失败 ${error}</span>
            <span class="count-pill" style="font-size:11px;font-weight:700;padding:3px 9px;border-radius:999px;border:1px solid var(--border);color:var(--warn)">取消 ${aborted}</span>
          </div>
          <button class="btn btn-ghost btn-small" @click=${() => this.storeController.store.clearCalls()}>清空</button>
        </div>
        <div class="panel-body" style="padding: 6px 10px 10px;">
          ${calls.length === 0
            ? html`<div class="empty-state" style="margin:8px 4px">暂无调用记录。切换模式或执行任务操作后，这里会逐条记录适配器调用。</div>`
            : html`<ul class="log-list scroll-area">${calls.map((record) => this.renderRow(record))}</ul>`}
        </div>
      </section>
    `;
  }
}

customElements.define('call-log-panel', CallLogPanel);
