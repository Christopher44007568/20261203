import { describe, expect, it } from 'vitest';
import {
  buildFlatRows,
  computeRestoreScrollTop,
  resolveAnchor,
} from '../src/anchor/anchor-logic.js';
import type { AnchorSnapshot, FeedGroup, FeedItem } from '../src/anchor/types.js';

const groups: FeedGroup[] = [
  { id: 'g1', label: '分组1' },
  { id: 'g2', label: '分组2' },
  { id: 'g3', label: '分组3' },
];

const items: FeedItem[] = [
  item('a', 'g1'),
  item('b', 'g1'),
  item('c', 'g2'),
  item('d', 'g3'),
];

function item(id: string, groupId: string): FeedItem {
  return {
    id,
    groupId,
    title: id,
    body: '',
    heightLevel: 2,
    expanded: false,
  };
}

function snapshot(partial: Partial<AnchorSnapshot>): AnchorSnapshot {
  return {
    itemId: null,
    groupId: null,
    index: 0,
    offsetFromViewportTop: 0,
    capturedAt: 0,
    reason: 'scroll',
    ...partial,
  };
}

describe('buildFlatRows', () => {
  it('按分组输出分组头与条目的扁平行，并使用稳定 key', () => {
    const rows = buildFlatRows(groups, items);
    expect(rows.map((row) => row.key)).toEqual([
      'group:g1',
      'item:a',
      'item:b',
      'group:g2',
      'item:c',
      'group:g3',
      'item:d',
    ]);
  });
});

describe('resolveAnchor', () => {
  const rows = buildFlatRows(groups, items);

  it('目标条目存在时精确恢复，保留原视口偏移', () => {
    const resolved = resolveAnchor(
      rows,
      snapshot({ itemId: 'c', groupId: 'g2', index: 4, offsetFromViewportTop: 37 }),
    );
    expect(resolved).not.toBeNull();
    expect(resolved?.kind).toBe('exact');
    expect(resolved?.row.itemId).toBe('c');
    expect(resolved?.desiredViewportOffset).toBe(37);
  });

  it('条目被删除但分组仍在时，回退到该分组头并归零偏移', () => {
    const remaining = rows.filter((row) => row.itemId !== 'b');
    const resolved = resolveAnchor(
      remaining,
      snapshot({ itemId: 'b', groupId: 'g1', index: 2, offsetFromViewportTop: 80 }),
    );
    expect(resolved?.kind).toBe('group-fallback');
    expect(resolved?.row.kind).toBe('group');
    expect(resolved?.row.groupId).toBe('g1');
    expect(resolved?.desiredViewportOffset).toBe(0);
  });

  it('分组也消失时，回退到下标距离最近的存活分组', () => {
    const remainingGroups = groups.filter((group) => group.id !== 'g2');
    const remainingItems = items.filter((entry) => entry.groupId !== 'g2');
    const remaining = buildFlatRows(remainingGroups, remainingItems);
    // 原下标 4 位于 g2（已删除），最近存活分组应为 g3（下标 3）而非 g1（下标 0）
    const resolved = resolveAnchor(
      remaining,
      snapshot({ itemId: 'c', groupId: 'g2', index: 4, offsetFromViewportTop: 12 }),
    );
    expect(resolved?.kind).toBe('group-fallback');
    expect(resolved?.row.groupId).toBe('g3');
  });

  it('列表为空时返回 null', () => {
    expect(resolveAnchor([], snapshot({ itemId: 'a' }))).toBeNull();
  });

  it('仅记录了分组锚点且分组存活时直接命中分组', () => {
    const resolved = resolveAnchor(rows, snapshot({ groupId: 'g3', index: 5 }));
    expect(resolved?.kind).toBe('group-fallback');
    expect(resolved?.row.groupId).toBe('g3');
  });
});

describe('computeRestoreScrollTop', () => {
  it('按元素 offsetTop 与期望视口偏移计算 scrollTop', () => {
    expect(computeRestoreScrollTop(520, 40, 2000)).toBe(480);
  });

  it('夹紧到 0 与最大滚动距离之间', () => {
    expect(computeRestoreScrollTop(20, 100, 500)).toBe(0);
    expect(computeRestoreScrollTop(900, 0, 300)).toBe(300);
  });
});
