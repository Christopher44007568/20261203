import type { CellCoord } from "./types.js";

/** 固定种子的采样坐标：四角 + 边界 + 确定性伪随机组合，覆盖任意行列组合。 */
export function sampleCoordinates(rows: number, cols: number, randomCount = 40): CellCoord[] {
  const coords: CellCoord[] = [
    { r: 0, c: 0 },
    { r: 0, c: cols - 1 },
    { r: rows - 1, c: 0 },
    { r: rows - 1, c: cols - 1 },
    { r: 1, c: 1 },
    { r: Math.floor(rows / 2), c: Math.floor(cols / 2) },
  ];
  let seed = 0x2f6e2b1;
  const next = (): number => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = 0; i < randomCount; i += 1) {
    coords.push({
      r: Math.floor(next() * rows),
      c: Math.floor(next() * cols),
    });
  }
  return coords;
}

export function nextAnimationFrame(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  });
}
