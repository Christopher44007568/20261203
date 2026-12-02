import type { Group, Project } from '../types';

export const GROUP_ROW_HEIGHT = 38;
export const ITEM_ROW_HEIGHT = 42;
/** Pixel cushion above/below the viewport for the virtual window. */
export const OVERSCAN_PX = 200;

export interface GroupRow {
  kind: 'group';
  key: string;
  groupId: string;
  label: string;
  color: string;
  count: number;
  collapsed: boolean;
  top: number;
  height: number;
}

export interface ItemRow {
  kind: 'item';
  key: string;
  id: string;
  project: Project;
  groupId: string;
  ordinal: number;
  top: number;
  height: number;
}

export type FlatRow = GroupRow | ItemRow;

export interface BuiltRows {
  rows: FlatRow[];
  /** Item ids in keyboard navigation / paint order. */
  itemIds: string[];
  /** offsets[i] is the top offset of rows[i]; offsets[n] is total height. */
  offsets: number[];
  totalHeight: number;
}

export interface BuildRowsOptions {
  groups: readonly Group[];
  /** Projects already filtered to one side (any order). */
  projects: readonly Project[];
  query: string;
  collapsed: ReadonlySet<string>;
}

function matchesQuery(project: Project, q: string, groupName: string): boolean {
  if (q === '') return true;
  if (groupName.toLowerCase().includes(q)) return true;
  return (
    project.name.toLowerCase().includes(q) ||
    project.code.toLowerCase().includes(q) ||
    project.id.toLowerCase().includes(q) ||
    project.owner.toLowerCase().includes(q) ||
    project.tags.some((tag) => tag.toLowerCase().includes(q))
  );
}

/**
 * Flattens grouped + searched data into a single ordered row list with fixed
 * heights and cumulative offsets. Collapsed groups render only their header;
 * while searching, groups are force-expanded so matches stay reachable.
 */
export function buildRows(options: BuildRowsOptions): BuiltRows {
  const { groups, projects, collapsed } = options;
  const q = options.query.trim().toLowerCase();
  const searching = q.length > 0;

  const byGroup = new Map<string, Project[]>();
  for (const project of projects) {
    const bucket = byGroup.get(project.groupId);
    if (bucket) bucket.push(project);
    else byGroup.set(project.groupId, [project]);
  }

  const sortedGroups = [...groups].sort((a, b) => a.order - b.order);
  const rows: FlatRow[] = [];
  const itemIds: string[] = [];
  let cursor = 0;

  for (const group of sortedGroups) {
    const groupProjects = byGroup.get(group.id) ?? [];
    const visible = groupProjects
      .filter((project) => matchesQuery(project, q, group.name))
      .sort((a, b) => a.code.localeCompare(b.code) || a.id.localeCompare(b.id));

    if (visible.length === 0) continue;

    const isCollapsed = !searching && collapsed.has(group.id);
    const groupRow: GroupRow = {
      kind: 'group',
      key: `group:${group.id}`,
      groupId: group.id,
      label: group.name,
      color: group.color,
      count: visible.length,
      collapsed: isCollapsed,
      top: cursor,
      height: GROUP_ROW_HEIGHT,
    };
    rows.push(groupRow);
    cursor += GROUP_ROW_HEIGHT;

    if (!isCollapsed) {
      for (let ordinal = 0; ordinal < visible.length; ordinal += 1) {
        const project = visible[ordinal];
        rows.push({
          kind: 'item',
          key: `item:${project.id}`,
          id: project.id,
          project,
          groupId: group.id,
          ordinal,
          top: cursor,
          height: ITEM_ROW_HEIGHT,
        });
        itemIds.push(project.id);
        cursor += ITEM_ROW_HEIGHT;
      }
    }
  }

  const offsets: number[] = new Array(rows.length + 1);
  offsets[0] = 0;
  for (let i = 0; i < rows.length; i += 1) offsets[i + 1] = offsets[i] + rows[i].height;

  return { rows, itemIds, offsets, totalHeight: cursor };
}

export interface ViewWindow {
  /** First row index to render (inclusive). */
  start: number;
  /** Last row index to render (exclusive). */
  end: number;
  /** Y offset of the first rendered row. */
  padTop: number;
}

/** Binary-search the virtual window for the current scroll position. */
export function computeWindow(
  offsets: readonly number[],
  scrollTop: number,
  viewportHeight: number,
  overscanPx: number = OVERSCAN_PX,
): ViewWindow {
  const rowCount = offsets.length - 1;
  if (rowCount <= 0) return { start: 0, end: 0, padTop: 0 };

  const topEdge = Math.max(0, scrollTop - overscanPx);
  const bottomEdge = scrollTop + viewportHeight + overscanPx;

  let start = 0;
  let lo = 0;
  let hi = rowCount;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (offsets[mid + 1] <= topEdge) lo = mid + 1;
    else hi = mid;
  }
  start = lo;

  let end = rowCount;
  lo = start;
  hi = rowCount;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (offsets[mid] < bottomEdge) lo = mid + 1;
    else hi = mid;
  }
  end = Math.min(rowCount, lo);

  return { start, end: Math.max(end, start + 1), padTop: offsets[start] ?? 0 };
}

/** Returns the scrollTop that makes rowIndex fully visible, clamped. */
export function scrollToRow(
  offsets: readonly number[],
  totalHeight: number,
  rowIndex: number,
  scrollTop: number,
  viewportHeight: number,
): number {
  const maxScroll = Math.max(0, totalHeight - viewportHeight);
  const index = Math.max(0, Math.min(rowIndex, offsets.length - 2));
  const rowTop = offsets[index] ?? 0;
  const rowBottom = offsets[index + 1] ?? rowTop;
  let next = scrollTop;
  if (rowTop < scrollTop) next = rowTop;
  else if (rowBottom > scrollTop + viewportHeight) next = rowBottom - viewportHeight;
  return Math.max(0, Math.min(maxScroll, next));
}

export function clampIndex(index: number, count: number): number {
  if (count <= 0) return -1;
  return Math.max(0, Math.min(count - 1, index));
}

/** Inclusive ordered id slice between two navigation positions. */
export function rangeIdsBetween(itemIds: readonly string[], anchorId: string, targetId: string): string[] {
  const a = itemIds.indexOf(anchorId);
  const b = itemIds.indexOf(targetId);
  if (a === -1 || b === -1) return targetId ? [targetId] : [];
  const [from, to] = a <= b ? [a, b] : [b, a];
  return itemIds.slice(from, to + 1);
}

export function findRowIndex(rows: readonly FlatRow[], key: string): number {
  return rows.findIndex((row) => row.key === key);
}
