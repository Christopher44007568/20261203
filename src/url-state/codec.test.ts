import { describe, expect, it } from 'vitest';
import { parseUrl, serializeState } from './codec';
import { createDefaultState, toggleEnum } from './schema';
import type { PageState } from './types';

const KNOWN_IDS = new Set(['T-1001', 'T-1002', 'T-1003']);

describe('parseUrl - 默认与序列化', () => {
  it('空 URL 得到默认状态，并要求规范化为 ?v=2', () => {
    const result = parseUrl('');
    expect(result.state).toEqual(createDefaultState());
    expect(result.canonicalSearch).toBe('?v=2');
    expect(result.needsNormalization).toBe(true);
    expect(result.notices).toEqual([]);
  });

  it('规范 v2 链接无需规范化且无提示', () => {
    const state: PageState = {
      ...createDefaultState(),
      query: '发票',
      statuses: ['open', 'in_progress'],
      priorities: ['high'],
      categories: ['billing'],
      sortKey: 'title',
      sortDir: 'asc',
      expandedIds: ['T-1002', 'T-1001'],
    };
    const url = serializeState(state);
    expect(url).toContain('v=2');
    expect(url).toContain('q=%E5%8F%91%E7%A5%A8');
    expect(url).toContain('status=open%2Cin_progress');
    expect(url).toContain('open=T-1001%2CT-1002');
    const parsed = parseUrl(url, { knownTicketIds: KNOWN_IDS });
    expect(parsed.needsNormalization).toBe(false);
    expect(parsed.notices).toEqual([]);
    expect(parsed.state.query).toBe('发票');
    expect(parsed.state.statuses).toEqual(['open', 'in_progress']);
    expect(parsed.state.expandedIds).toEqual(['T-1001', 'T-1002']);
    expect(parsed.state.sortKey).toBe('title');
    expect(parsed.state.sortDir).toBe('asc');
  });

  it('状态往返序列化保持一致（集合无序语义）', () => {
    let state = createDefaultState();
    state = { ...state, statuses: toggleEnum(state.statuses, 'closed') };
    state = { ...state, statuses: toggleEnum(state.statuses, 'open') };
    state = { ...state, expandedIds: ['T-1003', 'T-1001'] };
    const once = parseUrl(serializeState(state), { knownTicketIds: KNOWN_IDS }).state;
    const twice = parseUrl(serializeState(once), { knownTicketIds: KNOWN_IDS }).state;
    expect(twice).toEqual(once);
  });
});

describe('parseUrl - 非法参数安全忽略并逐条提示', () => {
  it('枚举中混入非法值：合法项保留，非法项各自生成提示', () => {
    const result = parseUrl('?v=2&status=open,bogus,closed&pri=high,zzz&cat=billing,nope');
    expect(result.state.statuses).toEqual(['open', 'closed']);
    expect(result.state.priorities).toEqual(['high']);
    expect(result.state.categories).toEqual(['billing']);
    const invalidMessages = result.notices
      .filter((n) => n.kind === 'invalid-item')
      .map((n) => `${n.field}:${n.rawValue}`);
    expect(invalidMessages).toEqual([
      'statuses:bogus',
      'priorities:zzz',
      'categories:nope',
    ]);
    for (const notice of result.notices) {
      expect(notice.recoverable).toBe(true);
      expect(notice.message).toContain(notice.rawValue as string);
    }
  });

  it('非法排序字段与方向回退默认值并提示', () => {
    const result = parseUrl('?v=2&sort=hack&dir=sideways');
    expect(result.state.sortKey).toBe('created_at');
    expect(result.state.sortDir).toBe('desc');
    expect(result.notices.some((n) => n.field === 'sortKey' && n.rawValue === 'hack')).toBe(true);
    expect(result.notices.some((n) => n.field === 'sortDir' && n.rawValue === 'sideways')).toBe(true);
  });

  it('展开 ID 格式错误或不存在时逐项忽略', () => {
    const result = parseUrl('?v=2&open=T-1001,bad-id,T-9999,1002', {
      knownTicketIds: KNOWN_IDS,
    });
    expect(result.state.expandedIds).toEqual(['T-1001']);
    const rawValues = result.notices.filter((n) => n.field === 'expandedIds').map((n) => n.rawValue);
    expect(rawValues).toEqual(['bad-id', 'T-9999', '1002']);
  });

  it('未知查询参数生成 unknown-param 提示且不影响状态', () => {
    const result = parseUrl('?v=2&q=退款&utm_source=share&foo=bar');
    expect(result.state.query).toBe('退款');
    const unknownKeys = result.notices.filter((n) => n.kind === 'unknown-param').map((n) => n.rawKey);
    expect(unknownKeys).toEqual(['utm_source', 'foo']);
  });

  it('不支持的版本号给出提示并尽力按当前协议解析', () => {
    const result = parseUrl('?v=9&q=test');
    expect(result.state.query).toBe('test');
    expect(result.notices.some((n) => n.kind === 'unsupported-version' && n.rawValue === '9')).toBe(true);
  });

  it('重复枚举值去重且提示中不出现重复', () => {
    const result = parseUrl('?v=2&status=open,open,closed,closed');
    expect(result.state.statuses).toEqual(['open', 'closed']);
    expect(result.notices).toEqual([]);
  });
});

describe('parseUrl - v1 旧版迁移', () => {
  const legacyUrl =
    '?ver=1&kw=%E5%8F%91%E7%A5%A8&st=new,doing,bogus,done&pr=med,high&cat=pay,acc,xxx' +
    '&orderBy=time&order=descending&expanded=1001,1002,9999,abcd';

  it('完整旧版链接迁移到 v2 状态', () => {
    const result = parseUrl(legacyUrl, { knownTicketIds: KNOWN_IDS });
    expect(result.migration).not.toBeNull();
    expect(result.migration?.fromVersion).toBe(1);
    expect(result.migration?.toVersion).toBe(2);

    expect(result.state.version).toBe(2);
    expect(result.state.query).toBe('发票');
    // doing 不是合法 v1 状态码（正确码为 processing），应作为无效项
    expect(result.state.statuses).toEqual(['open', 'resolved']);
    expect(result.state.priorities).toEqual(['normal', 'high']);
    expect(result.state.categories).toEqual(['billing', 'account']);
    expect(result.state.sortKey).toBe('created_at');
    expect(result.state.sortDir).toBe('desc');
    // 1001 -> T-1001 合法；1002 -> T-1002 合法；9999 不存在；abcd 格式错
    expect(result.state.expandedIds).toEqual(['T-1001', 'T-1002']);

    // 迁移摘要提示存在
    expect(result.notices[0].kind).toBe('migration');
    expect(result.notices[0].id).toBe('migration:v1-to-v2');

    // 无效项必须逐条单独提示，而非静默丢弃
    const dropped = result.notices.filter((n) => n.kind === 'invalid-item');
    const droppedTokens = dropped.map((n) => `${n.rawKey}=${n.rawValue}`);
    expect(droppedTokens).toContain('st=doing');
    expect(droppedTokens).toContain('st=bogus');
    expect(droppedTokens).toContain('cat=xxx');
    expect(droppedTokens).toContain('expanded=9999');
    expect(droppedTokens).toContain('expanded=abcd');
    for (const notice of dropped) {
      expect(notice.message).toContain(notice.rawValue as string);
      expect(notice.recoverable).toBe(true);
    }

    // 规范化后的地址栏是干净的 v2 链接，且不再含旧键
    expect(result.canonicalSearch).toContain('v=2');
    expect(result.canonicalSearch).toContain('q=');
    expect(result.canonicalSearch).toContain('status=open%2Cresolved');
    expect(result.canonicalSearch).toContain('pri=normal%2Chigh');
    expect(result.canonicalSearch).toContain('open=T-1001%2CT-1002');
    expect(result.needsNormalization).toBe(true);
  });

  it('无版本标记但出现旧键时按 v1 迁移', () => {
    const result = parseUrl('?kw=退款&orderBy=prio&order=asc&expanded=1001', {
      knownTicketIds: KNOWN_IDS,
    });
    expect(result.migration?.fromVersion).toBe(1);
    expect(result.state.query).toBe('退款');
    expect(result.state.sortKey).toBe('priority');
    expect(result.state.sortDir).toBe('asc');
    expect(result.state.expandedIds).toEqual(['T-1001']);
  });

  it('旧版未知键也被逐条提示', () => {
    const result = parseUrl('?ver=1&kw=x&legacyFlag=1');
    expect(result.notices.some((n) => n.kind === 'unknown-param' && n.rawKey === 'legacyFlag')).toBe(true);
  });

  it('迁移报告记录每个字段的映射说明', () => {
    const result = parseUrl('?ver=1&st=processing&orderBy=title&expanded=1001', {
      knownTicketIds: KNOWN_IDS,
    });
    const keys = result.migration?.fields.map((f) => f.rawKey) ?? [];
    expect(keys).toEqual(['st', 'orderBy', 'expanded']);
    const stRecord = result.migration?.fields.find((f) => f.rawKey === 'st');
    expect(stRecord?.mappingNote).toContain('processing → in_progress');
  });
});
