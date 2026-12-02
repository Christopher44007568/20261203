import { describe, expect, it } from 'vitest';
import { createArchiveDataset, DEFAULT_DATASET_OPTIONS } from './generateData';
import {
  buildFilteredView,
  computeView,
  getDefaultExpanded,
  highlightSegments,
  moveCursor,
  resolveArrowLeft,
  resolveArrowRight,
  resolveFocusMigration,
} from './logic';

describe('档案数据生成', () => {
  it('小规模数据集层级与计数正确且 id 唯一', () => {
    const dataset = createArchiveDataset({ volumeCount: 3, casesPerVolume: 4, docsPerCase: 5, seed: 1 });
    expect(dataset.totals).toEqual({ volume: 3, case: 12, document: 60 });
    expect(dataset.totalNodes).toBe(75);
    expect(dataset.index.size).toBe(75);
    expect(dataset.roots).toHaveLength(3);
    expect(dataset.roots[0].children).toHaveLength(4);
    expect(dataset.roots[0].children![0].children).toHaveLength(5);

    const ids = new Set<string>();
    for (const record of dataset.index.values()) {
      expect(ids.has(record.node.id)).toBe(false);
      ids.add(record.node.id);
      expect(record.searchText.length).toBeGreaterThan(0);
    }

    const doc = dataset.index.get('doc-0001-001-001')!;
    expect(doc.parentId).toBe('case-0001-001');
    expect(doc.depth).toBe(2);
    expect(doc.ancestorTitles).toHaveLength(2);
  });

  it('默认规模约十万节点（120×42×19）', () => {
    const dataset = createArchiveDataset(DEFAULT_DATASET_OPTIONS);
    expect(dataset.totalNodes).toBe(100_920);
    expect(dataset.totals.volume).toBe(120);
    expect(dataset.totals.case).toBe(5_040);
    expect(dataset.totals.document).toBe(95_760);
  });
});

describe('关键字过滤与祖先路径', () => {
  const dataset = createArchiveDataset(DEFAULT_DATASET_OPTIONS);

  it('空查询按展开集合扁平化，默认展开三级首屏', () => {
    const expanded = getDefaultExpanded(dataset);
    const view = computeView(dataset, '', expanded);
    expect(view.isFiltering).toBe(false);
    // 120 卷宗 + 5040 案卷（全部卷宗展开）+ 首个案卷的 19 个文件
    expect(view.rows).toHaveLength(120 + 5_040 + 19);
    expect(view.rows[0].id).toBe('vol-0001');
    const firstDoc = view.rows.find((row) => row.id === 'doc-0001-001-001');
    expect(firstDoc).toBeTruthy();
    expect(firstDoc!.depth).toBe(2);
  });

  it('“龙井”命中特色专卷并保留完整祖先路径', () => {
    const view = computeView(dataset, '龙井', new Set());
    expect(view.isFiltering).toBe(true);
    // 1 卷宗 + 1 案卷 + 4 个特色文件自身命中
    expect(view.matchCount).toBe(6);
    expect(view.keptCount).toBe(6);
    expect(view.rows.map((row) => row.id)).toEqual([
      'vol-0001',
      'case-0001-001',
      'doc-0001-001-001',
      'doc-0001-001-002',
      'doc-0001-001-003',
      'doc-0001-001-004',
    ]);
    expect(view.rows[0].depth).toBe(0);
    expect(view.rows[0].expanded).toBe(true);
    expect(view.rows[1].depth).toBe(1);
    expect(view.rows[2].depth).toBe(2);
    // 祖先路径标题完整
    expect(view.rows[2].pathTitles[0]).toContain('龙井茶');
    expect(view.rows[2].pathTitles[1]).toContain('龙井茶');
    expect(view.rows[2].selfMatch).toBe(true);
    expect(view.rows[0].selfMatch).toBe(true);
  });

  it('多关键字空格分隔为 AND 关系', () => {
    const view = buildFilteredView(dataset, ['龙井', '技艺']);
    const matchedIds = view.rows.filter((row) => row.selfMatch).map((row) => row.id);
    expect(matchedIds).toEqual([
      'vol-0001',
      'case-0001-001',
      'doc-0001-001-002',
      'doc-0001-001-004',
    ]);
  });

  it('档号片段也可检索（大小写不敏感）', () => {
    const view = computeView(dataset, 'da-2023-jz-002-aj-003-wj-007', new Set());
    expect(view.matchCount).toBe(1);
    expect(view.rows.at(-1)?.id).toBe('doc-0002-003-007');
    // 路径保留：卷宗 + 案卷 + 文件
    expect(view.rows.map((row) => row.kind)).toEqual(['volume', 'case', 'document']);
  });

  it('无结果时行为空视图', () => {
    const view = computeView(dataset, '不存在的关键字xyz123', new Set());
    expect(view.rows).toHaveLength(0);
    expect(view.matchCount).toBe(0);
  });
});

describe('焦点迁移', () => {
  const dataset = createArchiveDataset(DEFAULT_DATASET_OPTIONS);
  const view = computeView(dataset, '龙井', new Set());

  it('焦点仍在可见行时不迁移', () => {
    expect(resolveFocusMigration('case-0001-001', view, dataset)).toBeNull();
  });

  it('焦点文件被隐藏时迁移到最近的可见祖先案卷', () => {
    // doc-0001-001-005 属于龙井案卷但自身不命中、不在保留路径中
    const migration = resolveFocusMigration('doc-0001-001-005', view, dataset);
    expect(migration).not.toBeNull();
    expect(migration!.reason).toBe('ancestor');
    expect(migration!.id).toBe('case-0001-001');
    expect(migration!.index).toBe(1);
    expect(migration!.hiddenFocusId).toBe('doc-0001-001-005');
  });

  it('焦点根卷宗被整体过滤时回退到首个可见行', () => {
    const migration = resolveFocusMigration('vol-0002', view, dataset);
    expect(migration!.reason).toBe('first');
    expect(migration!.id).toBe('vol-0001');
    expect(migration!.index).toBe(0);
  });

  it('空视图返回 none', () => {
    const empty = computeView(dataset, 'zzzz-no-match', new Set());
    const migration = resolveFocusMigration('vol-0001', empty, dataset);
    expect(migration?.reason).toBe('none');
    expect(migration?.id).toBe('');
  });
});

describe('键盘导航纯函数', () => {
  const dataset = createArchiveDataset({ volumeCount: 2, casesPerVolume: 2, docsPerCase: 3, seed: 7 });
  const expanded = getDefaultExpanded(dataset);
  const view = computeView(dataset, '', expanded);
  const rows = view.rows;

  it('上下移动在边界处钳制', () => {
    expect(moveCursor(rows, rows[0].id, -1)).toBe(0);
    expect(moveCursor(rows, rows[0].id, 1)).toBe(1);
    const last = rows[rows.length - 1];
    expect(moveCursor(rows, last.id, 1)).toBe(rows.length - 1);
  });

  it('ArrowRight 先展开折叠分支，再进入第一个子行', () => {
    const collapsedVolume = rows.find((row) => row.kind === 'volume' && !row.expanded);
    // 默认全部卷宗展开，这里构造一个折叠行
    const fakeCollapsed = { ...rows[0], expanded: false };
    expect(resolveArrowRight(fakeCollapsed, rows)).toEqual({ expandId: fakeCollapsed.id });

    const openVolume = rows[0];
    expect(openVolume.expanded).toBe(true);
    const right = resolveArrowRight(openVolume, rows);
    expect(right.focusId).toBe(rows[1].id);
    expect(collapsedVolume).toBeUndefined();
  });

  it('ArrowLeft 先折叠展开分支，再次回到父行', () => {
    const openCase = rows.find((row) => row.kind === 'case' && row.expanded)!;
    expect(resolveArrowLeft(openCase, rows)).toEqual({ collapseId: openCase.id });

    const docRow = rows.find((row) => row.kind === 'document')!;
    const left = resolveArrowLeft(docRow, rows);
    expect(left.focusId).toBe(openCase.id);
  });

  it('叶子节点右键无动作', () => {
    const docRow = rows.find((row) => row.kind === 'document')!;
    expect(resolveArrowRight(docRow, rows)).toEqual({});
  });
});

describe('关键字高亮分段', () => {
  it('按词条切分并标记命中片段', () => {
    const segments = highlightSegments('龙井茶采制技艺', ['龙井', '技艺']);
    const hits = segments.filter((segment) => segment.hit).map((segment) => segment.text);
    expect(hits).toEqual(['龙井', '技艺']);
    expect(segments.map((segment) => segment.text).join('')).toBe('龙井茶采制技艺');
  });

  it('无词条时返回整段', () => {
    expect(highlightSegments('普通标题', [])).toEqual([{ text: '普通标题', hit: false }]);
  });
});
