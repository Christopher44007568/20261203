/**
 * 数据差异网格的核心类型。
 *
 * 设计原则：所有差异定位都使用稳定标识（行主键 `rowId` + 列键 `columnKey`），
 * 绝不使用 DOM 下标或数组位置，因此过滤、列重排都不会改变差异身份。
 */

export type CellValue = string | number | boolean | null;

/** 一行记录：列键 -> 单元格值 */
export type RowData = Record<string, CellValue>;

export type ColumnType = 'text' | 'number' | 'date' | 'boolean' | 'select';

export interface ColumnDef {
  /** 稳定列键，列重排只改变展示顺序，不改变该键 */
  key: string;
  /** 表头展示名 */
  label: string;
  type?: ColumnType;
  /** 是否为标识列（主键），默认第一列 */
  id?: boolean;
  /** 建议列宽（px） */
  width?: number;
  /** 表头提示 */
  hint?: string;
}

export interface DatasetVersion {
  /** 版本代号，如 'A' / 'B' */
  id: string;
  /** 版本展示名 */
  label: string;
  /** 快照时间 */
  snapshotAt: string;
  /** 该版本的全部行（顺序即源数据顺序） */
  rows: RowData[];
}

export interface DiffDataset {
  /** 标识列键，行匹配以此列为唯一键 */
  idColumn: string;
  /** 列定义（规范顺序；展示顺序可由 columnOrder 调整） */
  columns: ColumnDef[];
  versionA: DatasetVersion;
  versionB: DatasetVersion;
}

/**
 * 行级差异类型：
 * - added：仅新版本 B 存在（新增）
 * - removed：仅旧版本 A 存在（删除）
 * - modified：两个版本都存在但字段不一致（即“冲突”）
 * - same：两个版本完全一致
 */
export type RowDiffKind = 'added' | 'removed' | 'modified' | 'same';

/** 单元格状态（列级差异） */
export type CellState = 'same' | 'changed' | 'added' | 'removed';

export interface CellDiff {
  columnKey: string;
  state: CellState;
  /** 旧版本 A 的值；单侧存在时为 null */
  oldValue: CellValue;
  /** 新版本 B 的值；单侧存在时为 null */
  newValue: CellValue;
}

export interface RowDiff {
  /** 稳定行标识（标识列的值） */
  rowId: string;
  kind: RowDiffKind;
  rowA: RowData | null;
  rowB: RowData | null;
  /** 与 columns 等长、按规范列顺序排列的列级差异 */
  cells: CellDiff[];
  /** 发生变化的列键（modified 行中值不一致的列） */
  changedColumns: string[];
}

/** 过滤条件：全部差异 / 新增 / 删除 / 冲突（双方共有但内容不一致） */
export type StatusFilter = 'all' | 'added' | 'removed' | 'conflict';

export interface DiffFilter {
  status: StatusFilter;
  /** 关键字，匹配行标识与任意单元格文本 */
  query: string;
}

/**
 * 导航项：一处可跳转的差异（一条有差异的记录）。
 * diffId 是全局稳定身份 `row:${rowId}`，与过滤/列顺序无关。
 */
export interface DiffNavItem {
  diffId: string;
  rowId: string;
  kind: Exclude<RowDiffKind, 'same'>;
  changedColumns: string[];
  /** 该行涉及的列级差异单元格数量（含单侧新增/删除） */
  changeCount: number;
}

export interface DiffStats {
  added: number;
  removed: number;
  modified: number;
  same: number;
  /** 列级变化单元格总数（modified 行的 changed 单元格） */
  cellChanges: number;
  /** 每个列键涉及的差异单元格数（含新增/删除行中的单侧单元格） */
  columnDiffCounts: Record<string, number>;
}

export interface DiffModel {
  idColumn: string;
  columns: ColumnDef[];
  /** 按确定顺序排列的全部行差异 */
  rowDiffs: RowDiff[];
  /** rowId -> RowDiff，O(1) 稳定定位 */
  byId: Map<string, RowDiff>;
  stats: DiffStats;
}
