import { describe, expect, it } from 'vitest';
import { buildStore, RECORD_COUNT } from './sampleData';
import { executeQuery } from './engine';
import { createEmptyFilters, toggleExclude, toggleInclude } from './filterState';

describe('facet engine', () => {
  it('无筛选时命中全部记录且分面计数之和等于总量', () => {
    const store = buildStore();
    const filters = createEmptyFilters(store.meta);
    const output = executeQuery(store, filters, '', 10);

    expect(store.size).toBe(RECORD_COUNT);
    expect(output.total).toBe(RECORD_COUNT);
    for (const facetCounts of output.counts) {
      const sum = facetCounts.counts.reduce((acc, value) => acc + value, 0);
      expect(sum).toBe(RECORD_COUNT);
    }
    expect(output.rows).toHaveLength(10);
  });

  it('include 多选为 OR 语义，且总命中等于所选值计数之和', () => {
    const store = buildStore();
    const filters0 = createEmptyFilters(store.meta);
    const initial = executeQuery(store, filters0, '', 1);
    const regionCounts = initial.counts.find((item) => item.key === 'region')!.counts;

    let filters = toggleInclude(filters0, 'region', 0);
    filters = toggleInclude(filters, 'region', 2);
    const output = executeQuery(store, filters, '', 5);

    expect(output.total).toBe(regionCounts[0] + regionCounts[2]);
  });

  it('分面计数忽略自身选择：已选值不会从结果中消失且计数保持可见', () => {
    const store = buildStore();
    let filters = toggleInclude(createEmptyFilters(store.meta), 'brand', 3);
    const output = executeQuery(store, filters, '', 1);
    const brandCounts = output.counts.find((item) => item.key === 'brand')!.counts;

    expect(brandCounts[3]).toBeGreaterThan(0);
    const sum = brandCounts.reduce((acc, value) => acc + value, 0);
    expect(sum).toBe(RECORD_COUNT);
    expect(output.rows.every((row) => row.brand === store.meta.facets.find((f) => f.key === 'brand')!.values[3].label)).toBe(true);
  });

  it('零命中取值仍保留在计数数组中（UI 据此渲染而不删除选项）', () => {
    const store = buildStore();
    let filters = toggleInclude(createEmptyFilters(store.meta), 'category', 0);
    filters = toggleInclude(filters, 'category', 1);
    const output = executeQuery(store, filters, '', 1);
    const subCounts = output.counts.find((item) => item.key === 'subcategory')!.counts;

    expect(subCounts).toHaveLength(store.meta.facets.find((f) => f.key === 'subcategory')!.values.length);
    expect(subCounts.some((count) => count === 0)).toBe(true);
  });

  it('exclude 对结果取反，并与 include 互斥', () => {
    const store = buildStore();
    const empty = createEmptyFilters(store.meta);
    const baseline = executeQuery(store, empty, '', 1);
    const stockCounts = baseline.counts.find((item) => item.key === 'stock')!.counts;

    const excluded = executeQuery(store, toggleExclude(empty, 'stock', 1), '', 1);
    expect(excluded.total).toBe(stockCounts[0]);

    let mixed = toggleInclude(empty, 'region', 1);
    mixed = toggleExclude(mixed, 'region', 1);
    expect(mixed.region.include).toHaveLength(0);
    expect(mixed.region.exclude).toEqual([1]);
  });

  it('跨分面为 AND 语义，关键词进一步收窄结果', () => {
    const store = buildStore();
    let filters = toggleInclude(createEmptyFilters(store.meta), 'category', 0);
    filters = toggleInclude(filters, 'stock', 0);
    const withoutKeyword = executeQuery(store, filters, '', 1);
    const withKeyword = executeQuery(store, filters, '极光', 1);

    expect(withKeyword.total).toBeLessThanOrEqual(withoutKeyword.total);
    expect(withKeyword.rows.every((row) => row.name.includes('极光'))).toBe(true);
  });
});
