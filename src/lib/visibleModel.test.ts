import { describe, expect, it } from 'vitest';
import { CHECK_GROUPS, CHECK_ITEMS, countByStatus } from '../data/checkItems';
import { SelectionStore } from './selectionStore';
import {
  buildVisibleModel,
  clampScrollTopForRow,
  getVirtualRange,
} from './visibleModel';
import { GROUP_ROW_HEIGHT, ITEM_ROW_HEIGHT } from '../types';

function build(
  statusFilter: Parameters<typeof buildVisibleModel>[0]['statusFilter'] = 'all',
  collapsed: string[] = [],
) {
  return buildVisibleModel({
    items: CHECK_ITEMS,
    groups: CHECK_GROUPS,
    statusFilter,
    collapsedGroupIds: new Set(collapsed),
  });
}

describe('buildVisibleModel', () => {
  it('全量展开时包含 10 个分组头与十万个检查项行，高度精确', () => {
    const model = build();
    expect(model.groupRows).toHaveLength(10);
    expect(model.itemRows).toHaveLength(100_000);
    expect(model.rows).toHaveLength(100_010);
    expect(model.totalHeight).toBe(
      10 * GROUP_ROW_HEIGHT + 100_000 * ITEM_ROW_HEIGHT,
    );
    expect(model.visibleItemIds).toHaveLength(100_000);
    expect(model.itemRowById.size).toBe(100_000);
  });

  it('状态筛选后只保留命中项与非空分组，且行内状态全部符合规则', () => {
    const counts = countByStatus(CHECK_ITEMS);
    for (const status of ['pending', 'passed', 'failed'] as const) {
      const model = build(status);
      expect(model.filteredItemCount).toBe(counts[status]);
      expect(model.visibleItemCount).toBe(counts[status]);
      for (const row of model.itemRows) {
        expect(row.item.status).toBe(status);
      }
      // 每个有命中的分组都应出现；本数据三种状态在每组都有分布。
      expect(model.groupRows).toHaveLength(10);
    }
  });

  it('折叠分组后其检查项从模型与批量目标中移除，高度相应减少', () => {
    const model = build('all', ['group-3']);
    expect(model.groupRows).toHaveLength(10);
    expect(model.itemRows).toHaveLength(90_000);
    expect(model.visibleItemIds).toHaveLength(90_000);
    // group-3 对应序号 20001..30000，折叠后其首尾均不在模型中。
    expect(model.itemRowById.has('chk-020001')).toBe(false);
    expect(model.itemRowById.has('chk-030000')).toBe(false);
    expect(model.itemRowById.has('chk-040001')).toBe(true);
    expect(model.totalHeight).toBe(10 * GROUP_ROW_HEIGHT + 90_000 * ITEM_ROW_HEIGHT);
  });

  it('筛选 + 折叠叠加时，批量目标严格等于“符合筛选规则且分组展开”的 id', () => {
    const model = build('failed', ['group-1', 'group-2']);
    const expected = CHECK_ITEMS.filter(
      (item) => item.status === 'failed' && item.groupId !== 'group-1' && item.groupId !== 'group-2',
    ).map((item) => item.id);
    expect(model.visibleItemIds).toEqual(expected);
  });
});

describe('批量勾选与清空筛选的计数一致性', () => {
  it('筛选异常并批量勾选后清空筛选，总数保持为批量目标数，且未命中项未被选中', () => {
    const store = new SelectionStore();

    const filtered = build('failed');
    store.addMany(filtered.visibleItemIds);
    const failedCount = filtered.visibleItemIds.length;
    expect(store.size).toBe(failedCount);

    // 模拟“清空筛选”：模型恢复全量，但选择仓库不动。
    const full = build('all');
    expect(store.size).toBe(failedCount);

    // 所有被选中的 id 都是异常项；通过/待检项一个都没被批量波及。
    const selectedItems = CHECK_ITEMS.filter((item) => store.has(item.id));
    expect(selectedItems).toHaveLength(failedCount);
    expect(selectedItems.every((item) => item.status === 'failed')).toBe(true);
    expect(full.visibleItemIds.length).toBe(100_000);
  });

  it('筛选视图中先手动选若干项，再批量勾选，清空筛选后计数 = 全量保留的选择数', () => {
    const store = new SelectionStore();
    const pendingModel = build('pending');
    const firstThree = pendingModel.visibleItemIds.slice(0, 3);
    for (const id of firstThree) store.toggle(id);
    expect(store.size).toBe(3);

    store.addMany(pendingModel.visibleItemIds);
    const pendingCount = pendingModel.visibleItemIds.length;
    expect(store.size).toBe(pendingCount); // 3 个已包含在批量目标内，不重复计数

    const fullModel = build('all');
    expect(store.size).toBe(pendingCount);
    for (const id of firstThree) expect(store.has(id)).toBe(true);
    // 全量列表里任意非 pending 项都不应被选中
    const leaked = fullModel.itemRows.filter(
      (row) => row.item.status !== 'pending' && store.has(row.item.id),
    );
    expect(leaked).toHaveLength(0);
  });

  it('折叠状态下批量只作用于展开分组，展开后可继续补齐且计数正确', () => {
    const store = new SelectionStore();
    const collapsed = build('all', ['group-1']);
    store.addMany(collapsed.visibleItemIds);
    expect(store.size).toBe(90_000);
    expect(store.has('chk-000001')).toBe(false);

    const expanded = build('all');
    // 对完整模型再执行一次批量（模拟展开后再次批量），补齐 group-1。
    store.addMany(expanded.visibleItemIds);
    expect(store.size).toBe(100_000);
    expect(store.has('chk-000001')).toBe(true);
  });
});

describe('getVirtualRange', () => {
  const model = build();
  const viewport = 760;

  it('顶部首屏包含第 0 行且区间为正', () => {
    const range = getVirtualRange(model.rows, 0, viewport, 12);
    expect(range.start).toBe(0);
    expect(range.end).toBeGreaterThan(10);
    expect(range.end).toBeLessThan(80);
  });

  it('滚动到十万行附近时区间覆盖末尾行', () => {
    const bottom = model.totalHeight - viewport;
    const range = getVirtualRange(model.rows, bottom, viewport, 12);
    expect(range.end).toBe(model.rows.length);
    expect(range.start).toBeLessThan(model.rows.length - 20);
    const lastRow = model.rows[model.rows.length - 1]!;
    expect(range.start).toBeLessThanOrEqual(model.rows.indexOf(lastRow));
  });

  it('二分区间与朴素扫描在多个滚动位置结果一致', () => {
    const positions = [0, 1000, 50_000, 3_000_000, model.totalHeight / 2, model.totalHeight - 100];
    for (const scrollTop of positions) {
      const range = getVirtualRange(model.rows, scrollTop, viewport, 12);
      const viewTop = Math.max(0, scrollTop - 12 * ITEM_ROW_HEIGHT);
      const viewBottom = scrollTop + viewport + 12 * ITEM_ROW_HEIGHT;
      let naiveStart = 0;
      while (
        naiveStart < model.rows.length &&
        model.rows[naiveStart]!.top + model.rows[naiveStart]!.height <= viewTop
      ) {
        naiveStart += 1;
      }
      let naiveEnd = naiveStart;
      while (
        naiveEnd < model.rows.length &&
        model.rows[naiveEnd]!.top < viewBottom
      ) {
        naiveEnd += 1;
      }
      expect(range.start).toBe(naiveStart);
      expect(range.end).toBe(Math.max(naiveStart, naiveEnd));
    }
  });

  it('clampScrollTopForRow 能把越界行带入视口且不超出滚动范围', () => {
    const row = model.itemRows[50_000]!;
    const target = clampScrollTopForRow(
      row.top,
      row.height,
      0,
      viewport,
      model.totalHeight,
    );
    expect(target).toBe(row.top + row.height - viewport);
    expect(target).toBeLessThanOrEqual(model.totalHeight - viewport);
  });
});
