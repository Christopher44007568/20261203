import type {
  ColumnDef,
  CustomerRow,
  FilterOperator,
  FilterRule,
  MissingReferences,
  SortRule,
  ViewConfig,
} from './types';

export function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export function createId(prefix = 'id'): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function getMissingReferences(
  config: ViewConfig,
  availableColumns: ColumnDef[],
): MissingReferences {
  const available = new Set(availableColumns.map((column) => column.id));
  return {
    columns: config.columnOrder.filter((id) => !available.has(id)),
    filters: config.filters.filter((filter) => !available.has(filter.columnId)).map((filter) => filter.id),
    sort: config.sort && !available.has(config.sort.columnId) ? config.sort.columnId : null,
  };
}

export function missingReferenceCount(missing: MissingReferences): number {
  return missing.columns.length + missing.filters.length + (missing.sort ? 1 : 0);
}

export function applyFilters(rows: CustomerRow[], filters: FilterRule[]): CustomerRow[] {
  if (!filters.length) return rows;
  return rows.filter((row) =>
    filters.every((filter) => {
      const raw = row[filter.columnId];
      const value = String(raw ?? '').toLocaleLowerCase('zh-CN');
      const target = filter.value.trim().toLocaleLowerCase('zh-CN');
      if (!target) return true;

      switch (filter.operator) {
        case 'contains':
          return value.includes(target);
        case 'not_contains':
          return !value.includes(target);
        case 'equals':
          return value === target;
        case 'not_equals':
          return value !== target;
        case 'gt':
          return compareValues(raw, filter.value) > 0;
        case 'gte':
          return compareValues(raw, filter.value) >= 0;
        case 'lt':
          return compareValues(raw, filter.value) < 0;
        case 'lte':
          return compareValues(raw, filter.value) <= 0;
        default:
          return true;
      }
    }),
  );
}

function compareValues(left: unknown, right: string): number {
  const numericLeft = Number(left);
  const numericRight = Number(right);
  if (Number.isFinite(numericLeft) && Number.isFinite(numericRight)) {
    return numericLeft - numericRight;
  }
  return String(left ?? '').localeCompare(right, 'zh-CN');
}

export function applySort(rows: CustomerRow[], sort: SortRule | null): CustomerRow[] {
  if (!sort) return rows;
  return [...rows].sort((left, right) => {
    const a = left[sort.columnId];
    const b = right[sort.columnId];
    let result = 0;
    if (typeof a === 'number' && typeof b === 'number') {
      result = a - b;
    } else {
      result = String(a ?? '').localeCompare(String(b ?? ''), 'zh-CN', { numeric: true });
    }
    return sort.direction === 'asc' ? result : -result;
  });
}

export function formatMoney(value: number): string {
  return new Intl.NumberFormat('zh-CN', {
    style: 'currency',
    currency: 'CNY',
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatDate(value: string): string {
  if (!value) return '—';
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('zh-CN', { month: 'short', day: 'numeric' }).format(date);
}

export function formatRelativeTime(iso: string): string {
  const then = new Date(iso).getTime();
  const seconds = Math.max(0, Math.round((Date.now() - then) / 1000));
  if (seconds < 45) return '刚刚';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} 分钟前`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} 小时前`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days} 天前`;
  return new Intl.DateTimeFormat('zh-CN', { month: 'short', day: 'numeric' }).format(new Date(iso));
}

export function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat('zh-CN', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso));
}

export function operatorLabel(operator: FilterOperator): string {
  const labels: Record<FilterOperator, string> = {
    contains: '包含',
    not_contains: '不包含',
    equals: '等于',
    not_equals: '不等于',
    gt: '大于',
    gte: '大于等于',
    lt: '小于',
    lte: '小于等于',
  };
  return labels[operator];
}

export function densityLabel(density: ViewConfig['density']): string {
  return { compact: '紧凑', comfortable: '标准', spacious: '宽松' }[density];
}

export function initials(name: string): string {
  return name.trim().slice(-2);
}

export function statusTone(status: string): string {
  if (status === '活跃') return 'positive';
  if (status === '试用中') return 'info';
  if (status === '流失风险') return 'warning';
  if (status === '已流失') return 'danger';
  return 'neutral';
}

export function segmentTone(segment: string): string {
  if (segment === '企业') return 'violet';
  if (segment === '成长') return 'blue';
  return 'sand';
}
