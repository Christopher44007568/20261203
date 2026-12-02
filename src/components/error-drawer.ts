import { ErrorStore } from '../core/store';
import { DEFAULT_FILTERS } from '../core/types';
import type { ErrorFilters, ErrorGroup } from '../core/types';
import { escapeHtml, formatRelative, formatTime, TYPE_BADGE, TYPE_LABELS } from './format';
import drawerStyles from './drawer.css?inline';

const TIME_PRESETS = [
  { id: 'all', label: '全部时间', minutes: 0 },
  { id: '15m', label: '最近 15 分钟', minutes: 15 },
  { id: '1h', label: '最近 1 小时', minutes: 60 },
  { id: '24h', label: '最近 24 小时', minutes: 24 * 60 },
  { id: '7d', label: '最近 7 天', minutes: 7 * 24 * 60 }
] as const;

export class ErrorDrawerElement extends HTMLElement {
  static observedAttributes = ['open'];

  private root: ShadowRoot;
  private _store: ErrorStore | null = null;
  private filters: ErrorFilters = { ...DEFAULT_FILTERS };
  private expanded = new Set<string>();
  private unsubscribers: Array<() => void> = [];
  private rafQueued = false;

  constructor() {
    super();
    this.root = this.attachShadow({ mode: 'open' });
  }

  connectedCallback(): void {
    this.renderShell();
    this.bindEvents();
    if (this._store) this.subscribeStore();
  }

  disconnectedCallback(): void {
    this.unsubscribers.forEach((off) => off());
    this.unsubscribers = [];
  }

  attributeChangedCallback(name: string, _old: string | null, value: string | null): void {
    if (name === 'open') {
      const isOpen = value !== null;
      this.root.host.toggleAttribute('open', isOpen);
      const panel = this.root.querySelector('.panel');
      panel?.classList.toggle('is-open', isOpen);
      if (isOpen) {
        this._store?.markRead();
        this.scheduleRender();
      }
    }
  }

  get open(): boolean {
    return this.hasAttribute('open');
  }

  set open(value: boolean) {
    this.toggleAttribute('open', value);
  }

  get store(): ErrorStore | null {
    return this._store;
  }

  set store(store: ErrorStore | null) {
    this.unsubscribers.forEach((off) => off());
    this.unsubscribers = [];
    this._store = store;
    if (this.isConnected && store) this.subscribeStore();
    this.scheduleRender();
  }

  private subscribeStore(): void {
    if (!this._store) return;
    this.unsubscribers.push(
      this._store.on('add', () => this.scheduleRender()),
      this._store.on('clear', () => this.scheduleRender()),
      this._store.on('read', () => this.scheduleRender())
    );
  }

  /** 合并多次事件为一帧一次渲染，错误风暴下也不卡顿主页面 */
  private scheduleRender(): void {
    if (this.rafQueued) return;
    this.rafQueued = true;
    requestAnimationFrame(() => {
      this.rafQueued = false;
      this.renderContent();
    });
  }

  private renderShell(): void {
    this.root.innerHTML = `
      <style>${drawerStyles}</style>
      <div class="backdrop" part="backdrop" hidden></div>
      <aside class="panel" part="panel" role="dialog" aria-modal="false"
        aria-label="前端错误审阅抽屉">
        <header class="header">
          <h2>错误审阅</h2>
          <div class="header-actions">
            <button type="button" class="btn" data-action="clear-all" title="只清理错误记录，不影响业务草稿">
              清理全部
            </button>
            <button type="button" class="btn btn-icon" data-action="close" aria-label="关闭抽屉">✕</button>
          </div>
        </header>
        <section class="filters" aria-label="筛选条件">
          <label class="field">
            <span>页面</span>
            <select data-filter="page"></select>
          </label>
          <label class="field">
            <span>类型</span>
            <select data-filter="type">
              <option value="all">全部类型</option>
              <option value="script">脚本异常</option>
              <option value="resource">资源加载失败</option>
              <option value="promise">未处理 Promise</option>
            </select>
          </label>
          <label class="field">
            <span>时间</span>
            <select data-filter="time">
              ${TIME_PRESETS.map((preset) =>
                `<option value="${preset.id}">${preset.label}</option>`).join('')}
            </select>
          </label>
          <label class="field field-grow">
            <span>关键字</span>
            <input type="search" data-filter="text" placeholder="搜索消息 / 文件 / 资源 URL" />
          </label>
        </section>
        <div class="summary" role="status"></div>
        <div class="list" tabindex="0" aria-live="polite"></div>
      </aside>`;
  }

  private bindEvents(): void {
    this.root.addEventListener('click', (event) => {
      const actionTarget = (event.target as HTMLElement).closest('[data-action]') as HTMLElement | null;
      if (!actionTarget) return;
      const action = actionTarget.dataset.action;
      if (action === 'close') {
        this.open = false;
      } else if (action === 'clear-all') {
        this.handleClearAll();
      } else if (action === 'clear-group') {
        const fingerprint = actionTarget.dataset.fingerprint;
        if (fingerprint) this._store?.clear(fingerprint);
        this.expanded.delete(fingerprint ?? '');
      } else if (action === 'toggle-group') {
        const fingerprint = actionTarget.dataset.fingerprint ?? '';
        if (this.expanded.has(fingerprint)) this.expanded.delete(fingerprint);
        else this.expanded.add(fingerprint);
        this.renderContent();
      }
    });

    this.root.addEventListener('change', (event) => {
      const target = event.target as HTMLElement;
      const filterName = target.dataset.filter;
      if (!filterName || !this._store) return;
      if (filterName === 'page') {
        this.filters.page = (target as HTMLSelectElement).value;
      } else if (filterName === 'type') {
        this.filters.type = (target as HTMLSelectElement).value as ErrorFilters['type'];
      } else if (filterName === 'time') {
        this.applyTimePreset((target as HTMLSelectElement).value);
      }
      this.renderContent();
    });

    this.root.addEventListener('input', (event) => {
      const target = event.target as HTMLElement;
      if (target.dataset.filter === 'text') {
        this.filters.text = (target as HTMLInputElement).value;
        this.renderContent();
      }
    });

    // ESC 关闭抽屉；不拦截页面其余键盘操作
    this.root.addEventListener('keydown', (event) => {
      if ((event as KeyboardEvent).key === 'Escape' && this.open) this.open = false;
    });
  }

  private applyTimePreset(presetId: string): void {
    const preset = TIME_PRESETS.find((item) => item.id === presetId);
    if (!preset || preset.minutes === 0) {
      this.filters.since = 0;
      this.filters.until = 0;
    } else {
      this.filters.since = Date.now() - preset.minutes * 60_000;
      this.filters.until = 0;
    }
  }

  private handleClearAll(): void {
    if (!this._store) return;
    const total = this._store.getTotalCount();
    const confirmed = total === 0 || window.confirm(
      `确认清理全部 ${total} 条错误记录？\n业务草稿与页面其他数据不会被清空。`
    );
    if (confirmed) {
      this.expanded.clear();
      this._store.clear();
    }
  }

  private renderContent(): void {
    const store = this._store;
    if (!store) return;
    this.syncPageOptions(store.getPages());

    const groups = store.getFiltered(this.filters);
    const visibleCount = groups.reduce((sum, group) => sum + group.count, 0);
    const summary = this.root.querySelector('.summary');
    if (summary) {
      summary.textContent = groups.length === 0
        ? '当前筛选条件下没有错误'
        : `${groups.length} 组错误，共发生 ${visibleCount} 次`;
    }

    const list = this.root.querySelector('.list');
    if (list) list.innerHTML = groups.map((group) => this.renderGroup(group)).join('');
  }

  /** 更新页面下拉项并保留当前选择 */
  private syncPageOptions(pages: string[]): void {
    const select = this.root.querySelector('[data-filter="page"]') as HTMLSelectElement | null;
    if (!select) return;
    const current = this.filters.page;
    const options = ['<option value="all">全部页面</option>']
      .concat(pages.map((page) =>
        `<option value="${escapeHtml(page)}">${escapeHtml(page)}</option>`));
    select.innerHTML = options.join('');
    select.value = current === 'all' || pages.includes(current) ? current : 'all';
    this.filters.page = select.value as ErrorFilters['page'];
  }

  private renderGroup(group: ErrorGroup): string {
    const isOpen = this.expanded.has(group.fingerprint);
    const pages = group.pages.map((page) =>
      `<span class="tag">${escapeHtml(page)}</span>`).join('');
    return `
      <article class="group ${isOpen ? 'is-expanded' : ''}" data-group="${escapeHtml(group.fingerprint)}">
        <button type="button" class="group-head" data-action="toggle-group"
          data-fingerprint="${escapeHtml(group.fingerprint)}" aria-expanded="${isOpen}">
          <span class="caret" aria-hidden="true">${isOpen ? '▾' : '▸'}</span>
          <span class="badge ${TYPE_BADGE[group.type]}">${TYPE_LABELS[group.type]}</span>
          <span class="message" title="${escapeHtml(group.message)}">${escapeHtml(group.message)}</span>
          <span class="count" title="合并后的累计发生次数">×${group.count}</span>
        </button>
        <div class="group-meta">
          <span class="meta-item">最近：${formatRelative(group.lastSeen)}</span>
          <span class="meta-item">首次：${formatTime(group.firstSeen)}</span>
          <span class="meta-item">规则：${escapeHtml(group.ruleName)}</span>
          <span class="pages">${pages}</span>
          <button type="button" class="btn btn-small" data-action="clear-group"
            data-fingerprint="${escapeHtml(group.fingerprint)}">清理此组</button>
        </div>
        ${isOpen ? this.renderSamples(group) : ''}
      </article>`;
  }

  private renderSamples(group: ErrorGroup): string {
    const rows = group.samples.map((record) => {
      const location = record.filename
        ? `${escapeHtml(record.filename)}${record.lineno ? `:${record.lineno}:${record.colno ?? ''}` : ''}`
        : '无文件位置';
      const stack = record.stack
        ? `<pre class="stack">${escapeHtml(record.stack)}</pre>` : '';
      const resource = record.resourceUrl
        ? `<div class="detail-line">资源：${escapeHtml(record.resourceUrl)}</div>` : '';
      return `
        <div class="sample">
          <div class="sample-head">
            <span>${formatTime(record.timestamp)}</span>
            <span class="tag">${escapeHtml(record.page)}</span>
          </div>
          <div class="detail-line">位置：${location}</div>
          ${resource}
          ${stack}
        </div>`;
    }).join('');
    return `<div class="samples"><h4>原始样本（保留最近 ${group.samples.length} 条，累计 ${group.count} 次）</h4>${rows}</div>`;
  }
}
