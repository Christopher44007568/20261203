/**
 * 矩阵网格的共享类型与几何常量。
 * 所有坐标均为 0-based 矩阵坐标：
 *   r = 数据行索引（0 .. rows-1）
 *   c = 列索引（0 .. cols-1），其中 c=0 为冻结首列（实体编号）
 * 几何尺寸全部使用固定像素，保证「坐标 -> 像素位置」是精确整数映射，
 * 虚拟化窗口与真实滚动位置可被逐格校验。
 */

export const ROW_HEIGHT = 34;
export const HEADER_HEIGHT = 46;
export const FROZEN_COL_WIDTH = 184;
export const DATA_COL_WIDTH = 128;
export const OVERSCAN_ROWS = 8;
export const OVERSCAN_COLS = 4;

export const DEFAULT_ROWS = 100_000;
/** 固定前导列：c0 冻结首列 + c1..c5 五个维度列 */
export const FIXED_COLUMN_COUNT = 6;
export const DEFAULT_TOTAL_COLS = 40;

export type ColumnKind = "id" | "dimension" | "metric";
export type CellAlign = "left" | "right" | "center";

export interface ColumnMeta {
  /** 矩阵列索引（与 CellCoord.c 一致） */
  c: number;
  key: string;
  title: string;
  kind: ColumnKind;
  width: number;
  align: CellAlign;
  unit?: string;
  decimals?: number;
}

export interface CellCoord {
  r: number;
  c: number;
}

/** 归一化后的闭区间矩形（坐标顺序无关，r0<=r1, c0<=c1） */
export interface Rect {
  r0: number;
  c0: number;
  r1: number;
  c1: number;
}

export interface SelectionState {
  anchor: CellCoord;
  focus: CellCoord;
  rect: Rect;
}

export interface RowContext {
  r: number;
  entityId: string;
  date: string;
  region: string;
  product: string;
  channel: string;
  owner: string;
}

export interface MatrixModel {
  rows: number;
  cols: number;
  columns: ColumnMeta[];
  /** 渲染与 TSV 共用的唯一文本来源，保证所见即所复制 */
  getText: (r: number, c: number) => string;
  /** 详情面板使用的原始值（数字或字符串） */
  getRaw: (r: number, c: number) => string | number;
  getRowContext: (r: number) => RowContext;
}

export type ScrollAlign = "start" | "center" | "end";

export interface MappingCheckCell {
  r: number;
  c: number;
  expected: string;
  actual: string;
  ok: boolean;
}

export interface MappingCheckReport {
  total: number;
  passed: number;
  results: MappingCheckCell[];
}
