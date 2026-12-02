import { describe, expect, it } from 'vitest';
import { buildStore } from './sampleData';
import { executeQuery } from './engine';
import { createEmptyFilters, toggleExclude, toggleInclude } from './filterState';

describe('十万行性能基准', () => {
  it('多分面叠加筛选的全量计数查询在合理时间内完成', () => {
    const store = buildStore();
    let filters = createEmptyFilters(store.meta);
    filters = toggleInclude(filters, 'category', 0);
    filters = toggleInclude(filters, 'category', 2);
    filters = toggleInclude(filters, 'region', 1);
    filters = toggleExclude(filters, 'stock', 1);

    const started = performance.now();
    const output = executeQuery(store, filters, '极光', 25);
    const elapsed = performance.now() - started;

    expect(output.total).toBeGreaterThan(0);
    expect(output.counts).toHaveLength(store.meta.facets.length);
    // 10 万行 × 7 分面全量扫描，目标单次查询低于 150 ms
    expect(elapsed).toBeLessThan(150);
  });
});
