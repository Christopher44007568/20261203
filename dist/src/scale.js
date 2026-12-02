const clamp01 = (p) => Math.min(1, Math.max(0, p));
function linearScale(min, max) {
    const span = max - min;
    return {
        type: 'linear',
        min,
        max,
        toPos: (v) => clamp01((v - min) / span),
        fromPos: (p) => min + clamp01(p) * span,
        ticks: (targetCount = 5) => linearTicks(min, max, targetCount),
    };
}
function logScale(min, max) {
    // Log scales need a strictly positive lower bound. When the domain
    // contains zero/negatives, fall back to a small fraction of the max.
    const lo = min > 0 ? min : max / 1000;
    const logLo = Math.log10(lo);
    const logHi = Math.log10(max);
    const span = logHi - logLo;
    return {
        type: 'log',
        min,
        max,
        toPos: (v) => clamp01((Math.log10(Math.max(v, lo)) - logLo) / span),
        fromPos: (p) => Math.pow(10, logLo + clamp01(p) * span),
        ticks: () => {
            const out = [];
            for (let e = Math.ceil(logLo); e <= Math.floor(logHi); e++) {
                out.push(Math.pow(10, e));
            }
            return out;
        },
    };
}
function linearTicks(min, max, targetCount) {
    const rawStep = (max - min) / Math.max(1, targetCount);
    const mag = Math.pow(10, Math.floor(Math.log10(rawStep)));
    const norm = rawStep / mag;
    const step = (norm >= 5 ? 10 : norm >= 2 ? 5 : norm >= 1 ? 2 : 1) * mag;
    const out = [];
    for (let t = Math.ceil(min / step) * step; t <= max; t += step) {
        out.push(Number(t.toFixed(12)));
    }
    return out;
}
export function createScale(type, min, max) {
    if (!Number.isFinite(min) || !Number.isFinite(max) || max <= min) {
        throw new Error(`Invalid domain [${min}, ${max}]`);
    }
    return type === 'log' ? logScale(min, max) : linearScale(min, max);
}
