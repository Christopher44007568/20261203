/**
 * Bin values into `binCount` buckets distributed evenly in *scale space*,
 * so a log-scale filter gets logarithmically sized buckets.
 */
export function computeBins(values, scale, binCount) {
    const bins = new Array(binCount).fill(0);
    for (const v of values) {
        if (!Number.isFinite(v))
            continue;
        const pos = scale.toPos(v);
        const idx = Math.min(binCount - 1, Math.floor(pos * binCount));
        bins[idx]++;
    }
    return bins;
}
