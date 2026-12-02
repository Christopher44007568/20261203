import type {
  AnchorSnapshot,
  FeedGroup,
  FeedItem,
  FlatRow,
  ResolvedAnchor,
} from './types.js';

/**
 * 将分组 + 条目展开为可渲染的扁平行序列。
 * key 与 feed-row 元素上的 data-row-key 一一对应。
 */
export function buildFlatRows(
  groups: readonly FeedGroup[],
  items: readonly FeedItem[],
): FlatRow[] {
  const rows: FlatRow[] = [];
  for (const group of groups) {
    rows.push({
      kind: 'group',
      key: `group:${group.id}`,
      groupId: group.id,
      itemId: null,
    });
    for (const item of items) {
      if (item.groupId !== group.id) continue;
      rows.push({
        kind: 'item',
        key: `item:${item.id}`,
        groupId: group.id,
        itemId: item.id,
      });
    }
  }
  return rows;
}

/**
 * 依据快照在当前行序列中解析锚点。
 *
 * 解析优先级：
 * 1. 目标条目仍存在 -> 精确恢复（保持原视口偏移）
 * 2. 目标条目被删除但其分组仍在 -> 回退到该分组头（偏移归零）
 * 3. 连分组也消失了 -> 回退到下标最近的存活分组（偏移归零）
 * 4. 列表已空 -> 返回 null
 */
export function resolveAnchor(
  rows: readonly FlatRow[],
  snapshot: AnchorSnapshot,
): ResolvedAnchor | null {
  if (rows.length === 0) return null;

  const keyByRow = new Map<FlatRow, number>();
  rows.forEach((row, index) => keyByRow.set(row, index));

  if (snapshot.itemId) {
    const itemIndex = rows.findIndex((row) => row.itemId === snapshot.itemId);
    if (itemIndex >= 0) {
      return {
        row: rows[itemIndex],
        kind: 'exact',
        desiredViewportOffset: snapshot.offsetFromViewportTop,
      };
    }

    if (snapshot.groupId) {
      const groupIndex = rows.findIndex(
        (row) => row.kind === 'group' && row.groupId === snapshot.groupId,
      );
      if (groupIndex >= 0) {
        return {
          row: rows[groupIndex],
          kind: 'group-fallback',
          desiredViewportOffset: 0,
        };
      }
    }
  } else if (snapshot.groupId) {
    const groupIndex = rows.findIndex(
      (row) => row.kind === 'group' && row.groupId === snapshot.groupId,
    );
    if (groupIndex >= 0) {
      return {
        row: rows[groupIndex],
        kind: 'group-fallback',
        desiredViewportOffset: 0,
      };
    }
  }

  const groups = rows.filter((row) => row.kind === 'group');
  if (groups.length === 0) return null;

  let nearest = groups[0];
  let nearestDistance = Math.abs((keyByRow.get(nearest) ?? 0) - snapshot.index);
  for (const group of groups.slice(1)) {
    const distance = Math.abs((keyByRow.get(group) ?? 0) - snapshot.index);
    if (distance < nearestDistance) {
      nearest = group;
      nearestDistance = distance;
    }
  }
  return {
    row: nearest,
    kind: 'group-fallback',
    desiredViewportOffset: 0,
  };
}

/**
 * 计算恢复后的目标 scrollTop。
 * anchorOffsetTop 为锚点元素相对滚动容器内容区顶部的距离（offsetTop）。
 * 结果夹紧到 [0, 最大可滚动距离]，避免极端偏移造成的回弹。
 */
export function computeRestoreScrollTop(
  anchorOffsetTop: number,
  desiredViewportOffset: number,
  maxScrollTop: number,
): number {
  const target = anchorOffsetTop - desiredViewportOffset;
  return Math.min(Math.max(target, 0), Math.max(maxScrollTop, 0));
}
