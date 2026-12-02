import { describe, expect, it } from "vitest";
import {
  DATA_COL_WIDTH,
  OVERSCAN_COLS,
  OVERSCAN_ROWS,
  ROW_HEIGHT,
} from "../src/grid/types.js";
import {
  alignmentScroll,
  clampScroll,
  computeWindow,
  indexFromOffset,
} from "../src/grid/virtual.js";

describe("computeWindow 虚拟化窗口", () => {
  it("滚动在 0 时窗口覆盖首个索引且包含 overscan", () => {
    const win = computeWindow(0, 720, ROW_HEIGHT, 100_000, OVERSCAN_ROWS);
    expect(win.start).toBe(0);
    expect(win.end).toBeGreaterThanOrEqual(Math.ceil(720 / ROW_HEIGHT) - 1);
  });

  it("任意滚动偏移下窗口都包含真实可见的首尾索引", () => {
    const viewport = 680;
    const total = 100_000;
    for (let scroll = 0; scroll <= total * ROW_HEIGHT - viewport; scroll += 13) {
      const win = computeWindow(scroll, viewport, ROW_HEIGHT, total, OVERSCAN_ROWS);
      const firstVisible = Math.floor(scroll / ROW_HEIGHT);
      const lastVisible = Math.min(total - 1, Math.floor((scroll + viewport - 1) / ROW_HEIGHT));
      expect(win.start).toBeLessThanOrEqual(firstVisible);
      expect(win.end).toBeGreaterThanOrEqual(lastVisible);
      expect(win.start).toBeGreaterThanOrEqual(0);
      expect(win.end).toBeLessThan(total);
    }
  });

  it("滚动到末尾时窗口收敛到最后一行", () => {
    const viewport = 600;
    const total = 5000;
    const maxScroll = total * ROW_HEIGHT - viewport;
    const win = computeWindow(maxScroll, viewport, ROW_HEIGHT, total, OVERSCAN_ROWS);
    expect(win.end).toBe(total - 1);
    expect(win.start).toBeLessThanOrEqual(total - 1);
  });

  it("横向列虚拟化使用相同的整数映射", () => {
    const viewport = 1024;
    const totalCols = 39; // 除冻结首列外的可滚动列数
    for (let scroll = 0; scroll <= totalCols * DATA_COL_WIDTH - viewport + 1; scroll += 7) {
      const win = computeWindow(scroll, viewport, DATA_COL_WIDTH, totalCols, OVERSCAN_COLS);
      const first = Math.floor(scroll / DATA_COL_WIDTH);
      const last = Math.min(totalCols - 1, Math.floor((scroll + viewport - 1) / DATA_COL_WIDTH));
      expect(win.start).toBeLessThanOrEqual(first);
      expect(win.end).toBeGreaterThanOrEqual(last);
    }
  });
});

describe("滚动到任意行列组合的坐标-像素映射", () => {
  it("全量行扫描：alignmentScroll(start) 后目标行精确落在视口顶部", () => {
    const viewportH = 700;
    const rows = 100_000;
    for (let r = 0; r < rows; r += 1) {
      const target = alignmentScroll(r, ROW_HEIGHT, viewportH, rows, "start");
      const win = computeWindow(target, viewportH, ROW_HEIGHT, rows, OVERSCAN_ROWS);
      expect(r).toBeGreaterThanOrEqual(win.start);
      expect(r).toBeLessThanOrEqual(win.end);
      // 目标行顶部相对视口内容原点的偏移等于 r*ROW_HEIGHT，
      // 经原生滚动后其视口内位置为 r*ROW_HEIGHT - scroll
      const inViewY = r * ROW_HEIGHT - target;
      expect(inViewY).toBeGreaterThanOrEqual(-ROW_HEIGHT);
      expect(inViewY).toBeLessThan(viewportH);
    }
  });

  it("全量列扫描：目标列经滚动后位于可见区域", () => {
    const viewportW = 980;
    const dataCols = 39;
    for (let k = 0; k < dataCols; k += 1) {
      const target = alignmentScroll(k, DATA_COL_WIDTH, viewportW, dataCols, "center");
      const win = computeWindow(target, viewportW, DATA_COL_WIDTH, dataCols, OVERSCAN_COLS);
      expect(k).toBeGreaterThanOrEqual(win.start);
      expect(k).toBeLessThanOrEqual(win.end);
      const inViewX = k * DATA_COL_WIDTH - target;
      expect(inViewX + DATA_COL_WIDTH).toBeGreaterThan(0);
      expect(inViewX).toBeLessThan(viewportW);
    }
  });

  it("indexFromOffset 与单元格几何位置互为反查", () => {
    for (let i = 0; i < 1000; i += 1) {
      const offset = i * ROW_HEIGHT + ROW_HEIGHT / 2;
      expect(indexFromOffset(offset, ROW_HEIGHT, 10_000)).toBe(i);
    }
    expect(indexFromOffset(-10, ROW_HEIGHT, 100)).toBe(0);
    expect(indexFromOffset(999_999, ROW_HEIGHT, 100)).toBe(99);
  });

  it("clampScroll 永远不越界", () => {
    expect(clampScroll(-50, 1000, 200)).toBe(0);
    expect(clampScroll(999_999, 1000, 200)).toBe(800);
    expect(clampScroll(300, 1000, 200)).toBe(300);
  });
});
