import { describe, expect, it } from 'vitest';
import { HybridLogicalClock, compareStamp } from './hlc';

describe('HybridLogicalClock', () => {
  it('同一毫秒内的多次 tick 通过 count 单调递增', () => {
    let physical = 1000;
    const clock = new HybridLogicalClock('node-a', () => physical);

    const first = clock.tick();
    const second = clock.tick();
    const third = clock.tick();

    expect(first).toEqual({ ts: 1000, count: 0, node: 'node-a' });
    expect(second.count).toBe(1);
    expect(third.count).toBe(2);

    physical = 2000;
    const later = clock.tick();
    expect(later).toEqual({ ts: 2000, count: 0, node: 'node-a' });
  });

  it('observe 远端时间戳后时钟不会回退', () => {
    let physical = 1000;
    const clock = new HybridLogicalClock('node-b', () => physical);

    clock.observe({ ts: 5000, count: 3, node: 'node-a' });
    const stamp = clock.tick();
    expect(stamp.ts).toBe(5000);
    expect(stamp.count).toBe(4);

    physical = 4000;
    const next = clock.tick();
    expect(next.ts).toBe(5000);
    expect(next.count).toBe(5);
  });

  it('compareStamp 提供全序，节点 id 仅裁决平局', () => {
    const base = { ts: 100, count: 0, node: 'a' };
    expect(compareStamp({ ...base, ts: 101 }, base)).toBeGreaterThan(0);
    expect(compareStamp({ ...base, count: 1 }, base)).toBeGreaterThan(0);
    expect(compareStamp({ ...base, node: 'b' }, base)).toBeGreaterThan(0);
    expect(compareStamp(base, base)).toBe(0);
  });
});
