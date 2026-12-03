import { describe, expect, it } from 'vitest';
import { createLongDocument, FIRST_NODE_ID } from './document-data';
import {
  applyHierarchyAction,
  buildOutlineView,
  evaluateDrop,
  expandPath,
  locateNode,
  moveNode,
} from './outline-model';
import { headingLevelForDepth, type OutlineNode } from './types';

function node(id: string, title: string, children: OutlineNode[] = []): OutlineNode {
  return { id, title, paragraphs: ['段落'], children };
}

const fixture: OutlineNode[] = [
  node('chapter-a', '第一章 基础', [
    node('section-a1', '1.1 入口', [node('anchor-result', '搜索锚点：琥珀航线')]),
    node('section-a2', '1.2 出口'),
  ]),
  node('chapter-b', '第二章 同步', [node('section-b1', '2.1 滚动')]),
];

describe('outline view and search restoration', () => {
  it('shows expanded branches and filters to matching ancestor paths', () => {
    const expanded = new Set(['chapter-a', 'section-a1']);
    const full = buildOutlineView(fixture, expanded, '');
    expect(full.rows.map((row) => row.id)).toEqual([
      'chapter-a',
      'section-a1',
      'anchor-result',
      'section-a2',
      'chapter-b',
    ]);

    const filtered = buildOutlineView(fixture, new Set(), '琥珀航线');
    expect(filtered.matchCount).toBe(1);
    expect(filtered.rows.map((row) => row.id)).toEqual(['chapter-a', 'section-a1', 'anchor-result']);
    expect(filtered.rows.at(-1)?.matched).toBe(true);
    expect(filtered.rows.at(-1)?.depth).toBe(2);
  });

  it('keeps the clicked result reachable after clearing the query', () => {
    const activeId = 'anchor-result';
    const expandedAfterSelection = expandPath(new Set(), activeId, fixture);
    const restored = buildOutlineView(fixture, expandedAfterSelection, '');
    const row = restored.rows.find((candidate) => candidate.id === activeId);

    expect(row).toBeDefined();
    expect(row?.depth).toBe(2);
    expect(headingLevelForDepth(row?.depth ?? 0)).toBe(3);
    expect(restored.rows.some((candidate) => candidate.id === 'section-a1' && candidate.expanded)).toBe(true);
  });

  it('generates a long stable document with all heading levels', () => {
    const document = createLongDocument();
    const first = locateNode(document, FIRST_NODE_ID);
    expect(first?.node.title).toContain('第 1 章');

    let count = 0;
    let maxDepth = 0;
    const walk = (nodes: OutlineNode[], depth: number): void => {
      for (const item of nodes) {
        count += 1;
        maxDepth = Math.max(maxDepth, depth);
        walk(item.children, depth + 1);
      }
    };
    walk(document, 0);
    expect(count).toBeGreaterThan(1000);
    expect(maxDepth).toBe(5);
  });
});

describe('drag hierarchy and body heading levels', () => {
  it('moves a cross-level subtree inside a deeper target and shifts every level', () => {
    const roots: OutlineNode[] = [
      node('dragged-root', '拖动的顶级标题', [node('dragged-child', '拖动节点的子标题')]),
      node('shallow-parent', '浅层父级', [node('deep-target', '深层目标', [node('deep-child', '目标子级')])]),
    ];

    const plan = evaluateDrop(roots, 'dragged-root', 'deep-target', 'inside');
    expect(plan?.valid).toBe(true);
    expect(plan?.newDepth).toBe(2);

    const next = moveNode(roots, 'dragged-root', 'deep-target', 'inside');
    expect(next).not.toBeNull();

    const movedRoot = locateNode(next!, 'dragged-root');
    const movedChild = locateNode(next!, 'dragged-child');
    const target = locateNode(next!, 'deep-target');

    expect(movedRoot?.depth).toBe(2);
    expect(headingLevelForDepth(movedRoot!.depth)).toBe(3);
    expect(movedChild?.depth).toBe(3);
    expect(headingLevelForDepth(movedChild!.depth)).toBe(4);
    expect(target?.node.children.map((child) => child.id)).toContain('dragged-root');
  });

  it('inserts before a target as its sibling and adopts the target depth', () => {
    const roots: OutlineNode[] = [
      node('dragged-root', '原顶级', [node('dragged-child', '原子级')]),
      node('parent', '父节点', [node('target', '目标行')]),
    ];

    const next = moveNode(roots, 'dragged-root', 'target', 'before');
    const moved = locateNode(next!, 'dragged-root');
    expect(moved?.parent?.id).toBe('parent');
    expect(moved?.depth).toBe(1);
    expect(headingLevelForDepth(moved!.depth)).toBe(2);
    expect(locateNode(next!, 'dragged-child')?.depth).toBe(2);
    expect(moved?.siblings.map((item) => item.id)).toEqual(['dragged-root', 'target']);
  });

  it('rejects drops that create a cycle or exceed h6', () => {
    const cyclic = moveNode(fixture, 'chapter-a', 'section-a1', 'inside');
    expect(cyclic).toBeNull();
    expect(evaluateDrop(fixture, 'chapter-a', 'section-a1', 'inside')?.valid).toBe(false);

    const deepChain: OutlineNode[] = [
      node('d0', 'H1', [node('d1', 'H2', [node('d2', 'H3', [node('d3', 'H4', [node('d4', 'H5', [node('d5', 'H6')])])])])]),
    ];
    const tallDrag = node('tall-drag', '带后代的拖动节点', [node('tall-child', '后代')]);
    const roots = [...deepChain, tallDrag];
    const plan = evaluateDrop(roots, 'tall-drag', 'd5', 'inside');
    expect(plan?.valid).toBe(false);
    expect(plan?.reason).toContain('6 级');
  });

  it('supports keyboard indent, outdent and sibling reorder', () => {
    const roots = [
      node('parent', '父级', [node('first', '第一个'), node('second', '第二个')]),
    ];

    const indented = applyHierarchyAction(roots, 'second', 'indent');
    expect(locateNode(indented!, 'second')?.parent?.id).toBe('first');
    expect(locateNode(indented!, 'second')?.depth).toBe(2);

    const outdented = applyHierarchyAction(indented!, 'second', 'outdent');
    expect(locateNode(outdented!, 'second')?.parent?.id).toBe('parent');
    expect(locateNode(outdented!, 'second')?.depth).toBe(1);

    const movedUp = applyHierarchyAction(roots, 'second', 'moveUp');
    expect(locateNode(movedUp!, 'second')?.siblings.map((item) => item.id)).toEqual([
      'second',
      'first',
    ]);

    expect(applyHierarchyAction(roots, 'first', 'moveUp')).toBeNull();
  });
});
