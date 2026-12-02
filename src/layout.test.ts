import { describe, expect, it } from 'vitest';
import {
  DEFAULT_MIN_SIZE,
  clamp,
  deltaFromKey,
  distributeEvenly,
  keyboardStep,
  normalizeMinSize,
  reconcileSizes,
  resizePair,
  type PanelState,
} from './layout.js';

function panel(id: string, size: number, minSize = 100): PanelState {
  return { id, size, minSize };
}

describe('clamp', () => {
  it('keeps values inside the range', () => {
    expect(clamp(5, 0, 10)).toBe(5);
    expect(clamp(-1, 0, 10)).toBe(0);
    expect(clamp(11, 0, 10)).toBe(10);
  });

  it('prefers the minimum when the range is inverted', () => {
    expect(clamp(3, 8, 4)).toBe(8);
  });
});

describe('normalizeMinSize', () => {
  it('falls back to the default for invalid input', () => {
    expect(normalizeMinSize(undefined)).toBe(DEFAULT_MIN_SIZE);
    expect(normalizeMinSize(Number.NaN)).toBe(DEFAULT_MIN_SIZE);
  });

  it('never returns a negative size and rounds', () => {
    expect(normalizeMinSize(-12)).toBe(0);
    expect(normalizeMinSize(12.4)).toBe(12);
  });
});

describe('distributeEvenly', () => {
  it('shares extra space evenly above the minimums', () => {
    expect(distributeEvenly(600, [100, 100, 100])).toEqual([200, 200, 200]);
  });

  it('returns the minimums when there is not enough room', () => {
    expect(distributeEvenly(150, [100, 100, 100])).toEqual([100, 100, 100]);
  });

  it('handles an empty panel list', () => {
    expect(distributeEvenly(300, [])).toEqual([]);
  });
});

describe('resizePair', () => {
  it('moves space between the two panels while preserving their total', () => {
    const result = resizePair(panel('a', 200), panel('b', 300), 50);
    expect(result.leadingSize).toBe(250);
    expect(result.trailingSize).toBe(250);
  });

  it('stops at the leading panel minimum', () => {
    const result = resizePair(panel('a', 120, 100), panel('b', 200), -100);
    expect(result.leadingSize).toBe(100);
    expect(result.trailingSize).toBe(220);
  });

  it('stops at the trailing panel minimum', () => {
    const result = resizePair(panel('a', 120, 100), panel('b', 110, 100), 200);
    expect(result.leadingSize).toBe(130);
    expect(result.trailingSize).toBe(100);
  });
});

describe('reconcileSizes', () => {
  it('scales saved sizes to the available space', () => {
    const result = reconcileSizes([300, 300], [100, 100], 400);
    expect(result.reduce((sum, size) => sum + size, 0)).toBeCloseTo(400, 0);
    expect(result[0]).toBeGreaterThanOrEqual(100);
    expect(result[1]).toBeGreaterThanOrEqual(100);
  });

  it('returns minimums when space is below the minimum total', () => {
    expect(reconcileSizes([10, 10], [100, 100], 150)).toEqual([100, 100]);
  });

  it('lifts undersized panels by shrinking flexible neighbours', () => {
    const result = reconcileSizes([50, 350], [100, 100], 400);
    expect(result[0]).toBeGreaterThanOrEqual(99);
    expect(result.reduce((sum, size) => sum + size, 0)).toBeCloseTo(400, 0);
  });
});

describe('keyboard sizing', () => {
  it('uses a larger step while shift is held', () => {
    expect(keyboardStep({ shiftKey: false })).toBe(16);
    expect(keyboardStep({ shiftKey: true })).toBe(48);
  });

  it('maps arrow keys to oriented, RTL-aware deltas', () => {
    expect(deltaFromKey('ArrowRight', 'horizontal', 'ltr', false)).toBe(16);
    expect(deltaFromKey('ArrowRight', 'horizontal', 'rtl', false)).toBe(-16);
    expect(deltaFromKey('ArrowLeft', 'horizontal', 'ltr', false)).toBe(-16);
    expect(deltaFromKey('ArrowDown', 'vertical', 'ltr', false)).toBe(16);
    expect(deltaFromKey('ArrowUp', 'vertical', 'ltr', true)).toBe(-48);
  });

  it('uses infinities for Home/End and ignores unrelated keys', () => {
    expect(deltaFromKey('Home', 'horizontal', 'ltr', false)).toBe(
      Number.NEGATIVE_INFINITY,
    );
    expect(deltaFromKey('End', 'horizontal', 'ltr', false)).toBe(
      Number.POSITIVE_INFINITY,
    );
    expect(deltaFromKey('Enter', 'horizontal', 'ltr', false)).toBeNull();
  });
});
