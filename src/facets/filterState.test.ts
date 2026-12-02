import { describe, expect, it } from 'vitest';
import { buildStore } from './sampleData';
import {
  activeFacetCount,
  clearAllFilters,
  clearFacet,
  createEmptyFilters,
  dependentDomainCodes,
  toggleExclude,
  toggleInclude
} from './filterState';

describe('filter state helpers', () => {
  it('同一取值在 include/exclude 间互斥切换', () => {
    const meta = buildStore().meta;
    let filters = createEmptyFilters(meta);

    filters = toggleInclude(filters, 'brand', 1);
    expect(filters.brand.include).toEqual([1]);

    filters = toggleExclude(filters, 'brand', 1);
    expect(filters.brand.include).toEqual([]);
    expect(filters.brand.exclude).toEqual([1]);

    filters = toggleInclude(filters, 'brand', 1);
    expect(filters.brand.include).toEqual([1]);
    expect(filters.brand.exclude).toEqual([]);

    filters = toggleInclude(filters, 'brand', 1);
    expect(filters.brand.include).toEqual([]);
    expect(activeFacetCount(filters)).toBe(0);
  });

  it('清除单个分面与全部清除', () => {
    const meta = buildStore().meta;
    let filters = toggleInclude(createEmptyFilters(meta), 'brand', 1);
    filters = toggleExclude(filters, 'region', 2);
    expect(activeFacetCount(filters)).toBe(2);

    filters = clearFacet(filters, 'brand');
    expect(filters.brand).toEqual({ include: [], exclude: [] });
    expect(activeFacetCount(filters)).toBe(1);

    expect(activeFacetCount(clearAllFilters(meta))).toBe(0);
  });

  it('依赖分面随父分面收窄，但域外已选值保留并继续参与筛选', () => {
    const meta = buildStore().meta;
    const empty = createEmptyFilters(meta);

    const fullDomain = dependentDomainCodes(meta, 'subcategory', empty);
    expect(fullDomain.domain.size).toBe(meta.facets[1].values.length);

    let filters = toggleInclude(empty, 'subcategory', 10);
    const parentCode = meta.facets[1].values[10].parentCode!;
    const otherParent = parentCode === 0 ? 1 : 0;
    filters = toggleInclude(filters, 'category', otherParent);

    const scoped = dependentDomainCodes(meta, 'subcategory', filters);
    expect(scoped.domain.has(10)).toBe(false);
    expect(scoped.outOfScopeSelected.has(10)).toBe(true);
    expect(filters.subcategory.include).toContain(10);
  });
});
