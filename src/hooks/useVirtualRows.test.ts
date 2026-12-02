import { describe, expect, it } from "vitest";
import { layoutItems, virtualize } from "./useVirtualRows";

const items = Array.from({ length: 100 }, (_, index) => ({
  data: index,
  size: index % 3 === 0 ? 60 : 80,
}));

describe("virtual row window", () => {
  it("positions variable-height rows cumulatively", () => {
    const rows = layoutItems(items.slice(0, 3));

    expect(rows.map((row) => row.start)).toEqual([0, 60, 140]);
    expect(rows.at(-1)?.end).toBe(220);
  });

  it("only returns visible rows plus overscan", () => {
    const rows = layoutItems(items);
    const window = virtualize(rows, 1200, 320, 2);

    expect(window.totalSize).toBe(rows.at(-1)?.end);
    expect(window.startIndex).toBeGreaterThan(5);
    expect(window.endIndex).toBeLessThan(items.length);
    expect(window.items.length).toBeLessThan(16);
    expect(window.items[0].start).toBeLessThan(1200);
    expect(window.items.at(-1)?.end).toBeGreaterThan(1520);
  });

  it("handles an empty timeline", () => {
    expect(virtualize([], 0, 500)).toEqual({
      items: [],
      totalSize: 0,
      startIndex: 0,
      endIndex: 0,
    });
  });
});
