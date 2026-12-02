/** 可注入的时钟抽象，便于测试中替换单调时钟与定时器。 */
export interface ClockLike {
  /** 单调时钟，单位毫秒（浏览器中为 performance.now） */
  mono: () => number;
  /** 墙上时钟，单位毫秒（浏览器中为 Date.now），仅用于展示与休眠检测 */
  wall: () => number;
}

export const defaultClock: ClockLike = {
  mono: () =>
    typeof performance !== 'undefined' && typeof performance.now === 'function'
      ? performance.now()
      : Date.now(),
  wall: () => Date.now(),
};

/** 合并一组可能重叠的区间，返回总覆盖时长。 */
export function unionDuration(
  intervals: ReadonlyArray<readonly [number, number]>,
): number {
  if (intervals.length === 0) return 0;
  const sorted = intervals
    .map(([start, end]) => [start, Math.max(start, end)] as const)
    .sort((a, b) => a[0] - b[0]);
  let total = 0;
  let [curStart, curEnd] = sorted[0];
  for (let index = 1; index < sorted.length; index += 1) {
    const [start, end] = sorted[index];
    if (start <= curEnd) {
      curEnd = Math.max(curEnd, end);
    } else {
      total += curEnd - curStart;
      curStart = start;
      curEnd = end;
    }
  }
  total += curEnd - curStart;
  return total;
}
