import type { Rect } from "./types.js";

/**
 * 规整 TSV 字段清洗：把制表符 / 回车 / 换行替换为空格，
 * 保证导出结果严格保持「每行字段数 = 选区列数」的矩形结构，
 * 粘贴到 Excel / Sheets 时不会错列错行。
 */
export function sanitizeTsvField(value: string | number): string {
  return String(value).replace(/[\t\r\n]/g, " ");
}

/**
 * 按选区矩形生成 TSV 文本。
 * getText 是渲染与数据共用的取值函数，因此复制内容与屏幕显示逐格一致。
 */
export function buildTsv(rect: Rect, getText: (r: number, c: number) => string): string {
  const lines: string[] = [];
  for (let r = rect.r0; r <= rect.r1; r += 1) {
    const fields: string[] = [];
    for (let c = rect.c0; c <= rect.c1; c += 1) {
      fields.push(sanitizeTsvField(getText(r, c)));
    }
    lines.push(fields.join("\t"));
  }
  return lines.join("\n");
}

/** 详情面板用的紧凑预览：只取选区左上角的 maxRows × maxCols 子矩形。 */
export function buildTsvPreview(
  rect: Rect,
  getText: (r: number, c: number) => string,
  maxRows = 9,
  maxCols = 8,
): string {
  const previewRect: Rect = {
    r0: rect.r0,
    c0: rect.c0,
    r1: Math.min(rect.r1, rect.r0 + maxRows - 1),
    c1: Math.min(rect.c1, rect.c0 + maxCols - 1),
  };
  return buildTsv(previewRect, getText);
}

/** 校验 TSV 是否为规整矩形（测试与运行时自检共用）。 */
export function isRectangularTsv(tsv: string, expectedCols: number): boolean {
  if (tsv.length === 0) return expectedCols === 0;
  return tsv.split("\n").every((line) => line.split("\t").length === expectedCols);
}
