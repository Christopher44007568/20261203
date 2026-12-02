import { KIND_LABEL } from './types';
import type {
  ArchiveDataset,
  ArchiveNode,
  FlatRow,
  FocusMigration,
  ViewModel,
} from './types';

export const ROW_HEIGHT = 38;
export const OVERSCAN = 8;
export const GRID_HEADER_HEIGHT = 45;
const EMPTY_SET: ReadonlySet<string> = new Set();

/** 把输入解析为小写关键字词条；空白分隔，多词条为 AND 关系 */
export function parseTerms(query: string): string[] {
  return query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter((term) => term.length > 0);
}

/** 节点是否命中全部词条（在预计算检索文本中做子串匹配） */
export function nodeMatchesSearch(
  searchText: string,
  terms: readonly string[],
): boolean {
  for (const term of terms) {
    if (!searchText.includes(term)) return false;
  }
  return true;
}

function makeRow(
  node: ArchiveNode,
  depth: number,
  index: number,
  parentId: string | null,
  expanded: boolean,
  selfMatch: boolean,
  pathTitles: string[],
  visibleChildCount: number,
): FlatRow {
  return {
    id: node.id,
    node,
    kind: node.kind,
    depth,
    index,
    parentId,
    hasChildren: visibleChildCount > 0,
    expanded,
    selfMatch,
    pathTitles,
  };
}

/** 非过滤态：按展开集合深度优先扁平化 */
export function flattenExpanded(
  roots: ArchiveNode[],
  expanded: ReadonlySet<string>,
): FlatRow[] {
  const rows: FlatRow[] = [];
  const walk = (
    nodes: ArchiveNode[],
    depth: number,
    parentPath: string[],
    parentId: string | null,
  ): void => {
    for (const node of nodes) {
      const pathTitles = [...parentPath, node.title];
      const children = node.children ?? [];
      const isExpanded = expanded.has(node.id) && children.length > 0;
      rows.push(
        makeRow(node, depth, rows.length, parentId, isExpanded, false, pathTitles, children.length),
      );
      if (isExpanded) walk(children, depth + 1, pathTitles, node.id);
    }
  };
  walk(roots, 0, [], null);
  return rows;
}

/**
 * 过滤态：命中节点 + 其全部祖先路径保留；
 * 保留的分支默认强制展开；filterCollapsed 中的分支允许用户手动折叠；
 * 未命中的后代不进入视图。
 */
export function buildFilteredView(
  dataset: ArchiveDataset,
  terms: readonly string[],
  filterCollapsed: ReadonlySet<string> = EMPTY_SET,
): ViewModel {
  const matchIds = new Set<string>();
  for (const record of dataset.index.values()) {
    if (nodeMatchesSearch(record.searchText, terms)) {
      matchIds.add(record.node.id);
    }
  }

  const keepIds = new Set<string>(matchIds);
  for (const matchId of matchIds) {
    let parentId = dataset.index.get(matchId)?.parentId ?? null;
    while (parentId) {
      keepIds.add(parentId);
      parentId = dataset.index.get(parentId)?.parentId ?? null;
    }
  }

  const rows: FlatRow[] = [];
  const walk = (
    nodes: ArchiveNode[],
    depth: number,
    parentPath: string[],
    parentId: string | null,
  ): void => {
    for (const node of nodes) {
      if (!keepIds.has(node.id)) continue;
      const keptChildren = (node.children ?? []).filter((child) => keepIds.has(child.id));
      const isOpen = keptChildren.length > 0 && !filterCollapsed.has(node.id);
      const pathTitles = [...parentPath, node.title];
      rows.push(
        makeRow(
          node,
          depth,
          rows.length,
          parentId,
          isOpen,
          matchIds.has(node.id),
          pathTitles,
          keptChildren.length,
        ),
      );
      if (isOpen) walk(keptChildren, depth + 1, pathTitles, node.id);
    }
  };
  walk(dataset.roots, 0, [], null);

  return {
    rows,
    visibleIds: new Set(rows.map((row) => row.id)),
    matchCount: matchIds.size,
    keptCount: keepIds.size,
    isFiltering: true,
    terms: [...terms],
  };
}

/** 根据关键字与展开状态计算当前视图 */
export function computeView(
  dataset: ArchiveDataset,
  query: string,
  expanded: ReadonlySet<string>,
  filterCollapsed: ReadonlySet<string> = EMPTY_SET,
): ViewModel {
  const terms = parseTerms(query);
  if (terms.length === 0) {
    const rows = flattenExpanded(dataset.roots, expanded);
    return {
      rows,
      visibleIds: new Set(rows.map((row) => row.id)),
      matchCount: 0,
      keptCount: rows.length,
      isFiltering: false,
      terms: [],
    };
  }
  return buildFilteredView(dataset, terms, filterCollapsed);
}

/** 默认展开：全部卷宗 + 第一个卷宗的第一个案卷，让三级结构首屏可见 */
export function getDefaultExpanded(dataset: ArchiveDataset): Set<string> {
  const expanded = new Set<string>();
  for (const volume of dataset.roots) {
    if ((volume.children?.length ?? 0) > 0) expanded.add(volume.id);
  }
  const firstCase = dataset.roots[0]?.children?.[0];
  if (firstCase) expanded.add(firstCase.id);
  return expanded;
}

/** 展开所有含子节点的分支（卷宗 + 案卷） */
export function getAllBranchIds(dataset: ArchiveDataset): Set<string> {
  const ids = new Set<string>();
  for (const record of dataset.index.values()) {
    if ((record.node.children?.length ?? 0) > 0) ids.add(record.node.id);
  }
  return ids;
}

/**
 * 焦点节点在新视图中消失时的迁移规则：
 * 1. 沿父链找最近的、仍在可见视图中的祖先；
 * 2. 若自身是被整体过滤的根节点（无可见祖先），回退到首个可见行；
 * 3. 视图为空时返回 none。
 */
export function resolveFocusMigration(
  focusedId: string | null,
  view: ViewModel,
  dataset: ArchiveDataset,
): FocusMigration | null {
  if (view.rows.length === 0) return { reason: 'none', index: -1, id: '' };
  if (focusedId && view.visibleIds.has(focusedId)) return null;

  if (focusedId) {
    let parentId = dataset.index.get(focusedId)?.parentId ?? null;
    while (parentId) {
      if (view.visibleIds.has(parentId)) {
        const index = view.rows.findIndex((row) => row.id === parentId);
        if (index >= 0) {
          return { reason: 'ancestor', index, id: parentId, hiddenFocusId: focusedId };
        }
      }
      parentId = dataset.index.get(parentId)?.parentId ?? null;
    }
  }

  return { reason: 'first', index: 0, id: view.rows[0].id, hiddenFocusId: focusedId ?? undefined };
}

export function clampIndex(index: number, length: number): number {
  if (length <= 0) return 0;
  return Math.max(0, Math.min(length - 1, index));
}

/** 键盘上下移动的目标行下标 */
export function moveCursor(rows: FlatRow[], focusedId: string | null, delta: number): number {
  const current = rows.findIndex((row) => row.id === focusedId);
  const base = current < 0 ? (delta > 0 ? -1 : rows.length) : current;
  return clampIndex(base + delta, rows.length);
}

/** PageUp / PageDown：按可视行数翻页并移动光标 */
export function pageCursor(
  rows: FlatRow[],
  focusedId: string | null,
  direction: 1 | -1,
  pageSize: number,
): number {
  const current = rows.findIndex((row) => row.id === focusedId);
  const base = current < 0 ? (direction === 1 ? -1 : rows.length) : current;
  return clampIndex(base + direction * Math.max(1, pageSize), rows.length);
}

export interface ArrowRightResult {
  focusId?: string;
  expandId?: string;
}

/**
 * ArrowRight：折叠的分支先展开；已展开则进入第一个子行；叶子无动作。
 * 过滤态下分支始终展开，因此直接进入首个保留子行。
 */
export function resolveArrowRight(row: FlatRow, rows: FlatRow[]): ArrowRightResult {
  if (!row.hasChildren) return {};
  if (!row.expanded) return { expandId: row.id };
  const next = rows[row.index + 1];
  if (next && next.depth > row.depth) return { focusId: next.id };
  return {};
}

export interface ArrowLeftResult {
  focusId?: string;
  collapseId?: string;
}

/**
 * ArrowLeft：非过滤态下已展开分支先折叠；否则移动到父行。
 * 过滤态下同样支持手动折叠（由 filterCollapsed 承载）；
 * 分支已折叠或为叶子时，移动到最近的可见父行。
 */
export function resolveArrowLeft(
  row: FlatRow,
  rows: FlatRow[],
): ArrowLeftResult {
  if (row.hasChildren && row.expanded) {
    return { collapseId: row.id };
  }
  if (row.parentId) {
    const parent = rows.find((candidate) => candidate.id === row.parentId);
    if (parent) return { focusId: parent.id };
  }
  return {};
}

/** 生成关键字高亮分段（转义正则特殊字符，按词条切分） */
export interface HighlightSegment {
  text: string;
  hit: boolean;
}

export function highlightSegments(text: string, terms: readonly string[]): HighlightSegment[] {
  const active = terms.filter((term) => term.length > 0);
  if (active.length === 0) return [{ text, hit: false }];
  const escaped = active
    .map((term) => term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .sort((a, b) => b.length - a.length);
  const pattern = new RegExp(`(${escaped.join('|')})`, 'gi');
  const segments: HighlightSegment[] = [];
  let last = 0;
  for (const match of text.matchAll(pattern)) {
    const start = match.index ?? 0;
    if (start > last) segments.push({ text: text.slice(last, start), hit: false });
    segments.push({ text: match[0], hit: true });
    last = start + match[0].length;
  }
  if (last < text.length) segments.push({ text: text.slice(last), hit: false });
  return segments.length > 0 ? segments : [{ text, hit: false }];
}

/** 构造焦点迁移的播报文案 */
export function buildMigrationAnnouncement(
  migration: FocusMigration,
  rows: FlatRow[],
  query: string,
  matchCount: number,
  keptCount: number,
): string {
  const target = rows[migration.index];
  const targetLabel = target ? KIND_LABEL[target.kind] : '';
  const targetTitle = target ? target.node.title : '';
  const queryPart = query.trim() ? `关键字“${query.trim()}”筛选后，` : '视图变化后，';
  const countPart = query.trim()
    ? `命中 ${matchCount} 个节点，保留祖先路径共 ${keptCount} 个节点。`
    : '';
  if (migration.reason === 'ancestor' && target) {
    return `${queryPart}原焦点节点已隐藏，焦点已移动到最近的可见${targetLabel}祖先：${targetTitle}。${countPart}`;
  }
  if (migration.reason === 'first' && target) {
    const hiddenPart = migration.hiddenFocusId
      ? '原焦点的祖先路径均未保留，'
      : '当前没有已聚焦的节点，';
    return `${queryPart}${hiddenPart}焦点已移动到首个可见结果（${targetLabel}）：${targetTitle}。${countPart}`;
  }
  return `${queryPart}当前没有可见的档案节点。${countPart}`;
}

/** 普通筛选结果播报文案 */
export function buildFilterSummaryAnnouncement(
  query: string,
  view: ViewModel,
): string {
  const keyword = query.trim();
  if (!keyword) return '已清除关键字筛选，显示完整层级视图。';
  if (view.rows.length === 0) {
    return `关键字“${keyword}”没有匹配的档案节点，列表为空。`;
  }
  return `关键字“${keyword}”筛选完成：自身命中 ${view.matchCount} 个节点，保留祖先路径后共 ${view.keptCount} 个可见节点，焦点位于当前节点。`;
}
