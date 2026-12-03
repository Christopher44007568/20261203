import { LitElement, css, html, type TemplateResult } from 'lit';
import { StoreController } from '../state/store-controller.js';
import { uiStyles } from '../styles/ui.js';
import type { ActivityEvent } from '../adapter/types.js';
import { formatClock } from '../utils/format.js';

const KIND_STYLE: Record<ActivityEvent['kind'], { color: string; label: string; glyph: string }> = {
  seed: { color: '#5b8cff', label: '样例', glyph: '◆' },
  system: { color: '#38bdf8', label: '系统', glyph: '●' },
  task: { color: '#34d399', label: '任务', glyph: '✓' },
};

/** 活动流区域：与任务看板独立加载、独立报错、独立重试。 */
export class ActivityPanel extends LitElement {
  static styles = [uiStyles, css`
    .activity-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 0; }
    .activity-row {
      display: flex;
      gap: 11px;
      padding: 10px 2px;
      border-bottom: 1px solid rgba(43, 54, 80, 0.55);
      align-items: flex-start;
    }
    .activity-row:last-child { border-bottom: 0; }
    .activity-glyph {
      width: 26px; height: 26px; flex: none;
      border-radius: 8px;
      display: grid; place-items: center;
      font-size: 11px;
      border: 1px solid var(--border);
      background: rgba(255, 255, 255, 0.03);
    }
    .activity-body { min-width: 0; flex: 1; }
    .activity-msg { font-size: 12.5px; line-height: 1.55; color: var(--text); word-break: break-word; }
    .activity-meta { margin-top: 2px; font-size: 11px; color: var(--text-faint); display: flex; gap: 7px; align-items: center; }
    .skeleton-activity { display: flex; gap: 11px; padding: 10px 2px; }
  `];

  private readonly storeController = new StoreController(this);

  private renderRow(event: ActivityEvent): TemplateResult {
    const style = KIND_STYLE[event.kind];
    return html`
      <li class="activity-row">
        <span class="activity-glyph" style="color:${style.color}; border-color:${style.color}44; background:${style.color}14" aria-hidden="true">${style.glyph}</span>
        <div class="activity-body">
          <div class="activity-msg">${event.message}</div>
          <div class="activity-meta">
            <span class="badge badge-muted" style="padding:1px 7px">${style.label}</span>
            <span class="mono">${event.id}</span>
            <span>·</span>
            <span>${formatClock(event.at)}</span>
          </div>
        </div>
      </li>
    `;
  }

  render(): TemplateResult {
    const { regions } = this.storeController.store.snapshot;
    const region = regions.activity;

    return html`
      <section class="panel" aria-label="活动流数据区域">
        <div class="panel-head">
          <h2 class="panel-title">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#38bdf8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12h4l3 8 4-16 3 8h4"/></svg>
            活动流
          </h2>
          ${region.status === 'loading'
            ? html`<span class="badge badge-info"><span class="spin" style="width:10px;height:10px;border-width:2px"></span>加载中</span>`
            : region.status === 'error'
              ? html`<span class="badge badge-error"><span class="dot"></span>加载失败</span>`
              : html`<span class="badge badge-ok"><span class="dot"></span>已就绪</span>`}
          <span class="spacer"></span>
          ${region.status === 'error'
            ? html`<button class="btn btn-danger-ghost btn-small" @click=${() => this.storeController.store.retryRegion('activity')}>重试</button>`
            : ''}
        </div>
        <div class="panel-body">
          ${region.status === 'error' && region.data.length === 0
            ? html`
              <div class="region-error" role="alert">
                <span class="error-icon" aria-hidden="true">!</span>
                <strong style="color: var(--error); font-size: 13.5px;">活动流区域加载失败</strong>
                <p class="mono">${region.error ?? '未知错误'}</p>
                <button class="btn btn-primary btn-small" @click=${() => this.storeController.store.retryRegion('activity')}>重试活动流</button>
              </div>`
            : region.status === 'loading' && region.data.length === 0
              ? html`
                <div aria-hidden="true">
                  ${Array.from({ length: 4 }, () => html`
                    <div class="skeleton-activity">
                      <span class="skeleton" style="width:26px;height:26px;border-radius:8px;flex:none"></span>
                      <span style="flex:1;display:flex;flex-direction:column;gap:7px">
                        <span class="skeleton" style="height:12px;width:80%"></span>
                        <span class="skeleton" style="height:10px;width:42%"></span>
                      </span>
                    </div>`)}
                </div>`
              : region.data.length === 0
                ? html`<div class="empty-state">暂无活动记录。</div>`
                : html`<ul class="activity-list scroll-area" style="max-height: 268px">${region.data.map((event) => this.renderRow(event))}</ul>`}
        </div>
      </section>
    `;
  }
}

customElements.define('activity-panel', ActivityPanel);
