export type ScaleType = 'linear' | 'log';

export interface Scale {
  readonly type: ScaleType;
  readonly min: number;
  readonly max: number;
  /** Map a domain value to a normalized position in [0, 1]. */
  toPos(value: number): number;
  /** Map a normalized position in [0, 1] back to a domain value. */
  fromPos(pos: number): number;
  /** Human-friendly tick values within the domain. */
  ticks(targetCount?: number): number[];
}

const clamp01 = (p: number): number => Math.min(1, Math.max(0, p));

function linearScale(min: number, max: number): Scale {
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

function logScale(min: number, max: number): Scale {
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
      const out: number[] = [];
      for (let e = Math.ceil(logLo); e <= Math.floor(logHi); e++) {
        out.push(Math.pow(10, e));
      }
      return out;
    },
  };
}

function linearTicks(min: number, max: number, targetCount: number): number[] {
  const rawStep = (max - min) / Math.max(1, targetCount);
  const mag = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const norm = rawStep / mag;
  const step = (norm >= 5 ? 10 : norm >= 2 ? 5 : norm >= 1 ? 2 : 1) * mag;
  const out: number[] = [];
  for (let t = Math.ceil(min / step) * step; t <= max; t += step) {
    out.push(Number(t.toFixed(12)));
  }
  return out;
}

export function createScale(type: ScaleType, min: number, max: number): Scale {
  if (!Number.isFinite(min) || !Number.isFinite(max) || max <= min) {
    throw new Error(`Invalid domain [${min}, ${max}]`);
  }
  return type === 'log' ? logScale(min, max) : linearScale(min, max);
}
