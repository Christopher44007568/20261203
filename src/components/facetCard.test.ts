// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { FacetCardElement } from './facetCard';
import type { FacetMeta, FacetSelection } from '../facets/types';

const meta: FacetMeta = {
  key: 'brand',
  title: '品牌',
  kind: 'single',
  values: [
    { code: 0, id: 'b0', label: '极光' },
    { code: 1, id: 'b1', label: '蓝鲸' },
    { code: 2, id: 'b2', label: '远山' }
  ]
};

function renderCard(selection: FacetSelection, counts: number[], outOfScope = new Set<number>()) {
  if (!customElements.get('facet-card')) {
    customElements.define('facet-card', FacetCardElement);
  }
  const card = new FacetCardElement();
  document.body.appendChild(card);
  card.connectedCallback();
  card.render({
    meta,
    selection,
    counts,
    outOfScope,
    parentLabels: new Map()
  });
  return card;
}

describe('FacetCardElement', () => {
  it('渲染全部选项及实时计数，零命中选项依然存在', () => {
    const card = renderCard({ include: [], exclude: [] }, [1200, 340, 0]);
    const options = card.querySelectorAll('.option');
    expect(options).toHaveLength(3);
    expect(card.querySelectorAll('.count')[2].textContent).toBe('0');
    expect(options[2].classList.contains('zero')).toBe(true);
    expect(card.querySelector('.clear-btn')!.hasAttribute('disabled')).toBe(true);
  });

  it('已选值即使计数为 0 也不显示为禁用，仍可点击参与筛选', () => {
    const card = renderCard({ include: [2], exclude: [] }, [1200, 340, 0]);
    const selected = card.querySelectorAll('.option')[2];
    expect(selected.classList.contains('included')).toBe(true);
    expect(selected.classList.contains('zero')).toBe(false);
    expect(selected.querySelector('button')!.disabled).toBe(false);
  });

  it('点击选项派发 include 事件，点击 ⊘ 派发 exclude 事件', () => {
    const card = renderCard({ include: [], exclude: [] }, [1, 1, 1]);
    const includeSpy = vi.fn();
    const excludeSpy = vi.fn();
    card.addEventListener('facet-include-toggle', includeSpy);
    card.addEventListener('facet-exclude-toggle', excludeSpy);

    (card.querySelectorAll<HTMLElement>('.value-btn')[1]).click();
    expect(includeSpy).toHaveBeenCalledTimes(1);
    expect((includeSpy.mock.calls[0][0] as CustomEvent).detail).toEqual({ facetKey: 'brand', code: 1 });

    card.querySelectorAll<HTMLElement>('.exclude-btn')[0].click();
    expect(excludeSpy).toHaveBeenCalledTimes(1);
    expect((excludeSpy.mock.calls[0][0] as CustomEvent).detail).toEqual({ facetKey: 'brand', code: 0 });
  });

  it('排除态与域外已选标记正确渲染', () => {
    const card = renderCard(
      { include: [], exclude: [0] },
      [0, 10, 5],
      new Set([0])
    );
    expect(card.querySelectorAll('.option')[0].classList.contains('excluded')).toBe(true);
    expect(card.querySelector('.scope-tag')!.textContent).toBe('域外已选');
    expect(card.querySelector('.clear-btn')!.hasAttribute('disabled')).toBe(false);
  });
});
