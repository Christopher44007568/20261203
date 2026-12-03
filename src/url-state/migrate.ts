import {
  CATEGORY_ORDER,
  PRIORITY_ORDER,
  STATUS_ORDER,
  TICKET_ID_PATTERN,
  isSortDir,
  isSortKey,
} from './schema';
import type {
  CategoryCode,
  MigrationFieldRecord,
  MigrationReport,
  PriorityCode,
  SortDir,
  SortKey,
  StatusCode,
  UrlNotice,
} from './types';

/**
 * v1 旧版链接协议（2025 年版本）：
 *   ?ver=1&kw=关键字&st=new,processing&pr=med,high&cat=pay,acc
 *   &orderBy=time&order=desc&expanded=1001,1002
 * 与 v2 的差异：键名不同、枚举码不同、展开 ID 为纯数字。
 */

export const LEGACY_VERSION_KEYS = ['v', 'ver'] as const;
export const LEGACY_ONLY_KEYS = ['kw', 'st', 'pr', 'orderBy', 'order', 'expanded'] as const;
export const LEGACY_KNOWN_KEYS = [
  ...LEGACY_VERSION_KEYS,
  'kw',
  'st',
  'pr',
  'cat',
  'orderBy',
  'order',
  'expanded',
] as const;

const LEGACY_STATUS_MAP: Record<string, StatusCode> = {
  new: 'open',
  processing: 'in_progress',
  done: 'resolved',
  closed: 'closed',
};

const LEGACY_PRIORITY_MAP: Record<string, PriorityCode> = {
  low: 'low',
  med: 'normal',
  medium: 'normal',
  high: 'high',
  urgent: 'urgent',
};

const LEGACY_CATEGORY_MAP: Record<string, CategoryCode> = {
  pay: 'billing',
  payment: 'billing',
  acc: 'account',
  account: 'account',
  prod: 'product',
  product: 'product',
  logi: 'logistics',
  logistics: 'logistics',
  tech: 'technical',
  technical: 'technical',
};

const LEGACY_SORT_MAP: Record<string, SortKey> = {
  time: 'created_at',
  created: 'created_at',
  updated: 'updated_at',
  update: 'updated_at',
  prio: 'priority',
  priority: 'priority',
  title: 'title',
  id: 'id',
};

const LEGACY_DIR_MAP: Record<string, SortDir> = {
  asc: 'asc',
  ascending: 'asc',
  desc: 'desc',
  descending: 'desc',
};

export interface LegacyDraft {
  query?: string;
  statuses?: StatusCode[];
  priorities?: PriorityCode[];
  categories?: CategoryCode[];
  sortKey?: SortKey;
  sortDir?: SortDir;
  expandedIds?: string[];
}

export interface MigrateV1Result {
  draft: LegacyDraft;
  notices: UrlNotice[];
  report: MigrationReport;
}

function noticeId(kind: UrlNotice['kind'], field: string, rawKey: string, rawValue: string): string {
  return `${kind}:${field}:${rawKey}:${rawValue}`;
}

function rejectedNotice(
  field: string,
  rawKey: string,
  rawValue: string,
  message: string,
): UrlNotice {
  return {
    id: noticeId('invalid-item', field, rawKey, rawValue),
    kind: 'invalid-item',
    field,
    rawKey,
    rawValue,
    message,
    recoverable: true,
  };
}

/** 解析旧版逗号枚举：先查映射表，映射失败的片段逐条生成提示。 */
function mapLegacyEnum<T extends string>(
  raw: string,
  rawKey: string,
  field: string,
  map: Record<string, T>,
  order: readonly T[],
  labelOf: (code: T) => string,
  legacyLabel: (token: string) => string,
  notices: UrlNotice[],
): { values: T[]; mapped: number; noteParts: string[] } {
  const values: T[] = [];
  const seen = new Set<T>();
  const noteParts: string[] = [];
  let mapped = 0;
  for (const fragment of raw.split(',')) {
    const token = fragment.trim();
    if (token === '') continue;
    const mappedCode = map[token.toLowerCase()];
    if (mappedCode && order.includes(mappedCode)) {
      if (!seen.has(mappedCode)) {
        seen.add(mappedCode);
        values.push(mappedCode);
        mapped += 1;
        noteParts.push(`${legacyLabel(token)} → ${labelOf(mappedCode)}`);
      }
    } else {
      notices.push(
        rejectedNotice(
          field,
          rawKey,
          token,
          `旧版参数 ${rawKey}=${token} 中的值 “${token}” 无法映射到新版${fieldLabel(field)}，已单独忽略。`,
        ),
      );
    }
  }
  values.sort((a, b) => order.indexOf(a) - order.indexOf(b));
  return { values, mapped, noteParts };
}

function fieldLabel(field: string): string {
  switch (field) {
    case 'statuses':
      return '状态';
    case 'priorities':
      return '优先级';
    case 'categories':
      return '分类';
    case 'sortKey':
      return '排序字段';
    case 'sortDir':
      return '排序方向';
    case 'expandedIds':
      return '展开工单';
    default:
      return '字段';
  }
}

/**
 * 把 v1 查询参数迁移为 v2 草稿。
 * `knownTicketIds` 可选：提供时会校验迁移后的展开 ID 是否真实存在。
 */
export function migrateV1(
  params: URLSearchParams,
  knownTicketIds?: ReadonlySet<string>,
): MigrateV1Result {
  const notices: UrlNotice[] = [];
  const fields: MigrationFieldRecord[] = [];
  const draft: LegacyDraft = {};

  const kw = params.get('kw');
  if (kw !== null && kw.trim() !== '') {
    draft.query = kw.replace(/\s+/g, ' ').trim().slice(0, 80);
    fields.push({
      rawKey: 'kw',
      canonicalField: 'query',
      mappedCount: 1,
      mappingNote: 'kw → q（关键字原样保留）',
    });
  }

  const st = params.get('st');
  if (st !== null && st.trim() !== '') {
    const result = mapLegacyEnum<StatusCode>(
      st,
      'st',
      'statuses',
      LEGACY_STATUS_MAP,
      STATUS_ORDER,
      (code) => code,
      (token) => token,
      notices,
    );
    if (result.values.length > 0) draft.statuses = result.values;
    fields.push({
      rawKey: 'st',
      canonicalField: 'statuses',
      mappedCount: result.mapped,
      mappingNote: `状态码映射：${result.noteParts.join('，')}`,
    });
  }

  const pr = params.get('pr');
  if (pr !== null && pr.trim() !== '') {
    const result = mapLegacyEnum<PriorityCode>(
      pr,
      'pr',
      'priorities',
      LEGACY_PRIORITY_MAP,
      PRIORITY_ORDER,
      (code) => code,
      (token) => token,
      notices,
    );
    if (result.values.length > 0) draft.priorities = result.values;
    fields.push({
      rawKey: 'pr',
      canonicalField: 'priorities',
      mappedCount: result.mapped,
      mappingNote: `优先级映射：${result.noteParts.join('，')}`,
    });
  }

  const cat = params.get('cat');
  if (cat !== null && cat.trim() !== '') {
    const result = mapLegacyEnum<CategoryCode>(
      cat,
      'cat',
      'categories',
      LEGACY_CATEGORY_MAP,
      CATEGORY_ORDER,
      (code) => code,
      (token) => token,
      notices,
    );
    if (result.values.length > 0) draft.categories = result.values;
    fields.push({
      rawKey: 'cat',
      canonicalField: 'categories',
      mappedCount: result.mapped,
      mappingNote: `分类码映射：${result.noteParts.join('，')}`,
    });
  }

  const orderBy = params.get('orderBy');
  if (orderBy !== null && orderBy.trim() !== '') {
    const token = orderBy.trim();
    const mapped = LEGACY_SORT_MAP[token.toLowerCase()];
    if (mapped && isSortKey(mapped)) {
      draft.sortKey = mapped;
      fields.push({
        rawKey: 'orderBy',
        canonicalField: 'sortKey',
        mappedCount: 1,
        mappingNote: `orderBy=${token} → sort=${mapped}`,
      });
    } else {
      notices.push(
        rejectedNotice(
          'sortKey',
          'orderBy',
          token,
          `旧版排序字段 orderBy=${token} 不在支持列表中，已回退为默认排序（创建时间）。`,
        ),
      );
    }
  }

  const order = params.get('order');
  if (order !== null && order.trim() !== '') {
    const token = order.trim();
    const mapped = LEGACY_DIR_MAP[token.toLowerCase()];
    if (mapped && isSortDir(mapped)) {
      draft.sortDir = mapped;
      fields.push({
        rawKey: 'order',
        canonicalField: 'sortDir',
        mappedCount: 1,
        mappingNote: `order=${token} → dir=${mapped}`,
      });
    } else {
      notices.push(
        rejectedNotice(
          'sortDir',
          'order',
          token,
          `旧版排序方向 order=${token} 无法识别，已回退为默认方向。`,
        ),
      );
    }
  }

  const expanded = params.get('expanded');
  if (expanded !== null && expanded.trim() !== '') {
    const ids: string[] = [];
    const seen = new Set<string>();
    let mappedCount = 0;
    const noteParts: string[] = [];
    for (const fragment of expanded.split(',')) {
      const token = fragment.trim();
      if (token === '') continue;
      const migratedId = /^\d{4}$/.test(token) ? `T-${token}` : token;
      if (!TICKET_ID_PATTERN.test(migratedId)) {
        notices.push(
          rejectedNotice(
            'expandedIds',
            'expanded',
            token,
            `旧版展开项 expanded=${token} 不是 4 位数字工单 ID，已单独忽略。`,
          ),
        );
        continue;
      }
      if (knownTicketIds && !knownTicketIds.has(migratedId)) {
        notices.push(
          rejectedNotice(
            'expandedIds',
            'expanded',
            token,
            `迁移后的展开工单 ${migratedId} 在当前数据中不存在，已单独忽略。`,
          ),
        );
        continue;
      }
      if (!seen.has(migratedId)) {
        seen.add(migratedId);
        ids.push(migratedId);
        mappedCount += 1;
        noteParts.push(`${token} → ${migratedId}`);
      }
    }
    if (ids.length > 0) draft.expandedIds = ids.sort();
    fields.push({
      rawKey: 'expanded',
      canonicalField: 'expandedIds',
      mappedCount,
      mappingNote: `数字 ID 加 T- 前缀：${noteParts.join('，') || '无有效项'}`,
    });
  }

  const report: MigrationReport = { fromVersion: 1, toVersion: 2, fields };
  return { draft, notices, report };
}

/** 判断一组参数是否呈现 v1 旧版形态。 */
export function looksLikeLegacyV1(params: URLSearchParams): boolean {
  const version = params.get('v') ?? params.get('ver');
  if (version === '1') return true;
  return LEGACY_ONLY_KEYS.some((key) => params.has(key));
}
