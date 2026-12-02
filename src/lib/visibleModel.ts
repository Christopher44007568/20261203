import {
  GROUP_ROW_HEIGHT,
  ITEM_ROW_HEIGHT,
  type CheckGroup,
  type CheckItem,
  type FlatRow,
  type GroupRow,
  type ItemRow,
  type StatusFilter,
} from '../types';

export interface BuildModelOptions {
  items: readonly CheckItem[];
  groups: readonly CheckGroup[];
  statusFilter: StatusFilter;
  collapsedGroupIds: ReadonlySet<string>;
}

export interface VisibleModel {
  rows: FlatRow[];
  /** 模型中的全部检查项行（筛选命中且分组展开），顺序即键盘导航顺序。 */
  itemRows: ItemRow[];
  groupRows: GroupRow[];
  /** 可被批量勾选的目标 id：当前列表中真实存在的检查项行。 */
  visibleItemIds: string[];
  /** item id -> ItemRow，供键盘移动与滚动定位 O(1) 查找。 */
  itemRowById: Map<string, ItemRow>;
  /** item id -> 在 itemRows 中的下标，供键盘逐项移动。 */
  itemIndexById: Map<string, number>;
  /** 每个分组在当前模型中的检查项行 id（分组复选框三态用）。 */
  groupItemIds: Map<string, string[]>;
  /** 状态筛选命中的检查项总数（不受折叠影响）。 */
  filteredItemCount: number;
  /** 当前模型中的检查项行数（筛选 + 展开）。 */
  visibleItemCount: number;
  totalHeight: number;
}

export function buildVisibleModel(options: BuildModelOptions): VisibleModel {
  const { items, groups, statusFilter, collapsedGroupIds } = options;

  const itemsByGroup = new Map<string, CheckItem[]>();
  for (const item of items) {
    let bucket = itemsByGroup.get(item.groupId);
    if (!bucket) {
      bucket = [];
      itemsByGroup.set(item.groupId, bucket);
    }
    bucket.push(item);
  }

  const rows: FlatRow[] = [];
  const itemRows: ItemRow[] = [];
  const groupRows: GroupRow[] = [];
  const visibleItemIds: string[] = [];
  const itemRowById = new Map<string, ItemRow>();
  const itemIndexById = new Map<string, number>();
  const groupItemIds = new Map<string, string[]>();

  let cursorTop = 0;
  let filteredItemCount = 0;

  for (const group of groups) {
    const groupItems = itemsByGroup.get(group.id) ?? [];
    const matched =
      statusFilter === 'all'
        ? groupItems
        : groupItems.filter((item) => item.status === statusFilter);
    filteredItemCount += matched.length;
    if (matched.length === 0) continue;

    const groupRow: GroupRow = {
      kind: 'group',
      key: `group-${group.id}`,
      group,
      matchCount: matched.length,
      top: cursorTop,
      height: GROUP_ROW_HEIGHT,
    };
    rows.push(groupRow);
    groupRows.push(groupRow);
    cursorTop += GROUP_ROW_HEIGHT;

    const modelIds: string[] = [];
    const collapsed = collapsedGroupIds.has(group.id);
    if (!collapsed) {
      const groupCode = group.code;
      for (const item of matched) {
        const itemRow: ItemRow = {
          kind: 'item',
          key: item.id,
          item,
          groupCode,
          top: cursorTop,
          height: ITEM_ROW_HEIGHT,
        };
        rows.push(itemRow);
        itemRows.push(itemRow);
        itemRowById.set(item.id, itemRow);
        itemIndexById.set(item.id, itemRows.length - 1);
        visibleItemIds.push(item.id);
        modelIds.push(item.id);
        cursorTop += ITEM_ROW_HEIGHT;
      }
    }
    groupItemIds.set(group.id, modelIds);
  }

  return {
    rows,
    itemRows,
    groupRows,
    visibleItemIds,
    itemRowById,
    itemIndexById,
    groupItemIds,
    filteredItemCount,
    visibleItemCount: itemRows.length,
    totalHeight: cursorTop,
  };
}

export interface VirtualRange {
  start: number;
  end: number;
}

/**
 * 依据滚动位置与视口高度计算需要挂载的行区间（含上下 overscan）。
 * 行高固定且 top 严格递增，使用二分查找避免十万行线性扫描。
 */
export function getVirtualRange(
  rows: readonly FlatRow[],
  scrollTop: number,
  viewportHeight: number,
  overscan: number,
): VirtualRange {
  const count = rows.length;
  if (count === 0) return { start: 0, end: 0 };

  const viewTop = Math.max(0, scrollTop - overscan * ITEM_ROW_HEIGHT);
  const viewBottom = scrollTop + viewportHeight + overscan * ITEM_ROW_HEIGHT;

  // 第一个底边超过 viewTop 的行。
  let low = 0;
  let high = count;
  while (low < high) {
    const mid = (low + high) >> 1;
    if (rows[mid].top + rows[mid].height > viewTop) high = mid;
    else low = mid + 1;
  }
  const start = low;

  // 第一个 top 达到/超过 viewBottom 的行（即结束下标，不含）。
  low = 0;
  high = count;
  while (low < high) {
    const mid = (low + high) >> 1;
    if (rows[mid].top < viewBottom) low = mid + 1;
    else high = mid;
  }
  const end = Math.max(start, low);

  return { start, end: Math.min(count, end) };
}

/** 计算把指定行滚动进视口所需的 scrollTop（已夹取到合法范围）。 */
export function clampScrollTopForRow(
  rowTop: number,
  rowHeight: number,
  currentScrollTop: number,
  viewportHeight: number,
  totalHeight: number,
): number {
  let next = currentScrollTop;
  if (rowTop < next) {
    next = rowTop;
  } else if (rowTop + rowHeight > next + viewportHeight) {
    next = rowTop + rowHeight - viewportHeight;
  }
  const maxScroll = Math.max(0, totalHeight - viewportHeight);
  return Math.min(Math.max(0, next), maxScroll);
}
