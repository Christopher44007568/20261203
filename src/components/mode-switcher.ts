import { LitElement, css, html, type TemplateResult } from 'lit';
import { StoreController } from '../state/store-controller.js';
import { uiStyles } from '../styles/ui.js';
import { ADAPTER_MODES, MODE_DESCRIPTION, MODE_LABEL, type AdapterMode } from '../adapter/types.js';

const MODE_HINT: Record<AdapterMode, string> = {
  sample: '≈24ms · 固定样例',
  delay: '200–3000ms 可调',
  fail: '≈280ms 后拒绝',
};

/**
 * 适配器模式切换器：三个模式按钮 + 延迟滑块。
 * 切换只调用 Store.setMode（状态驱动），不发生任何页面刷新。
 */
export class ModeSwitcher extends LitElement {
  static styles = [uiStyles, css`
    :host { display: block; }
    .switcher {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 12px;
    }
    .mode-card {
      position: relative;
      text-align: left;
      padding: 14px 16px 13px;
      border-radius: var(--radius);
      border: 1px solid var(--border);
      background: linear-gradient(180deg, var(--panel) 0%, #151c2c 100%);
      color: var(--text);
      cursor: pointer;
      font-family: inherit;
      transition: border-color 0.15s ease, transform 0.1s ease, box-shadow 0.15s ease, background 0.15s;
      display: flex;
      flex-direction: column;
      gap: 6px;
      overflow: hidden;
    }
    .mode-card:hover { border-color: var(--border-strong); transform: translateY(-1px); }
    .mode-card[aria-pressed='true'] {
      border-color: var(--accent);
      box-shadow: 0 0 0 1px var(--accent), 0 12px 28px rgba(91, 140, 255, 0.18);
      background: linear-gradient(180deg, rgba(91, 140, 255, 0.16) 0%, rgba(91, 140, 255, 0.05) 100%);
    }
    .mode-card[data-mode='fail'][aria-pressed='true'] {
      border-color: var(--error);
      box-shadow: 0 0 0 1px var(--error), 0 12px 28px rgba(248, 113, 113, 0.16);
      background: linear-gradient(180deg, rgba(248, 113, 113, 0.14) 0%, rgba(248, 113, 113, 0.04) 100%);
    }
    .mode-card[data-mode='delay'][aria-pressed='true'] {
      border-color: var(--warn);
      box-shadow: 0 0 0 1px var(--warn), 0 12px 28px rgba(251, 191, 36, 0.14);
      background: linear-gradient(180deg, rgba(251, 191, 36, 0.13) 0%, rgba(251, 191, 36, 0.04) 100%);
    }
    .mode-top { display: flex; align-items: center; gap: 9px; }
    .mode-icon {
      width: 30px; height: 30px; border-radius: 9px;
      display: grid; place-items: center; flex: none;
      background: rgba(255, 255, 255, 0.06);
      border: 1px solid var(--border);
    }
    .mode-name { font-size: 15px; font-weight: 800; }
    .mode-active-mark {
      margin-left: auto; font-size: 11px; font-weight: 700;
      color: var(--accent); display: inline-flex; align-items: center; gap: 5px;
    }
    .mode-card[data-mode='fail'] .mode-active-mark { color: var(--error); }
    .mode-card[data-mode='delay'] .mode-active-mark { color: var(--warn); }
    .mode-desc { margin: 0; font-size: 12px; line-height: 1.55; color: var(--text-dim); min-height: 38px; }
    .mode-meta { display: flex; align-items: center; gap: 8px; margin-top: 2px; }
    .mode-hint { font-size: 11px; color: var(--text-faint); }
    .delay-row {
      margin-top: 12px;
      display: flex; align-items: center; gap: 12px;
      padding: 10px 14px;
      border: 1px solid var(--border);
      border-radius: var(--radius-sm);
      background: rgba(255, 255, 255, 0.025);
    }
    .delay-row label { font-size: 12.5px; font-weight: 700; color: var(--text-dim); white-space: nowrap; }
    .delay-row input[type='range'] { flex: 1; accent-color: var(--warn); cursor: pointer; }
    .delay-value {
      min-width: 64px; text-align: right; font-weight: 800; font-size: 13px;
      color: var(--warn); font-variant-numeric: tabular-nums;
    }
    .switcher-foot {
      display: flex; align-items: center; gap: 8px; margin-top: 10px;
      font-size: 12px; color: var(--text-faint);
      flex-wrap: wrap;
    }
    .foot-text { flex: 1; min-width: 220px; line-height: 1.6; }
    .foot-retry { margin-left: auto; }
    .recovery-hint { display: inline-flex; align-items: center; gap: 6px; color: var(--info); font-weight: 700; }
    .live-dot { width: 8px; height: 8px; border-radius: 50%; background: var(--ok); box-shadow: 0 0 0 4px rgba(52,211,153,.15); }
    @media (max-width: 860px) {
      .switcher { grid-template-columns: 1fr; }
      .mode-desc { min-height: 0; }
    }
  `];

  private readonly storeController = new StoreController(this);

  private chooseMode(mode: AdapterMode): void {
    void this.storeController.store.setMode(mode);
  }

  private onDelayInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.storeController.store.setDelayMs(Number(input.value));
  }

  private modeIcon(mode: AdapterMode): TemplateResult {
    if (mode === 'sample') {
      return html`<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#5b8cff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>`;
    }
    if (mode === 'delay') {
      return html`<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#fbbf24" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>`;
    }
    return html`<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#f87171" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 2.5 20h19L12 3Z"/><path d="M12 10v4"/><path d="M12 17.5v.5"/></svg>`;
  }

  render(): TemplateResult {
    const snapshot = this.storeController.store.snapshot;
    const { mode, delayMs } = snapshot;
    const errorRegions = (['tasks', 'activity'] as const).filter(
      (region) => snapshot.regions[region].status === 'error',
    );
    return html`
      <section class="panel" aria-label="适配器模式切换">
        <div class="panel-body" style="padding: 16px;">
          <div class="switcher" role="group" aria-label="数据适配器模式">
            ${ADAPTER_MODES.map((item) => html`
              <button
                type="button"
                class="mode-card"
                data-mode=${item}
                aria-pressed=${mode === item}
                @click=${() => this.chooseMode(item)}
              >
                <span class="mode-top">
                  <span class="mode-icon">${this.modeIcon(item)}</span>
                  <span class="mode-name">${MODE_LABEL[item]}</span>
                  ${mode === item ? html`<span class="mode-active-mark"><span class="dot" style="width:7px;height:7px;border-radius:50%;background:currentColor"></span>当前</span>` : ''}
                </span>
                <p class="mode-desc">${MODE_DESCRIPTION[item]}</p>
                <span class="mode-meta">
                  <span class="badge ${item === 'sample' ? 'badge-info' : item === 'delay' ? 'badge-warn' : 'badge-error'}">${MODE_LABEL[item]}</span>
                  <span class="mode-hint mono">${MODE_HINT[item]}</span>
                </span>
              </button>
            `)}
          </div>
          <div class="delay-row">
            <label for="delay-range">延迟时长（delay 模式）</label>
            <input
              id="delay-range"
              type="range"
              min="200"
              max="3000"
              step="100"
              .value=${String(delayMs)}
              @input=${this.onDelayInput}
              aria-valuetext=${`${delayMs} 毫秒`}
            />
            <span class="delay-value mono">${delayMs}ms</span>
          </div>
          <div class="switcher-foot">
            <span class="live-dot" aria-hidden="true"></span>
            <span class="foot-text">模式切换为纯状态切换：不刷新页面、不重建组件；旧模式在途请求会被中止并在台账中明确结算。</span>
            ${errorRegions.length > 0
              ? html`<button
                  type="button"
                  class="btn btn-danger-ghost btn-small foot-retry"
                  @click=${() => this.storeController.store.retryErrorRegions()}
                  title="仅重新加载当前错误态区域，不影响已就绪区域与已完成操作"
                >重试失败区域（${errorRegions.length}）</button>`
              : snapshot.recovery?.running
                ? html`<span class="recovery-hint"><span class="spin" style="width:11px;height:11px;border-width:2px"></span>正在恢复未完成操作…</span>`
                : ''}
          </div>
        </div>
      </section>
    `;
  }
}

customElements.define('mode-switcher', ModeSwitcher);
