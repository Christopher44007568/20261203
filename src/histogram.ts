import type { Scale } from './scale.js';

/**
 * Bin values into `binCount` buckets distributed evenly in *scale space*,
 * so a log-scale filter gets logarithmically sized buckets.
 */
export function computeBins(values: readonly number[], scale: Scale, binCount: number): number[] {
  const bins = new Array<number>(binCount).fill(0);
  for (const v of values) {
    if (!Number.isFinite(v)) continue;
    const pos = scale.toPos(v);
    const idx = Math.min(binCount - 1, Math.floor(pos * binCount));
    bins[idx]!++;
  }
  return bins;
}
