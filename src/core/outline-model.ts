import {
  MAX_TREE_DEPTH,
  type DropPosition,
  type DropPlan,
  type HierarchyAction,
  type LocatedNode,
  type OutlineNode,
  type OutlineRow,
  type OutlineView,
} from './types';

export interface FlatHeading {
  id: string;
  title: string;
  depth: number;
  parentId: string | null;
  node: OutlineNode;
}

export function countNodes(nodes: OutlineNode[]): number {
  return nodes.reduce((total, node) => total + 1 + countNodes(node.children), 0);
}

export function flattenTree(
  nodes: OutlineNode[],
  depth = 0,
  parentId: string | null = null,
  result: FlatHeading[] = [],
): FlatHeading[] {
  for (const node of nodes) {
    result.push({ id: node.id, title: node.title, depth, parentId, node });
    flattenTree(node.children, depth + 1, node.id, result);
  }
  return result;
}

export function locateNode(
  nodes: OutlineNode[],
  id: string,
  parent: OutlineNode | null = null,
  siblings: OutlineNode[] = nodes,
  depth = 0,
): LocatedNode | null {
  for (let index = 0; index < nodes.length; index += 1) {
    const node = nodes[index];
    if (node.id === id) {
      return { node, parent, siblings, index, depth };
    }
    const found = locateNode(node.children, id, node, node.children, depth + 1);
    if (found) return found;
  }
  return null;
}

export function findPath(nodes: OutlineNode[], id: string): OutlineNode[] | null {
  for (const node of nodes) {
    if (node.id === id) return [node];
    const childPath = findPath(node.children, id);
    if (childPath) return [node, ...childPath];
  }
  return null;
}

export function expandPath(expandedIds: ReadonlySet<string>, id: string, roots: OutlineNode[]): Set<string> {
  const next = new Set(expandedIds);
  const path = findPath(roots, id);
  if (path) {
    path.slice(0, -1).forEach((node) => next.add(node.id));
  }
  return next;
}

export function collectParentIds(nodes: OutlineNode[]): Set<string> {
  const ids = new Set<string>();
  const visit = (items: OutlineNode[]): void => {
    for (const node of items) {
      if (node.children.length > 0) {
        ids.add(node.id);
        visit(node.children);
      }
    }
  };
  visit(nodes);
  return ids;
}

export function collectDescendantIds(node: OutlineNode): Set<string> {
  const ids = new Set<string>();
  const visit = (children: OutlineNode[]): void => {
    for (const child of children) {
      ids.add(child.id);
      visit(child.children);
    }
  };
  visit(node.children);
  return ids;
}

export function subtreeHeight(node: OutlineNode): number {
  if (node.children.length === 0) return 0;
  return 1 + Math.max(...node.children.map((child) => subtreeHeight(child)));
}

function cloneNodes(nodes: OutlineNode[]): OutlineNode[] {
  return nodes.map((node) => ({
    ...node,
    paragraphs: [...node.paragraphs],
    children: cloneNodes(node.children),
  }));
}

export function buildOutlineView(
  roots: OutlineNode[],
  expandedIds: ReadonlySet<string>,
  query: string,
): OutlineView {
  const totalCount = countNodes(roots);
  const normalizedQuery = query.trim().toLocaleLowerCase('zh-CN');

  if (!normalizedQuery) {
    const rows: OutlineRow[] = [];
    const visit = (nodes: OutlineNode[], depth: number, parentId: string | null): void => {
      for (const node of nodes) {
        const hasChildren = node.children.length > 0;
        const expanded = hasChildren && expandedIds.has(node.id);
        rows.push({
          id: node.id,
          node,
          depth,
          parentId,
          hasChildren,
          expanded,
          matched: false,
        });
        if (expanded) visit(node.children, depth + 1, node.id);
      }
    };
    visit(roots, 0, null);
    return { rows, totalCount, matchCount: 0 };
  }

  const allHeadings = flattenTree(roots);
  const headingById = new Map(allHeadings.map((heading) => [heading.id, heading]));
  const matches = allHeadings.filter((heading) =>
    heading.title.toLocaleLowerCase('zh-CN').includes(normalizedQuery),
  );
  const matchIds = new Set(matches.map((heading) => heading.id));
  const visibleIds = new Set<string>();

  for (const match of matches) {
    let currentId: string | null = match.id;
    while (currentId) {
      visibleIds.add(currentId);
      currentId = headingById.get(currentId)?.parentId ?? null;
    }
  }

  const rows: OutlineRow[] = [];
  const visitFiltered = (nodes: OutlineNode[], depth: number, parentId: string | null): void => {
    for (const node of nodes) {
      if (!visibleIds.has(node.id)) continue;
      rows.push({
        id: node.id,
        node,
        depth,
        parentId,
        hasChildren: node.children.length > 0,
        expanded: false,
        matched: matchIds.has(node.id),
      });
      visitFiltered(node.children, depth + 1, node.id);
    }
  };
  visitFiltered(roots, 0, null);

  rows.forEach((row, index) => {
    row.expanded =
      row.hasChildren && index + 1 < rows.length && rows[index + 1].depth > row.depth;
  });

  return { rows, totalCount, matchCount: matches.length };
}

export function evaluateDrop(
  roots: OutlineNode[],
  dragId: string,
  targetId: string,
  position: DropPosition,
): DropPlan | null {
  const drag = locateNode(roots, dragId);
  const target = locateNode(roots, targetId);
  if (!drag || !target) return null;

  const newDepth = position === 'inside' ? target.depth + 1 : target.depth;
  const basePlan: DropPlan = { dragId, targetId, position, valid: false, newDepth };

  if (dragId === targetId) {
    return { ...basePlan, reason: '不能把标题放到自身位置' };
  }

  if (collectDescendantIds(drag.node).has(targetId)) {
    return { ...basePlan, reason: '不能把标题拖入它自己的后代' };
  }

  if (newDepth + subtreeHeight(drag.node) > MAX_TREE_DEPTH) {
    return { ...basePlan, reason: `最多支持 ${MAX_TREE_DEPTH + 1} 级标题` };
  }

  return { ...basePlan, valid: true };
}

export function moveNode(
  roots: OutlineNode[],
  dragId: string,
  targetId: string,
  position: DropPosition,
): OutlineNode[] | null {
  const plan = evaluateDrop(roots, dragId, targetId, position);
  if (!plan?.valid) return null;

  const tree = cloneNodes(roots);
  const source = locateNode(tree, dragId);
  if (!source) return null;
  source.siblings.splice(source.index, 1);

  if (position === 'inside') {
    const target = locateNode(tree, targetId);
    if (!target) return null;
    target.node.children.push(source.node);
    return tree;
  }

  const target = locateNode(tree, targetId);
  if (!target) return null;
  const targetIndex = target.siblings.indexOf(target.node);
  const insertionIndex = position === 'before' ? targetIndex : targetIndex + 1;
  target.siblings.splice(insertionIndex, 0, source.node);
  return tree;
}

export function applyHierarchyAction(
  roots: OutlineNode[],
  id: string,
  action: HierarchyAction,
): OutlineNode[] | null {
  const located = locateNode(roots, id);
  if (!located) return null;

  if (action === 'indent') {
    const previous = located.siblings[located.index - 1];
    return previous ? moveNode(roots, id, previous.id, 'inside') : null;
  }

  if (action === 'outdent') {
    return located.parent ? moveNode(roots, id, located.parent.id, 'after') : null;
  }

  if (action === 'moveUp') {
    const previous = located.siblings[located.index - 1];
    return previous ? moveNode(roots, id, previous.id, 'before') : null;
  }

  const next = located.siblings[located.index + 1];
  return next ? moveNode(roots, id, next.id, 'after') : null;
}
