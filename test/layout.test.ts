import { describe, expect, it } from 'vitest';
import {
  captureViewportAnchor,
  computeMasonryLayout,
  getVirtualEntries,
  resolveAnchoredScroll,
  type LayoutInputItem,
  type MasonryOptions,
} from '../src/layout';

const options: MasonryOptions = {
  columns: 3,
  width: 1010,
  gap: 16,
  padding: 16,
};

function items(count: number, height = 100): LayoutInputItem[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `note-${index + 1}`,
    estimateHeight: height,
  }));
}

describe('computeMasonryLayout', () => {
  it('fills the shortest column and exposes verifiable column bottoms', () => {
    const layout = computeMasonryLayout(items(7, 100), options);

    expect(layout.entries.map((entry) => entry.column)).toEqual([
      0, 1, 2, 0, 1, 2, 0,
    ]);
    expect(layout.columnHeights).toEqual([348, 232, 232]);
    expect(layout.columnItemCounts).toEqual([3, 2, 2]);
    expect(layout.contentHeight).toBe(348);
    expect(layout.checksum).toBe('348:232:232');

    for (let column = 0; column < layout.columns; column += 1) {
      const columnEntries = layout.entries.filter(
        (entry) => entry.column === column,
      );
      const last = columnEntries.at(-1);
      expect(layout.columnHeights[column]).toBe(
        last ? last.top + last.height : 0,
      );
    }
  });

  it('reflows later entries when one measured height changes', () => {
    const input = items(6, 120);
    input[0].measuredHeight = 260;
    const layout = computeMasonryLayout(input, options);

    expect(layout.entries[0].column).toBe(0);
    expect(layout.entries[1].column).toBe(1);
    expect(layout.entries[2].column).toBe(2);
    expect(layout.entries[3].column).toBe(1);
    expect(layout.entries[3].top).toBe(152);
    expect(layout.columnHeights).toEqual([276, 408, 272]);
  });

  it('keeps item width and left edges inside the measured container', () => {
    const layout = computeMasonryLayout(items(4, 80), options);
    const expectedWidth = (1010 - 32 - 32) / 3;

    expect(layout.columnWidth).toBeCloseTo(expectedWidth, 5);
    expect(layout.entries[2].left).toBeCloseTo(16 + 2 * (expectedWidth + 16), 5);
    expect(layout.entries[2].left + layout.entries[2].width).toBeCloseTo(
      1010 - 16,
      5,
    );
  });
});

describe('viewport anchoring', () => {
  it('preserves the visible anchor offset when three items are prepended', () => {
    const before = computeMasonryLayout(items(18, 140), options);
    const scrollTop = 460;
    const viewportHeight = 240;
    const anchor = captureViewportAnchor(before, scrollTop, viewportHeight);

    expect(anchor).not.toBeNull();
    if (!anchor) {
      return;
    }

    const prepended: LayoutInputItem[] = [
      { id: 'insert-1', estimateHeight: 120 },
      { id: 'insert-2', estimateHeight: 160 },
      { id: 'insert-3', estimateHeight: 210 },
    ];
    const after = computeMasonryLayout(
      [...prepended, ...items(18, 140)],
      options,
    );

    const beforeEntry = before.entriesById.get(anchor.itemId);
    const afterEntry = after.entriesById.get(anchor.itemId);
    expect(beforeEntry).toBeDefined();
    expect(afterEntry).toBeDefined();
    if (!beforeEntry || !afterEntry) {
      return;
    }

    const target = resolveAnchoredScroll(
      anchor,
      after,
      after.scrollHeight - viewportHeight,
    );
    expect(target).not.toBeNull();
    if (target === null) {
      return;
    }

    const offsetBefore = beforeEntry.top - scrollTop;
    const offsetAfter = afterEntry.top - target;
    expect(offsetAfter).toBeCloseTo(offsetBefore, 5);
    expect(target).toBeGreaterThan(scrollTop);
  });

  it('returns only entries intersecting the viewport plus overscan', () => {
    const layout = computeMasonryLayout(items(32, 120), options);
    const virtual = getVirtualEntries(layout, 800, 220, 120);
    const first = virtual[0];
    const last = virtual.at(-1);

    expect(first).toBeDefined();
    expect(last).toBeDefined();
    if (!first || !last) {
      return;
    }

    expect(first.top + first.height).toBeGreaterThanOrEqual(680);
    expect(last.top).toBeLessThanOrEqual(1140);
    expect(virtual.length).toBeLessThan(layout.entries.length);
  });
});
