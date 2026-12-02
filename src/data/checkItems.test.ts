import { describe, expect, it } from 'vitest';
import {
  CHECK_GROUPS,
  CHECK_ITEMS,
  ITEMS_PER_GROUP,
  TOTAL_ITEM_COUNT,
  countByStatus,
  createCheckItems,
} from './checkItems';

describe('check data', () => {
  it('生成恰好十万条检查项，且 id 全局唯一稳定', () => {
    expect(CHECK_ITEMS).toHaveLength(TOTAL_ITEM_COUNT);
    expect(CHECK_ITEMS).toHaveLength(100_000);
    const ids = new Set(CHECK_ITEMS.map((item) => item.id));
    expect(ids.size).toBe(TOTAL_ITEM_COUNT);
    expect(CHECK_ITEMS[0]!.id).toBe('chk-000001');
    expect(CHECK_ITEMS[99_999]!.id).toBe('chk-100000');
  });

  it('十个分组各一万条，且都能在分组表中找到', () => {
    expect(CHECK_GROUPS).toHaveLength(10);
    for (const group of CHECK_GROUPS) {
      const inGroup = CHECK_ITEMS.filter((item) => item.groupId === group.id);
      expect(inGroup).toHaveLength(ITEMS_PER_GROUP);
    }
  });

  it('状态取值合法且三种状态都有可观数量', () => {
    const counts = countByStatus(CHECK_ITEMS);
    expect(counts.pending + counts.passed + counts.failed).toBe(TOTAL_ITEM_COUNT);
    for (const status of ['pending', 'passed', 'failed'] as const) {
      expect(counts[status]).toBeGreaterThan(5_000);
    }
  });

  it('相同种子生成完全相同的数据（确定性）', () => {
    const again = createCheckItems(20261203);
    expect(again).toEqual(CHECK_ITEMS);
  });
});
