import { describe, expect, it } from 'vitest';
import { CommandIndex, parseScopedQuery } from './command-index';
import {
  type CommandEntry,
  type PaletteContext,
  type PaletteDocument,
  type RecentRecord,
} from './model';

const context: PaletteContext = {
  documents: [],
  activeDocumentId: undefined,
  canUndo: false,
  canRedo: false,
  sidebarVisible: true,
  focusMode: false,
  sortMode: 'updated',
  selectedCount: 0,
};

const documents: PaletteDocument[] = [
  {
    id: 'brief',
    title: '产品简报：Atlas 编辑器',
    subtitle: '目标与优先级',
    aliases: ['prd', '产品简报'],
    keywords: ['路线图'],
    body: 'editor roadmap navigation',
  },
  {
    id: 'api',
    title: 'API 草案：文档同步',
    subtitle: '增量同步协议',
    aliases: ['sync', '接口'],
    keywords: ['冲突', '离线'],
  },
];

const commands: CommandEntry[] = [
  {
    kind: 'command',
    id: 'command:new',
    title: '新建文档',
    subtitle: '创建空白文档',
    aliases: ['new', '新建'],
    keywords: ['create'],
    scope: 'documents',
    preview: { summary: '创建文档', effects: ['切换到新文档'] },
    run: () => ({ message: 'created', tone: 'success' }),
  },
  {
    kind: 'command',
    id: 'command:toggle',
    title: '切换侧边栏',
    subtitle: '调整布局',
    aliases: ['sidebar', '侧栏'],
    keywords: ['layout'],
    scope: 'view',
    preview: { summary: '切换侧栏', effects: ['改变布局'] },
    run: () => ({ message: 'toggled', tone: 'success' }),
  },
  {
    kind: 'command',
    id: 'command:undo',
    title: '撤销上一次变更',
    subtitle: '回退修改',
    aliases: ['undo', '撤销'],
    keywords: ['history'],
    scope: 'history',
    availability: (current) => ({
      available: current.canUndo,
      reason: current.canUndo ? undefined : '没有可撤销的变更',
    }),
    preview: { summary: '回退修改', effects: ['恢复上一个状态'] },
    run: () => ({ message: 'undone', tone: 'info' }),
  },
  {
    kind: 'command',
    id: 'command:focus',
    title: '重置专注布局',
    subtitle: '仅在专注模式中使用',
    aliases: ['reset focus'],
    keywords: ['layout'],
    scope: 'view',
    hiddenWhenUnavailable: true,
    availability: (current) => ({
      available: current.focusMode,
      reason: '仅在专注模式中可执行',
    }),
    preview: { summary: '恢复布局', effects: ['显示侧栏'] },
    run: () => ({ message: 'reset', tone: 'success' }),
  },
];

const recents: RecentRecord[] = [
  { itemId: 'document:api', at: 10 },
  { itemId: 'document:brief', at: 9 },
  { itemId: 'command:toggle', at: 8 },
];

function createIndex(recentRecords = recents) {
  return new CommandIndex({ commands, documents, recentRecords });
}

describe('parseScopedQuery', () => {
  it('parses supported scope prefixes and Chinese aliases', () => {
    expect(parseScopedQuery('@docs 简报')).toEqual({
      text: '简报',
      scope: 'documents',
      matchedToken: 'docs',
    });
    expect(parseScopedQuery('scope:history undo')).toMatchObject({
      text: 'undo',
      scope: 'history',
    });
    expect(parseScopedQuery('@文档 草稿')).toMatchObject({
      text: '草稿',
      scope: 'documents',
    });
  });

  it('leaves unknown prefixes in the search text', () => {
    expect(parseScopedQuery('@unknown value')).toEqual({
      text: '@unknown value',
    });
  });
});

describe('CommandIndex', () => {
  it('matches document titles, aliases, and keywords', () => {
    const index = createIndex();
    expect(index.search('产品简报', context).hits[0].entry.id).toBe('document:brief');
    expect(index.search('prd', context).hits[0]).toMatchObject({
      matchedOn: 'alias',
      entry: { id: 'document:brief' },
    });
    expect(index.search('离线', context).hits[0].entry.id).toBe('document:api');
  });

  it('filters by an explicit scope and a query prefix', () => {
    const index = createIndex();
    const history = index.search('', context, { scope: 'history' });
    expect(history.hits.map((hit) => hit.entry.id)).toEqual(['command:undo']);

    const scoped = index.search('@doc 产品', context);
    expect(scoped.scope).toBe('documents');
    expect(scoped.hits[0].entry.id).toBe('document:brief');
    expect(scoped.hits.every((hit) => hit.entry.scope === 'documents')).toBe(true);
  });

  it('reports unavailable commands with an explanation', () => {
    const index = createIndex();
    const undo = index.search('undo', context).hits[0];
    expect(undo.availability).toEqual({
      available: false,
      reason: '没有可撤销的变更',
    });
  });

  it('hides command-scope unavailable items unless revealed', () => {
    const index = createIndex();
    const hidden = index.search('reset focus', context);
    expect(hidden.hits).toHaveLength(0);
    expect(hidden.hiddenCount).toBe(1);

    const revealed = index.search('reset focus', context, { revealHidden: true });
    expect(revealed.hits[0].availability.reason).toBe('仅在专注模式中可执行');
    expect(revealed.hits[0].availability.available).toBe(false);
  });

  it('orders recent records first for an empty query', () => {
    const index = createIndex();
    const result = index.search('', context);
    expect(result.hits[0].entry.id).toBe('document:api');
    expect(result.hits[0].matchedOn).toBe('recent');
    expect(result.hits[1].entry.id).toBe('document:brief');
  });

  it('increments a revision for every search snapshot', () => {
    const index = createIndex();
    const first = index.search('brief', context);
    const second = index.search('brief', context);
    expect(second.revision).toBeGreaterThan(first.revision);
  });
});
