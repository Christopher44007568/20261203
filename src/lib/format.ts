import type { CellValue, ColumnDef } from './types';
import { normalizeCell } from './diff';

/** 按列类型格式化单元格用于展示。 */
export function formatCell(value: CellValue | undefined, column?: ColumnDef): string {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'boolean') return value ? '是' : '否';
  if (column?.type === 'number' && typeof value === 'number') {
    if (column.key === 'amount') {
      return `¥${value.toLocaleString('zh-CN')}`;
    }
    return value.toLocaleString('zh-CN');
  }
  if (column?.type === 'number' && typeof value === 'string') {
    const num = Number(value.replace(/[,，¥\s]/g, ''));
    if (Number.isFinite(num)) return formatCell(num, column);
  }
  return normalizeCell(value);
}

/** 差异类型的中文标签。 */
export function kindLabel(kind: string): string {
  switch (kind) {
    case 'added':
      return '新增';
    case 'removed':
      return '删除';
    case 'modified':
      return '冲突';
    case 'same':
      return '一致';
    default:
      return kind;
  }
}
