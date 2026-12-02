import type { ScrollAlign } from "./types.js";

export interface WindowRange {
  /** 首个需要渲染的索引（含 overscan） */
  start: number;
  /** 最后一个需要渲染的索引（含 overscan 与闭区间） */
  end: number;
}

export function clamp(value: number, min: number, max: number): number {
  if (Number.isNaN(value)) return min;
  return Math.min(max, Math.max(min, value));
}

/**
 * 根据滚动偏移计算可见 + 预渲染窗口。
 * 所有定位都基于 itemSize 的整数倍，滚动到任意位置时窗口必覆盖真实可见索引。
 */
export function computeWindow(
  scroll: number,
  viewportSize: number,
  itemSize: number,
  total: number,
  overscan: number,
): WindowRange {
  if (total <= 0 || viewportSize <= 0) return { start: 0, end: -1 };
  const safeScroll = Math.max(0, scroll);
  const firstVisible = clamp(Math.floor(safeScroll / itemSize), 0, total - 1);
  const visibleCount = Math.max(1, Math.ceil(viewportSize / itemSize));
  const lastVisible = clamp(firstVisible + visibleCount - 1, 0, total - 1);
  return {
    start: clamp(firstVisible - overscan, 0, total - 1),
    end: clamp(lastVisible + overscan, 0, total - 1),
  };
}

/** 由内容偏移反查条目索引（命中测试用）。 */
export function indexFromOffset(offset: number, itemSize: number, total: number): number {
  if (total <= 0) return -1;
  return clamp(Math.floor(Math.max(0, offset) / itemSize), 0, total - 1);
}

export function clampScroll(scroll: number, contentSize: number, viewportSize: number): number {
  return clamp(scroll, 0, Math.max(0, contentSize - viewportSize));
}

/**
 * 让第 index 条按指定对齐方式进入视口时应设置的滚动偏移。
 * 结果已夹取到合法滚动范围，保证末尾行列也能正确定位。
 */
export function alignmentScroll(
  index: number,
  itemSize: number,
  viewportSize: number,
  total: number,
  align: ScrollAlign,
): number {
  const itemStart = index * itemSize;
  let target: number;
  if (align === "start") target = itemStart;
  else if (align === "center") target = itemStart - (viewportSize - itemSize) / 2;
  else target = itemStart - (viewportSize - itemSize);
  return clampScroll(target, total * itemSize, viewportSize);
}

export function windowsEqual(a: WindowRange, b: WindowRange): boolean {
  return a.start === b.start && a.end === b.end;
}
