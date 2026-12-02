import { describe, expect, it } from "vitest";
import { createMatrixModel } from "../src/grid/dataset.js";
import {
  createSelection,
  enumerateRect,
  normalizeSelection,
  rectCellCount,
  rectColCount,
  rectContains,
  rectRowCount,
} from "../src/grid/selection.js";
import { buildTsv, isRectangularTsv, sanitizeTsvField } from "../src/grid/tsv.js";

const model = createMatrixModel({ rows: 500, metricCount: 12 });

describe("选区归一化", () => {
  it("任意拖拽方向都得到有序闭区间", () => {
    const cases = [
      [{ r: 2, c: 3 }, { r: 8, c: 9 }],
      [{ r: 8, c: 9 }, { r: 2, c: 3 }],
      [{ r: 0, c: 0 }, { r: 499, c: 17 }],
      [{ r: 10, c: 5 }, { r: 10, c: 5 }],
    ] as const;
    for (const [anchor, focus] of cases) {
      const rect = normalizeSelection({ ...anchor }, { ...focus });
      expect(rect.r0).toBeLessThanOrEqual(rect.r1);
      expect(rect.c0).toBeLessThanOrEqual(rect.c1);
      expect(rectContains(rect, anchor.r, anchor.c)).toBe(true);
      expect(rectContains(rect, focus.r, focus.c)).toBe(true);
    }
  });

  it("矩形尺寸与枚举坐标数量一致", () => {
    const sel = createSelection({ r: 4, c: 2 }, { r: 9, c: 7 });
    expect(rectRowCount(sel.rect)).toBe(6);
    expect(rectColCount(sel.rect)).toBe(6);
    expect(rectCellCount(sel.rect)).toBe(36);
    expect(enumerateRect(sel.rect)).toHaveLength(36);
  });
});

describe("TSV 复制", () => {
  it("小选区生成严格制表符分隔的规整文本", () => {
    const rect = normalizeSelection({ r: 0, c: 0 }, { r: 1, c: 2 });
    const tsv = buildTsv(rect, model.getText);
    const lines = tsv.split("\n");
    expect(lines).toHaveLength(2);
    expect(lines[0].split("\t")).toHaveLength(3);
    expect(lines[0]).toBe(`${model.getText(0, 0)}\t${model.getText(0, 1)}\t${model.getText(0, 2)}`);
    expect(lines[1]).toBe(`${model.getText(1, 0)}\t${model.getText(1, 1)}\t${model.getText(1, 2)}`);
    expect(isRectangularTsv(tsv, 3)).toBe(true);
  });

  it("随机矩形跨冻结列与指标列时始终矩形规整且逐格等于模型文本", () => {
    const seeds = [
      { r0: 0, c0: 0, r1: 0, c1: model.cols - 1 },
      { r0: 123, c0: 0, r1: 130, c1: 3 },
      { r0: 480, c0: 10, r1: 499, c1: 16 },
      { r0: 7, c0: 5, r1: 7, c1: 5 },
    ];
    for (const rect of seeds) {
      const tsv = buildTsv(rect, model.getText);
      const cols = rect.c1 - rect.c0 + 1;
      const rows = rect.r1 - rect.r0 + 1;
      expect(isRectangularTsv(tsv, cols)).toBe(true);
      expect(tsv.split("\n")).toHaveLength(rows);
      const cells = enumerateRect(rect);
      tsv.split("\n").forEach((line, ri) => {
        line.split("\t").forEach((field, ci) => {
          const coord = cells[ri * cols + ci];
          expect(field).toBe(model.getText(coord.r, coord.c));
        });
      });
    }
  });

  it("字段中的制表符与换行被清洗，不会破坏矩形", () => {
    expect(sanitizeTsvField("a\tb\nc\rd")).toBe("a b c d");
    const tsv = buildTsv(
      { r0: 0, c0: 0, r1: 0, c1: 1 },
      (_r, c) => (c === 0 ? "x\ty" : "正常"),
    );
    expect(isRectangularTsv(tsv, 2)).toBe(true);
    expect(tsv).toBe("x y\t正常");
  });
});

describe("确定性数据模型", () => {
  it("同一坐标多次取值完全一致，且规模符合配置", () => {
    const big = createMatrixModel({ rows: 200_000, metricCount: 58 });
    expect(big.rows).toBe(200_000);
    expect(big.cols).toBe(64);
    for (const [r, c] of [
      [0, 0],
      [12345, 30],
      [199_999, 63],
      [999, 6],
    ] as const) {
      expect(big.getText(r, c)).toBe(big.getText(r, c));
      expect(big.getText(r, c)).not.toContain("NaN");
    }
    expect(big.getText(0, 0)).toBe("ENT-0000001");
    expect(big.getText(199_999, 0)).toBe("ENT-0200000");
  });

  it("指标列输出带千分位且与原始数值对应", () => {
    const text = model.getText(10, 6);
    expect(text).toMatch(/^-?[\d,]+(\.\d+)?$/);
    const raw = model.getRaw(10, 6);
    expect(typeof raw).toBe("number");
    expect(Number(text.replace(/,/g, ""))).toBeCloseTo(raw as number, 2);
  });

  it("行上下文包含全部多维属性", () => {
    const ctx = model.getRowContext(42);
    expect(ctx.entityId).toBe("ENT-0000043");
    expect(ctx.date).toMatch(/^\d{4}-\d{2}$/);
    expect(ctx.region).toBeTruthy();
    expect(ctx.product).toBeTruthy();
  });
});
