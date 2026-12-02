import { describe, expect, it } from 'vitest';
import { unionDuration } from './clock';

describe('unionDuration', () => {
  it('空数组返回 0', () => {
    expect(unionDuration([])).toBe(0);
  });

  it('重叠区间只计算一次覆盖时长', () => {
    const intervals: Array<[number, number]> = [
      [0, 10],
      [5, 20],
      [15, 25],
    ];
    expect(unionDuration(intervals)).toBe(25);
  });

  it('相邻与乱序区间正确合并', () => {
    const intervals: Array<[number, number]> = [
      [30, 40],
      [0, 10],
      [10, 20],
    ];
    expect(unionDuration(intervals)).toBe(30);
  });

  it('颠倒端点被归一化为零长度区间，不产生负值', () => {
    expect(unionDuration([[10, 4]])).toBe(0);
  });
});
