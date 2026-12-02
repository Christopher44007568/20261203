import { FacetWorkerClient } from '../facets/workerClient';
import {
  activeFacetCount,
  clearAllFilters,
  clearFacet,
  createEmptyFilters,
  dependentDomainCodes,
  toggleExclude,
  toggleInclude
} from '../facets/filterState';
import type {
  DatasetMeta,
  FacetCountResult,
  FilterState,
  ResultRow
} from '../facets/types';
import { FacetCardElement, type FacetCardDetail } from './facetCard';
import { ResultTableElement } from './resultTable';
import { appStyles } from './styles';

const PAGE_SIZE = 25;
const DEBOUNCE_MS = 60;

export class FacetAppElement extends HTMLElement {
  private meta: DatasetMeta | null = null;
  private filters: FilterState = {};
  private counts: FacetCountResult[] = [];
  private rows: ResultRow[] = [];
  private total = 0;
  private keyword = '';
  private buildMs = 0;
  private elapsedMs = 0;
  private debounceTimer: ReturnType<typeof setTimeout> | null = null;
  private client: FacetWorkerClient | null = null;

  connectedCallback(): void {
    this.attachShadow({ mode: 'open' });
    this.shadowRoot!.innerHTML = `<style>${appStyles}</style><div class="loading">正在生成 100,000 条本地样例数据…</div>`;
    this.client = new FacetWorkerClient({
      onReady: (meta, buildMs) => {
        this.meta = meta;
        this.buildMs = buildMs;
        this.filters = createEmptyFilters(meta);
        this.mount();
        this.requestQuery();
      },
      onResult: (result) => {
        this.counts = result.counts;
        this.rows = result.rows;
        this.total = result.total;
        this.elapsedMs = result.elapsedMs;
        this.update();
      },
      onError: (message) => {
        this.shadowRoot!.querySelector('.loading')!.textContent = `出错了：${message}`;
      }
    });
    this.client.init();
    this.addEventListener('facet-include-toggle', this.onInclude);
    this.addEventListener('facet-exclude-toggle', this.onExclude);
    this.addEventListener('facet-clear', this.onClearFacet);
  }

  disconnectedCallback(): void {
    if (this.debounceTimer) clearTimeout(this.debounceTimer);
    this.client?.dispose();
  }

  private onInclude = (event: Event) => {
    const { facetKey, code } = (event as CustomEvent<FacetCardDetail>).detail;
    this.filters = toggleInclude(this.filters, facetKey, code);
    this.requestQuery();
  };

  private onExclude = (event: Event) => {
    const { facetKey, code } = (event as CustomEvent<FacetCardDetail>).detail;
    this.filters = toggleExclude(this.filters, facetKey, code);
    this.requestQuery();
  };

  private onClearFacet = (event: Event) => {
    const { facetKey } = (event as CustomEvent<FacetCardDetail>).detail;
    this.filters = clearFacet(this.filters, facetKey);
    this.requestQuery();
  };

  private onClearAll = (): void => {
    if (!this.meta) return;
    this.filters = clearAllFilters(this.meta);
    this.keyword = '';
    const input = this.shadowRoot?.querySelector('.keyword-input') as HTMLInputElement | null;
    if (input) input.value = '';
    this.requestQuery();
  };

  private onKeywordInput = (event: Event) => {
    this.keyword = (event.target as HTMLInputElement).value;
    this.requestQuery();
  };

  private requestQuery(): void {
    if (this.debounceTimer) clearTimeout(this.debounceTimer);
    this.debounceTimer = setTimeout(() => {
      this.client?.query(this.filters, this.keyword, PAGE_SIZE);
      this.renderPending();
    }, DEBOUNCE_MS);
  }

  private renderPending(): void {
    const badge = this.shadowRoot?.querySelector('.pending-badge');
    if (badge) badge.classList.add('visible');
  }

  private countsFor(key: string): number[] {
    return this.counts.find((item) => item.key === key)?.counts ?? [];
  }

  private cardStates() {
    if (!this.meta) return [];
    const categoryMeta = this.meta.facets.find((facet) => facet.key === 'category');
    return this.meta.facets.map((facet) => {
      const selection = this.filters[facet.key] ?? { include: [], exclude: [] };
      const { domain, outOfScopeSelected } = dependentDomainCodes(this.meta!, facet.key, this.filters);
      const parentLabels = new Map<number, string>();
      if (facet.kind === 'dependent') {
        for (const value of facet.values) {
          const parent = categoryMeta?.values[value.parentCode!];
          if (parent) parentLabels.set(value.code, parent.label);
        }
      }
      return {
        key: facet.key,
        meta: facet,
        selection,
        counts: this.countsFor(facet.key),
        outOfScope: new Set([...outOfScopeSelected].filter((code) => !domain.has(code))),
        parentLabels
      };
    });
  }

  private mount(): void {
    if (!this.meta) return;
    const root = this.shadowRoot!;
    const activeCount = activeFacetCount(this.filters);

    root.innerHTML = `
      <style>${appStyles}</style>
      <div class="app">
        <header class="app-header">
          <div>
            <h2>本地十万条记录 · 分面搜索</h2>
            <p class="meta-line">
              <span class="build-ms">数据构建 ${this.buildMs.toFixed(1)} ms</span>
              <span class="elapsed-ms">Worker 查询 -- ms</span>
              <span class="pending-badge">计算中…</span>
            </p>
          </div>
          <div class="header-actions">
            <input class="keyword-input" type="search" placeholder="搜索名称 / 品牌 / 地区…"
              aria-label="关键词搜索" />
            <button class="clear-all-btn" ${activeCount > 0 ? '' : 'disabled'}>全部清除</button>
          </div>
        </header>
        <div class="chips-bar"></div>
        <div class="layout">
          <aside class="sidebar"><div class="cards-host"></div></aside>
          <main class="content"><result-table></result-table></main>
        </div>
      </div>`;

    const host = root.querySelector('.cards-host')!;
    for (let index = 0; index < this.cardStates().length; index += 1) {
      const card = document.createElement('facet-card') as FacetCardElement;
      host.appendChild(card);
    }

    root.querySelector('.clear-all-btn')!.addEventListener('click', this.onClearAll);
    root.querySelector('.keyword-input')!.addEventListener('input', this.onKeywordInput);
  }

  /** 增量更新：不重建输入框与卡片骨架，避免输入失焦与滚动位置重置 */
  private update(): void {
    if (!this.meta) return;
    const root = this.shadowRoot!;
    const host = root.querySelector('.cards-host');
    if (!host) return;

    const states = this.cardStates();
    host.querySelectorAll<FacetCardElement>('facet-card').forEach((card, index) => {
      const state = states[index];
      if (state) card.render(state);
    });

    const chipsBar = root.querySelector('.chips-bar')!;
    chipsBar.innerHTML = this.buildChips();
    this.bindChipEvents(root);

    const table = root.querySelector('result-table') as ResultTableElement;
    table.render(this.meta, this.rows, this.total);

    root.querySelector('.elapsed-ms')!.textContent = `Worker 查询 ${this.elapsedMs.toFixed(2)} ms`;
    root.querySelector('.pending-badge')!.classList.remove('visible');

    const clearAll = root.querySelector('.clear-all-btn') as HTMLButtonElement;
    clearAll.disabled = activeFacetCount(this.filters) === 0 && this.keyword.trim() === '';
  }

  private buildChips(): string {
    if (!this.meta) return '';
    const items: string[] = [];
    for (const facet of this.meta.facets) {
      const selection = this.filters[facet.key];
      if (!selection) continue;
      for (const code of selection.include) {
        items.push(chipMarkup(facet.key, code, facet.values[code]?.label ?? '', 'include'));
      }
      for (const code of selection.exclude) {
        items.push(chipMarkup(facet.key, code, facet.values[code]?.label ?? '', 'exclude'));
      }
    }
    if (this.keyword.trim()) {
      items.push(`<span class="chip chip-keyword" data-chip-keyword>关键词：${escapeHtml(this.keyword.trim())}<button data-chip-action="keyword" aria-label="清除关键词">×</button></span>`);
    }
    return items.join('');
  }

  private bindChipEvents(root: ShadowRoot): void {
    root.querySelectorAll<HTMLElement>('[data-chip-action]').forEach((element) => {
      element.addEventListener('click', () => {
        const action = element.dataset.chipAction;
        const facetKey = element.dataset.facetKey;
        const code = Number(element.dataset.code);
        if (action === 'keyword') {
          this.keyword = '';
        } else if (action === 'include' && facetKey) {
          this.filters = toggleInclude(this.filters, facetKey, code);
        } else if (action === 'exclude' && facetKey) {
          this.filters = toggleExclude(this.filters, facetKey, code);
        }
        this.requestQuery();
      });
    });
  }
}

function chipMarkup(facetKey: string, code: number, label: string, kind: 'include' | 'exclude'): string {
  return `
    <span class="chip ${kind === 'exclude' ? 'chip-exclude' : 'chip-include'}">
      ${kind === 'exclude' ? '排除 ' : ''}${escapeHtml(label)}
      <button data-chip-action="${kind}" data-facet-key="${facetKey}" data-code="${code}" aria-label="移除">×</button>
    </span>`;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}
