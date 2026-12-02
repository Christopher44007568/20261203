import type { FacetMeta, FacetSelection } from '../facets/types';

export interface FacetCardDetail {
  facetKey: string;
  code: number;
}

interface FacetCardState {
  meta: FacetMeta;
  selection: FacetSelection;
  counts: number[];
  /** 仅依赖分面：不在当前域内但已选中的取值 */
  outOfScope: Set<number>;
  /** code -> 父取值 label（依赖分面展示用） */
  parentLabels: Map<number, string>;
}

const INCLUDE_EVENT = 'facet-include-toggle';
const EXCLUDE_EVENT = 'facet-exclude-toggle';
const CLEAR_EVENT = 'facet-clear';

export class FacetCardElement extends HTMLElement {
  private state: FacetCardState | null = null;

  connectedCallback(): void {
    this.addEventListener('click', this.handleClick);
  }

  disconnectedCallback(): void {
    this.removeEventListener('click', this.handleClick);
  }

  render(state: FacetCardState): void {
    this.state = state;
    const { meta, selection, counts, outOfScope, parentLabels } = state;
    const active = selection.include.length > 0 || selection.exclude.length > 0;

    const rows = meta.values
      .map((value) => {
        const included = selection.include.includes(value.code);
        const excluded = selection.exclude.includes(value.code);
        const outside = outOfScope.has(value.code);
        const count = counts[value.code] ?? 0;
        const stateClass = included ? 'included' : excluded ? 'excluded' : '';
        const zeroClass = count === 0 && !included && !excluded ? 'zero' : '';
        const parentLabel = parentLabels.get(value.code);
        const parentMarkup = parentLabel ? `<span class="parent-tag">${parentLabel}</span>` : '';
        const outsideMarkup = outside ? '<span class="scope-tag" title="父分面当前选择下不可见，但仍参与筛选">域外已选</span>' : '';
        return `
          <li class="option ${stateClass} ${zeroClass} ${outside ? 'outside' : ''}" data-code="${value.code}">
            <button class="value-btn" data-action="include" aria-pressed="${included}">
              <span class="checkbox" aria-hidden="true">${included ? '✓' : ''}</span>
              <span class="label">${parentMarkup}${outsideMarkup}${value.label}</span>
            </button>
            <button class="exclude-btn ${excluded ? 'is-excluded' : ''}" data-action="exclude"
              aria-pressed="${excluded}" title="排除该取值">${excluded ? '↩' : '⊘'}</button>
            <span class="count" title="命中数">${count.toLocaleString()}</span>
          </li>`;
      })
      .join('');

    this.innerHTML = `
      <section class="facet-card">
        <header class="facet-head">
          <h3>${meta.title}</h3>
          <button class="clear-btn" data-action="clear" ${active ? '' : 'disabled'}>清除</button>
        </header>
        <ul class="options">${rows}</ul>
      </section>`;
  }

  private handleClick = (event: Event): void => {
    const target = event.target as HTMLElement;
    const actionElement = target.closest<HTMLElement>('[data-action]');
    const optionElement = target.closest<HTMLElement>('.option');
    if (!actionElement || !optionElement || !this.state) return;

    const action = actionElement.dataset.action;
    const code = Number(optionElement.dataset.code);
    const facetKey = this.state.meta.key;

    if (action === 'include') {
      this.dispatch(INCLUDE_EVENT, { facetKey, code });
    } else if (action === 'exclude') {
      this.dispatch(EXCLUDE_EVENT, { facetKey, code });
    } else if (action === 'clear') {
      this.dispatch(CLEAR_EVENT, { facetKey, code: -1 });
    }
  };

  private dispatch(name: string, detail: FacetCardDetail): void {
    this.dispatchEvent(new CustomEvent(name, { detail, bubbles: true, composed: true }));
  }
}
