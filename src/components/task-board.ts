import { LitElement, css, html, type TemplateResult } from 'lit';
import { StoreController } from '../state/store-controller.js';
import { uiStyles } from '../styles/ui.js';
import type { Task } from '../adapter/types.js';
import './task-composer.js';
import './task-item.js';

type FilterKey = 'all' | 'active' | 'done';

const FILTERS: ReadonlyArray<{ key: FilterKey; label: string }> = [
  { key: 'all', label: '全部' },
  { key: 'active', label: '未完成' },
  { key: 'done', label: '已完成' },
];

/**
 * 任务看板区域：独立的数据区域状态机（loading / ready / error），
 * 内置筛选与新建表单；模式切换时保留筛选等本地 UI 状态。
 */
export class TaskBoard extends LitElement {
  static styles = [uiStyles, css`
    .board-head-row { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
    .filter-tabs {
      display: inline-flex;
      padding: 3px;
      gap: 2px;
      border: 1px solid var(--border);
      border-radius: 10px;
      background: rgba(11, 15, 26, 0.5);
    }
    .filter-tab {
      appearance: none;
      border: 0;
      background: transparent;
      color: var(--text-dim);
      font-size: 12px;
      font-weight: 700;
      padding: 5px 12px;
      border-radius: 7px;
      cursor: pointer;
      font-family: inherit;
    }
    .filter-tab[aria-pressed='true'] {
      background: var(--accent);
      color: #fff;
    }
    .board-body { display: flex; flex-direction: column; gap: 12px; }
    .list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 9px; }
    .loading-bar {
      height: 3px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.06);
      overflow: hidden;
    }
    .loading-bar > span {
      display: block;
      height: 100%;
      width: 35%;
      border-radius: 999px;
      background: linear-gradient(90deg, transparent, var(--accent), transparent);
      animation: board-load 1s ease-in-out infinite;
    }
    @keyframes board-load {
      from { transform: translateX(-120%); }
      to { transform: translateX(320%); }
    }
    .skeleton-row { display: flex; align-items: center; gap: 12px; padding: 13px 14px; border: 1px solid var(--border); border-radius: var(--radius-sm); }
    .skeleton-check { width: 22px; height: 22px; border-radius: 7px; flex: none; }
    .skeleton-lines { flex: 1; display: flex; flex-direction: column; gap: 7px; }
    .skeleton-line { height: 12px; }
    .count-hint { font-size: 12px; color: var(--text-faint); }
  `];

  private readonly storeController = new StoreController(this);
  private filter: FilterKey = 'all';

  private setFilter(key: FilterKey): void {
    this.filter = key;
    this.requestUpdate();
  }

  private statusBadge(status: string): TemplateResult {
    if (status === 'loading') return html`<span class="badge badge-info"><span class="spin" style="width:10px;height:10px;border-width:2px"></span>加载中</span>`;
    if (status === 'error') return html`<span class="badge badge-error"><span class="dot"></span>加载失败</span>`;
    return html`<span class="badge badge-ok"><span class="dot"></span>已就绪</span>`;
  }

  private filterTasks(tasks: readonly Task[]): Task[] {
    if (this.filter === 'active') return tasks.filter((task) => !task.done);
    if (this.filter === 'done') return tasks.filter((task) => task.done);
    return [...tasks];
  }

  private renderSkeletons(): TemplateResult {
    return html`
      <div class="list" aria-hidden="true">
        ${Array.from({ length: 4 }, () => html`
          <div class="skeleton-row">
            <span class="skeleton skeleton-check"></span>
            <span class="skeleton-lines">
              <span class="skeleton skeleton-line" style="width: 72%"></span>
              <span class="skeleton skeleton-line" style="width: 38%; height: 10px"></span>
            </span>
          </div>`)}
      </div>
    `;
  }

  private renderError(error: string): TemplateResult {
    return html`
      <div class="region-error" role="alert">
        <span class="error-icon" aria-hidden="true">!</span>
        <strong style="color: var(--error); font-size: 14px;">任务区域加载失败</strong>
        <p class="mono">${error}</p>
        <button class="btn btn-primary btn-small" @click=${() => this.storeController.store.retryRegion('tasks')}>
          重试加载任务区域
        </button>
      </div>
    `;
  }

  render(): TemplateResult {
    const { regions } = this.storeController.store.snapshot;
    const region = regions.tasks;
    const visible = this.filterTasks(region.data);
    const isRefreshing = region.status === 'loading' && region.data.length > 0;

    return html`
      <section class="panel" aria-label="任务看板区域">
        <div class="panel-head">
          <h2 class="panel-title">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#5b8cff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>
            任务看板
          </h2>
          ${this.statusBadge(region.status)}
          <span class="spacer"></span>
          <div class="filter-tabs" role="group" aria-label="任务筛选">
            ${FILTERS.map((item) => html`
              <button
                type="button"
                class="filter-tab"
                aria-pressed=${this.filter === item.key}
                @click=${() => this.setFilter(item.key)}
              >${item.label}</button>
            `)}
          </div>
        </div>
        <div class="panel-body board-body">
          <task-composer></task-composer>
          ${isRefreshing ? html`<div class="loading-bar" aria-hidden="true"><span></span></div>` : ''}
          ${region.status === 'error' && region.data.length === 0
            ? this.renderError(region.error ?? '未知错误')
            : region.status === 'loading' && region.data.length === 0
              ? this.renderSkeletons()
              : visible.length === 0
                ? html`<div class="empty-state">${this.filter === 'all' ? '还没有任务，先用上方表单创建第一条吧。' : '当前筛选下没有任务。'}</div>`
                : html`
                  <ul class="list">
                    ${visible.map((task) => html`<task-item .task=${task}></task-item>`)}
                  </ul>
                  <p class="count-hint">共 ${region.data.length} 条任务 · 当前显示 ${visible.length} 条 · 数据来自当前适配器模式</p>
                `}
          ${region.status === 'error' && region.data.length > 0
            ? html`<div class="inline-region-error" style="display:flex;align-items:center;gap:10px;padding:9px 12px;border-radius:9px;background:rgba(248,113,113,.1);border:1px solid rgba(248,113,113,.28);color:#fca5a5;font-size:12.5px;flex-wrap:wrap">
              <span>刷新失败：${region.error ?? '未知错误'}</span>
              <button class="btn btn-danger-ghost btn-small" @click=${() => this.storeController.store.retryRegion('tasks')}>重试该区域</button>
            </div>`
            : ''}
        </div>
      </section>
    `;
  }
}

customElements.define('task-board', TaskBoard);
