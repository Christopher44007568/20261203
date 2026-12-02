import type { CellCoord, Rect, SelectionState } from "./types.js";

export function sameCoord(a: CellCoord | null, b: CellCoord | null): boolean {
  if (a === null || b === null) return a === b;
  return a.r === b.r && a.c === b.c;
}

/** 把锚点与焦点归一化为闭区间矩形（拖拽方向任意）。 */
export function normalizeSelection(anchor: CellCoord, focus: CellCoord): Rect {
  return {
    r0: Math.min(anchor.r, focus.r),
    c0: Math.min(anchor.c, focus.c),
    r1: Math.max(anchor.r, focus.r),
    c1: Math.max(anchor.c, focus.c),
  };
}

export function createSelection(anchor: CellCoord, focus: CellCoord): SelectionState {
  return { anchor: { ...anchor }, focus: { ...focus }, rect: normalizeSelection(anchor, focus) };
}

export function clampCoord(coord: CellCoord, rows: number, cols: number): CellCoord {
  return {
    r: Math.min(rows - 1, Math.max(0, coord.r)),
    c: Math.min(cols - 1, Math.max(0, coord.c)),
  };
}

export function rectContains(rect: Rect, r: number, c: number): boolean {
  return r >= rect.r0 && r <= rect.r1 && c >= rect.c0 && c <= rect.c1;
}

export function rectRowCount(rect: Rect): number {
  return rect.r1 - rect.r0 + 1;
}

export function rectColCount(rect: Rect): number {
  return rect.c1 - rect.c0 + 1;
}

export function rectCellCount(rect: Rect): number {
  return rectRowCount(rect) * rectColCount(rect);
}

/** 生成矩形内按行优先的坐标序列（自检 / 测试用）。 */
export function enumerateRect(rect: Rect): CellCoord[] {
  const out: CellCoord[] = [];
  for (let r = rect.r0; r <= rect.r1; r += 1) {
    for (let c = rect.c0; c <= rect.c1; c += 1) {
      out.push({ r, c });
    }
  }
  return out;
}
