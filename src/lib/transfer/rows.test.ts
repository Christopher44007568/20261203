import { describe, expect, it } from 'vitest';
import { generateDataset } from '../data/dataset';
import type { Group, Project } from '../types';
import {
  buildRows,
  clampIndex,
  computeWindow,
  rangeIdsBetween,
  scrollToRow,
} from './rows';

const groups: Group[] = [
  { id: 'g1', name: '架构组', color: '#000', order: 0 },
  { id: 'g2', name: '数据组', color: '#111', order: 1 },
];

const projects: Project[] = [
  { id: 'p1', code: 'G1-0002', name: '订单重构', groupId: 'g1', owner: '张三', priority: 'P0', updatedAt: '2026-10-01', progress: 10, tags: ['核心'] },
  { id: 'p2', code: 'G1-0001', name: '支付网关', groupId: 'g1', owner: '李四', priority: 'P1', updatedAt: '2026-10-02', progress: 20, tags: ['稳定性'] },
  { id: 'p3', code: 'G2-0001', name: '实时数仓', groupId: 'g2', owner: '王五', priority: 'P2', updatedAt: '2026-10-03', progress: 30, tags: ['数据'] },
];

describe('buildRows grouping', () => {
  it('orders groups and sorts items by code with cumulative offsets', () => {
    const built = buildRows({ groups, projects, query: '', collapsed: new Set() });
    expect(built.rows.map((row) => row.kind)).toEqual(['group', 'item', 'item', 'group', 'item']);
    const itemRows = built.rows.filter((row) => row.kind === 'item');
    expect(itemRows.map((row) => row.id)).toEqual(['p2', 'p1', 'p3']);
    expect(built.itemIds).toEqual(['p2', 'p1', 'p3']);

    expect(built.offsets).toHaveLength(built.rows.length + 1);
    expect(built.offsets[built.rows.length]).toBe(built.totalHeight);
    for (let i = 0; i < built.rows.length; i += 1) {
      expect(built.offsets[i + 1]! - built.offsets[i]!).toBe(built.rows[i]!.height);
    }
    expect(built.rows[0]!.top).toBe(0);
    expect(built.rows[1]!.top).toBe(38);
  });

  it('collapsed groups render only the header but keep counts', () => {
    const built = buildRows({ groups, projects, query: '', collapsed: new Set(['g1']) });
    expect(built.rows.filter((row) => row.kind === 'item')).toHaveLength(1);
    const firstGroup = built.rows[0];
    expect(firstGroup.kind).toBe('group');
    if (firstGroup.kind !== 'group') throw new Error('expected group row');
    expect(firstGroup.collapsed).toBe(true);
    expect(firstGroup.count).toBe(2);
  });

  it('searches across name/code/owner/tags and group name', () => {
    const byName = buildRows({ groups, projects, query: '订单', collapsed: new Set() });
    expect(byName.itemIds).toEqual(['p1']);

    const byCode = buildRows({ groups, projects, query: 'g2-0001', collapsed: new Set() });
    expect(byCode.itemIds).toEqual(['p3']);

    const byOwner = buildRows({ groups, projects, query: '李四', collapsed: new Set() });
    expect(byOwner.itemIds).toEqual(['p2']);

    const byTag = buildRows({ groups, projects, query: '数据', collapsed: new Set() });
    expect(byTag.itemIds).toEqual(['p3']);

    // Matching a group name reveals every item in that group even if collapsed.
    const byGroup = buildRows({ groups, projects, query: '架构', collapsed: new Set(['g1']) });
    expect(byGroup.itemIds).toEqual(['p2', 'p1']);
  });

  it('omits groups with no visible projects', () => {
    const built = buildRows({ groups, projects, query: '不存在的关键词xyz', collapsed: new Set() });
    expect(built.rows).toHaveLength(0);
    expect(built.totalHeight).toBe(0);
  });
});

describe('computeWindow virtualization', () => {
  const built = buildRows({
    groups: generateDataset(1, 500).groups,
    projects: generateDataset(1, 500).projects,
    query: '',
    collapsed: new Set(),
  });

  it('returns a window that covers the viewport plus overscan', () => {
    const window = computeWindow(built.offsets, 1000, 600, 0);
    const rendered = built.rows.slice(window.start, window.end);
    const firstTop = rendered[0]!.top;
    const lastBottom = rendered[rendered.length - 1]!.top + rendered[rendered.length - 1]!.height;
    expect(firstTop).toBeLessThanOrEqual(1000);
    expect(lastBottom).toBeGreaterThanOrEqual(1600);
    expect(window.padTop).toBe(built.offsets[window.start]!);
  });

  it('matches a naive scan at random scroll positions', () => {
    for (const scrollTop of [0, 37, 500, 5000, built.totalHeight]) {
      const window = computeWindow(built.offsets, scrollTop, 640, 200);
      for (let i = 0; i < built.rows.length; i += 1) {
        const row = built.rows[i]!;
        const visible = row.top + row.height > scrollTop - 200 && row.top < scrollTop + 640 + 200;
        const inWindow = i >= window.start && i < window.end;
        expect(inWindow).toBe(visible);
      }
    }
  });

  it('scrollToRow aligns and clamps', () => {
    expect(scrollToRow(built.offsets, built.totalHeight, 0, 5000, 640)).toBe(0);
    const lastIndex = built.rows.length - 1;
    const target = scrollToRow(built.offsets, built.totalHeight, lastIndex, 0, 640);
    expect(target).toBeGreaterThan(0);
    expect(target).toBeLessThanOrEqual(built.totalHeight - 640 + 1);
  });

  it('clampIndex and rangeIdsBetween helpers', () => {
    expect(clampIndex(9, 3)).toBe(2);
    expect(clampIndex(-5, 3)).toBe(0);
    expect(clampIndex(0, 0)).toBe(-1);
    expect(rangeIdsBetween(['a', 'b', 'c', 'd'], 'd', 'b')).toEqual(['b', 'c', 'd']);
    expect(rangeIdsBetween(['a', 'b'], 'nope', 'b')).toEqual(['b']);
  });
});

describe('large dataset performance', () => {
  it('builds rows and windows for 12,000 projects quickly', () => {
    const dataset = generateDataset();
    const start = performance.now();
    const built = buildRows({ groups: dataset.groups, projects: dataset.projects, query: '', collapsed: new Set() });
    const window = computeWindow(built.offsets, 40000, 800);
    const elapsed = performance.now() - start;
    expect(built.itemIds).toHaveLength(12000);
    expect(window.end - window.start).toBeLessThan(60);
    expect(elapsed).toBeLessThan(250);
  });

  it('filtered search over 12k stays fast', () => {
    const dataset = generateDataset();
    const start = performance.now();
    const built = buildRows({ groups: dataset.groups, projects: dataset.projects, query: '支付', collapsed: new Set() });
    const elapsed = performance.now() - start;
    expect(built.itemIds.length).toBeGreaterThan(0);
    expect(elapsed).toBeLessThan(200);
  });
});
