import { migrateV1, looksLikeLegacyV1, LEGACY_KNOWN_KEYS } from './migrate';
import {
  CATEGORY_ORDER,
  PRIORITY_ORDER,
  STATUS_ORDER,
  TICKET_ID_PATTERN,
  createDefaultState,
  isCategoryCode,
  isPriorityCode,
  isSortDir,
  isSortKey,
  isStatusCode,
  normalizeQuery,
  parseEnumList,
} from './schema';
import {
  CURRENT_STATE_VERSION,
  type PageState,
  type ParseResult,
  type UrlNotice,
} from './types';

/** v2（当前）协议允许的查询键。 */
export const V2_KEYS = [
  'v',
  'q',
  'status',
  'pri',
  'cat',
  'sort',
  'dir',
  'open',
] as const;

export interface ParseUrlOptions {
  /** 当前数据集全部合法工单 ID；用于校验 `open` / 迁移后的展开项。 */
  knownTicketIds?: ReadonlySet<string>;
}

function makeNotice(notice: Omit<UrlNotice, 'id' | 'recoverable'> & { id?: string }): UrlNotice {
  const { id, ...rest } = notice;
  return {
    ...rest,
    id: id ?? `${notice.kind}:${notice.field}:${notice.rawKey ?? ''}:${notice.rawValue ?? ''}`,
    recoverable: true,
  };
}

function invalidItemNotice(field: string, rawKey: string, rawValue: string, message: string): UrlNotice {
  return makeNotice({ kind: 'invalid-item', field, rawKey, rawValue, message });
}

/** 把 `location.search`（可带或不带 `?`）解析为规范状态 + 逐条提示。 */
export function parseUrl(search: string, options: ParseUrlOptions = {}): ParseResult {
  const rawSearch = search.startsWith('?') ? search : `?${search}`;
  const queryString = rawSearch.slice(1);
  const params = new URLSearchParams(queryString);
  const notices: UrlNotice[] = [];

  const versionParam = params.get('v') ?? params.get('ver');
  const legacyShape = looksLikeLegacyV1(params);

  if (versionParam !== null && versionParam !== '1' && versionParam !== String(CURRENT_STATE_VERSION)) {
    notices.push(
      makeNotice({
        kind: 'unsupported-version',
        field: 'url',
        rawKey: params.get('v') !== null ? 'v' : 'ver',
        rawValue: versionParam,
        message: `链接使用了不支持的状态版本 v=${versionParam}，已按当前 v${CURRENT_STATE_VERSION} 协议尽力解析。`,
      }),
    );
  }

  // ---- 旧版 v1：迁移管道 -------------------------------------------------
  if (versionParam === '1' || (versionParam !== String(CURRENT_STATE_VERSION) && legacyShape)) {
    const migrated = migrateV1(params, options.knownTicketIds);
    notices.push(...migrated.notices);

    for (const key of params.keys()) {
      if (!(LEGACY_KNOWN_KEYS as readonly string[]).includes(key)) {
        notices.push(
          makeNotice({
            kind: 'unknown-param',
            field: 'url',
            rawKey: key,
            rawValue: params.get(key) ?? '',
            message: `旧版链接包含未知参数 “${key}”，没有对应状态，已忽略。`,
          }),
        );
      }
    }

    const migratedCount = migrated.report.fields.reduce((sum, field) => sum + field.mappedCount, 0);
    notices.unshift(
      makeNotice({
        id: 'migration:v1-to-v2',
        kind: 'migration',
        field: 'url',
        rawKey: 'ver',
        rawValue: '1',
        message:
          `已将旧版 v1 链接迁移为当前 v${CURRENT_STATE_VERSION} 格式（成功迁移 ${migratedCount} 个值）；` +
          '无法映射的项已在下方逐条列出，地址栏也已替换为清理后的新链接。',
      }),
    );

    const state: PageState = {
      ...createDefaultState(),
      ...stripUndefined(migrated.draft),
      version: CURRENT_STATE_VERSION,
    };
    return finalize(state, notices, migrated.report, rawSearch);
  }

  // ---- 当前版 v2：严格校验 ----------------------------------------------
  const state = createDefaultState();

  const query = params.get('q');
  if (query !== null) state.query = normalizeQuery(query);

  const statusResult = parseEnumList(params.get('status'), STATUS_ORDER, isStatusCode);
  state.statuses = statusResult.values;
  for (const token of statusResult.rejected) {
    notices.push(
      invalidItemNotice(
        'statuses',
        'status',
        token,
        `筛选状态 status 中的 “${token}” 不是合法状态（支持：${STATUS_ORDER.join(' / ')}），该项已忽略。`,
      ),
    );
  }

  const priorityResult = parseEnumList(params.get('pri'), PRIORITY_ORDER, isPriorityCode);
  state.priorities = priorityResult.values;
  for (const token of priorityResult.rejected) {
    notices.push(
      invalidItemNotice(
        'priorities',
        'pri',
        token,
        `优先级 pri 中的 “${token}” 不是合法值（支持：${PRIORITY_ORDER.join(' / ')}），该项已忽略。`,
      ),
    );
  }

  const categoryResult = parseEnumList(params.get('cat'), CATEGORY_ORDER, isCategoryCode);
  state.categories = categoryResult.values;
  for (const token of categoryResult.rejected) {
    notices.push(
      invalidItemNotice(
        'categories',
        'cat',
        token,
        `分类 cat 中的 “${token}” 不是合法分类（支持：${CATEGORY_ORDER.join(' / ')}），该项已忽略。`,
      ),
    );
  }

  const sortRaw = params.get('sort');
  if (sortRaw !== null && sortRaw.trim() !== '') {
    const token = sortRaw.trim();
    if (isSortKey(token)) {
      state.sortKey = token;
    } else {
      notices.push(
        invalidItemNotice(
          'sortKey',
          'sort',
          token,
          `排序字段 sort=${token} 不受支持（支持：${['created_at', 'updated_at', 'priority', 'id', 'title'].join(' / ')}），已回退为创建时间。`,
        ),
      );
    }
  }

  const dirRaw = params.get('dir');
  if (dirRaw !== null && dirRaw.trim() !== '') {
    const token = dirRaw.trim();
    if (isSortDir(token)) {
      state.sortDir = token;
    } else {
      notices.push(
        invalidItemNotice(
          'sortDir',
          'dir',
          token,
          `排序方向 dir=${token} 非法（仅支持 asc / desc），已回退为默认方向。`,
        ),
      );
    }
  }

  const openRaw = params.get('open');
  if (openRaw !== null && openRaw.trim() !== '') {
    const ids: string[] = [];
    const seen = new Set<string>();
    for (const fragment of openRaw.split(',')) {
      const token = fragment.trim();
      if (token === '') continue;
      if (!TICKET_ID_PATTERN.test(token)) {
        notices.push(
          invalidItemNotice(
            'expandedIds',
            'open',
            token,
            `展开项 open=${token} 格式非法（应为 T-1001 形式），该项已忽略。`,
          ),
        );
        continue;
      }
      if (options.knownTicketIds && !options.knownTicketIds.has(token)) {
        notices.push(
          invalidItemNotice(
            'expandedIds',
            'open',
            token,
            `展开工单 ${token} 不存在于当前数据中，该项已忽略。`,
          ),
        );
        continue;
      }
      if (!seen.has(token)) {
        seen.add(token);
        ids.push(token);
      }
    }
    state.expandedIds = ids.sort();
  }

  for (const key of params.keys()) {
    if (!(V2_KEYS as readonly string[]).includes(key)) {
      notices.push(
        makeNotice({
          kind: 'unknown-param',
          field: 'url',
          rawKey: key,
          rawValue: params.get(key) ?? '',
          message: `未知参数 “${key}” 不属于当前链接协议，已忽略。`,
        }),
      );
    }
  }

  return finalize(state, notices, null, rawSearch);
}

function stripUndefined<T extends object>(draft: T): Partial<T> {
  return Object.fromEntries(Object.entries(draft).filter(([, value]) => value !== undefined)) as Partial<T>;
}

function finalize(
  state: PageState,
  notices: UrlNotice[],
  migration: ParseResult['migration'],
  rawSearch: string,
): ParseResult {
  const canonicalSearch = serializeState(state);
  return {
    state,
    notices,
    migration,
    canonicalSearch,
    needsNormalization: rawSearch !== canonicalSearch,
  };
}

/** 把规范状态序列化为稳定的 v2 query（始终带 `v=2`，默认值省略）。 */
export function serializeState(state: PageState): string {
  const params = new URLSearchParams();
  params.set('v', String(CURRENT_STATE_VERSION));
  if (state.query) params.set('q', state.query);
  if (state.statuses.length > 0) params.set('status', state.statuses.join(','));
  if (state.priorities.length > 0) params.set('pri', state.priorities.join(','));
  if (state.categories.length > 0) params.set('cat', state.categories.join(','));
  if (state.sortKey !== 'created_at') params.set('sort', state.sortKey);
  if (state.sortDir !== 'desc') params.set('dir', state.sortDir);
  if (state.expandedIds.length > 0) {
    params.set('open', [...state.expandedIds].sort().join(','));
  }
  return `?${params.toString()}`;
}

/** 生成可分享的完整链接（基于当前页面 origin/pathname）。 */
export function buildShareUrl(state: PageState, loc: Pick<Location, 'origin' | 'pathname'> = window.location): string {
  return `${loc.origin}${loc.pathname}${serializeState(state)}`;
}
