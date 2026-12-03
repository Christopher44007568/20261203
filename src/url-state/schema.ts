import {
  CURRENT_STATE_VERSION,
  type CategoryCode,
  type PageState,
  type PriorityCode,
  type SortDir,
  type SortKey,
  type StatusCode,
} from './types';

/** 枚举的规范顺序：既用于 UI 排列，也用于 URL 序列化的稳定顺序。 */
export const STATUS_ORDER: readonly StatusCode[] = [
  'open',
  'in_progress',
  'resolved',
  'closed',
];

export const PRIORITY_ORDER: readonly PriorityCode[] = [
  'low',
  'normal',
  'high',
  'urgent',
];

export const CATEGORY_ORDER: readonly CategoryCode[] = [
  'billing',
  'account',
  'product',
  'logistics',
  'technical',
];

export const SORT_KEY_ORDER: readonly SortKey[] = [
  'created_at',
  'updated_at',
  'priority',
  'id',
  'title',
];

export const STATUS_LABELS: Record<StatusCode, string> = {
  open: '待受理',
  in_progress: '处理中',
  resolved: '已解决',
  closed: '已关闭',
};

export const PRIORITY_LABELS: Record<PriorityCode, string> = {
  low: '低',
  normal: '普通',
  high: '高',
  urgent: '紧急',
};

export const CATEGORY_LABELS: Record<CategoryCode, string> = {
  billing: '账单支付',
  account: '账号安全',
  product: '产品功能',
  logistics: '物流配送',
  technical: '技术故障',
};

export const SORT_KEY_LABELS: Record<SortKey, string> = {
  created_at: '创建时间',
  updated_at: '更新时间',
  priority: '优先级',
  id: '工单编号',
  title: '标题',
};

export const SORT_DIR_LABELS: Record<SortDir, string> = {
  asc: '升序',
  desc: '降序',
};

/** 工单 ID 的合法形态：`T-1001` ~ `T-1099`。 */
export const TICKET_ID_PATTERN = /^T-\d{4}$/;

export function isStatusCode(value: string): value is StatusCode {
  return (STATUS_ORDER as readonly string[]).includes(value);
}

export function isPriorityCode(value: string): value is PriorityCode {
  return (PRIORITY_ORDER as readonly string[]).includes(value);
}

export function isCategoryCode(value: string): value is CategoryCode {
  return (CATEGORY_ORDER as readonly string[]).includes(value);
}

export function isSortKey(value: string): value is SortKey {
  return (SORT_KEY_ORDER as readonly string[]).includes(value);
}

export function isSortDir(value: string): value is SortDir {
  return value === 'asc' || value === 'desc';
}

/** 默认页面状态：最新创建在前，无任何筛选，无展开行。 */
export function createDefaultState(): PageState {
  return {
    version: CURRENT_STATE_VERSION,
    query: '',
    statuses: [],
    priorities: [],
    categories: [],
    sortKey: 'created_at',
    sortDir: 'desc',
    expandedIds: [],
  };
}

/** 折叠空白、去除首尾空白；关键字始终是自由文本，不做枚举校验。 */
export function normalizeQuery(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, 80);
}

/**
 * 把逗号分隔的原始值解析为合法枚举数组。
 * 返回合法项（按规范顺序去重）与被拒绝的原始片段（逐项）。
 */
export function parseEnumList<T extends string>(
  raw: string | null,
  order: readonly T[],
  guard: (value: string) => value is T,
): { values: T[]; rejected: string[] } {
  if (raw === null || raw.trim() === '') return { values: [], rejected: [] };
  const seen = new Set<T>();
  const values: T[] = [];
  const rejected: string[] = [];
  for (const fragment of raw.split(',')) {
    const token = fragment.trim();
    if (token === '') continue;
    if (guard(token)) {
      if (!seen.has(token)) {
        seen.add(token);
        values.push(token);
      }
    } else {
      rejected.push(token);
    }
  }
  values.sort((a, b) => order.indexOf(a) - order.indexOf(b));
  return { values, rejected };
}

/** 切换枚举数组中的一个值（不可变）。 */
export function toggleEnum<T extends string>(list: readonly T[], value: T): T[] {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}
