import type {
  CellValue,
  DiffFilter,
  DiffModel,
  DiffNavItem,
  DiffDataset,
  RowData,
  RowDiff,
  RowDiffKind,
  StatusFilter,
} from './types';

/** 把单元格值归一化为可比较/可搜索的字符串。 */
export function normalizeCell(value: CellValue | undefined): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  return String(value).trim();
}

/**
 * 比较两个单元格是否相等。
 * 数字与数字字符串按数值比较（金额/数量可能来自不同序列化形式），
 * 其余按归一化文本比较。
 */
export function valuesEqual(a: CellValue | undefined, b: CellValue | undefined): boolean {
  if (a === b) return true;
  if (a === null || a === undefined || b === null || b === undefined) return false;
  const textA = normalizeCell(a);
  const textB = normalizeCell(b);
  if (textA === textB) return true;
  const numA = Number(textA.replace(/[,，¥\s]/g, ''));
  const numB = Number(textB.replace(/[,，¥\s]/g, ''));
  if (textA !== '' && textB !== '' && Number.isFinite(numA) && Number.isFinite(numB)) {
    return Math.abs(numA - numB) < 1e-9;
  }
  return false;
}

/** 稳定差异身份：行级差异的全局唯一 ID。 */
export function diffIdForRow(rowId: string): string {
  return `row:${rowId}`;
}

function rowIdOf(row: RowData, idColumn: string): string {
  const raw = row[idColumn];
  return normalizeCell(raw);
}

/**
 * 计算两个版本的完整差异模型。
 *
 * 行匹配以标识列的值为稳定键；行顺序为「A 版本顺序 + B 独有行追加」，
 * 与列的展示顺序完全无关。
 */
export function computeDiff(dataset: DiffDataset): DiffModel {
  const { idColumn, columns, versionA, versionB } = dataset;

  const mapA = new Map<string, RowData>();
  for (const row of versionA.rows) {
    mapA.set(rowIdOf(row, idColumn), row);
  }
  const mapB = new Map<string, RowData>();
  for (const row of versionB.rows) {
    mapB.set(rowIdOf(row, idColumn), row);
  }

  const orderedIds: string[] = [];
  const seen = new Set<string>();
  for (const row of versionA.rows) {
    const id = rowIdOf(row, idColumn);
    if (!seen.has(id)) {
      seen.add(id);
      orderedIds.push(id);
    }
  }
  for (const row of versionB.rows) {
    const id = rowIdOf(row, idColumn);
    if (!seen.has(id)) {
      seen.add(id);
      orderedIds.push(id);
    }
  }

  const rowDiffs: RowDiff[] = orderedIds.map((rowId) => {
    const rowA = mapA.get(rowId) ?? null;
    const rowB = mapB.get(rowId) ?? null;

    const cells = columns.map((column) => {
      const key = column.key;
      const oldValue = rowA ? (rowA[key] ?? null) : null;
      const newValue = rowB ? (rowB[key] ?? null) : null;
      let state: RowDiff['cells'][number]['state'];
      if (rowB && !rowA) state = 'added';
      else if (rowA && !rowB) state = 'removed';
      else state = valuesEqual(oldValue, newValue) ? 'same' : 'changed';
      return { columnKey: key, state, oldValue, newValue };
    });

    const changedCellColumns = cells
      .filter((cell) => cell.state === 'changed')
      .map((cell) => cell.columnKey);

    let kind: RowDiffKind;
    if (rowB && !rowA) kind = 'added';
    else if (rowA && !rowB) kind = 'removed';
    else kind = changedCellColumns.length > 0 ? 'modified' : 'same';

    const changedColumns = kind === 'modified' ? changedCellColumns : [];

    return { rowId, kind, rowA, rowB, cells, changedColumns };
  });

  const byId = new Map(rowDiffs.map((diff) => [diff.rowId, diff]));

  const columnDiffCounts: Record<string, number> = {};
  for (const column of columns) columnDiffCounts[column.key] = 0;

  const stats: DiffModel['stats'] = {
    added: 0,
    removed: 0,
    modified: 0,
    same: 0,
    cellChanges: 0,
    columnDiffCounts,
  };

  for (const diff of rowDiffs) {
    stats[diff.kind] += 1;
    for (const cell of diff.cells) {
      if (cell.state !== 'same') stats.columnDiffCounts[cell.columnKey] += 1;
      if (cell.state === 'changed') stats.cellChanges += 1;
    }
  }

  return { idColumn, columns, rowDiffs, byId, stats };
}

/** 状态过滤谓词：conflict 对应「双方共有但内容不一致」的 modified 行。 */
export function matchesStatus(kind: RowDiffKind, status: StatusFilter): boolean {
  switch (status) {
    case 'all':
      return kind === 'added' || kind === 'removed' || kind === 'modified';
    case 'added':
      return kind === 'added';
    case 'removed':
      return kind === 'removed';
    case 'conflict':
      return kind === 'modified';
  }
}

/** 关键字匹配：行标识 + 所有单元格的展示文本。 */
export function rowMatchesQuery(diff: RowDiff, query: string): boolean {
  const keyword = normalizeCell(query).toLowerCase();
  if (keyword === '') return true;
  if (diff.rowId.toLowerCase().includes(keyword)) return true;
  return diff.cells.some(
    (cell) =>
      normalizeCell(cell.oldValue).toLowerCase().includes(keyword) ||
      normalizeCell(cell.newValue).toLowerCase().includes(keyword),
  );
}

/**
 * 依据当前过滤条件构造导航列表。
 * 这是跳转索引的唯一真相来源：计数器与高亮都从该列表派生，
 * 因此切换过滤后「索引 ↔ 位置」必然匹配。
 */
export function selectNavItems(model: DiffModel, filter: DiffFilter): DiffNavItem[] {
  const items: DiffNavItem[] = [];
  for (const diff of model.rowDiffs) {
    if (!matchesStatus(diff.kind, filter.status)) continue;
    if (!rowMatchesQuery(diff, filter.query)) continue;
    items.push({
      diffId: diffIdForRow(diff.rowId),
      rowId: diff.rowId,
      kind: diff.kind as DiffNavItem['kind'],
      changedColumns: [...diff.changedColumns],
      changeCount: diff.cells.filter((cell) => cell.state !== 'same').length,
    });
  }
  return items;
}

/** 按稳定 diffId 查找其在当前导航列表中的下标（找不到返回 -1）。 */
export function indexOfDiff(items: readonly DiffNavItem[], diffId: string | null): number {
  if (!diffId) return -1;
  return items.findIndex((item) => item.diffId === diffId);
}

/**
 * 过滤条件变化后协调当前选中项：
 * - 原差异仍在新列表中 -> 保留同一身份（索引由调用方按身份重算）；
 * - 否则 -> 落到新列表第一项；
 * - 列表为空 -> null。
 */
export function reconcileCurrent(
  items: readonly DiffNavItem[],
  currentDiffId: string | null,
): string | null {
  if (currentDiffId && indexOfDiff(items, currentDiffId) >= 0) return currentDiffId;
  return items.length > 0 ? items[0].diffId : null;
}

/**
 * 计算上一处/下一处的稳定目标。线性循环（首尾相接），
 * 方向 +1 为下一处、-1 为上一处；空列表返回 null。
 */
export function stepDiff(
  items: readonly DiffNavItem[],
  currentDiffId: string | null,
  direction: 1 | -1,
): string | null {
  if (items.length === 0) return null;
  const index = indexOfDiff(items, currentDiffId);
  if (index < 0) return items[0].diffId;
  const next = (index + direction + items.length) % items.length;
  return items[next].diffId;
}
