export interface OutlineNode {
  id: string;
  title: string;
  paragraphs: string[];
  children: OutlineNode[];
}

export type DropPosition = 'before' | 'after' | 'inside';

export type HierarchyAction = 'indent' | 'outdent' | 'moveUp' | 'moveDown';

export interface OutlineRow {
  id: string;
  node: OutlineNode;
  depth: number;
  parentId: string | null;
  hasChildren: boolean;
  expanded: boolean;
  matched: boolean;
}

export interface OutlineView {
  rows: OutlineRow[];
  totalCount: number;
  matchCount: number;
}

export interface DropPlan {
  dragId: string;
  targetId: string;
  position: DropPosition;
  valid: boolean;
  reason?: string;
  newDepth: number;
}

export interface LocatedNode {
  node: OutlineNode;
  parent: OutlineNode | null;
  siblings: OutlineNode[];
  index: number;
  depth: number;
}

export const MAX_HEADING_LEVEL = 6;
export const MAX_TREE_DEPTH = MAX_HEADING_LEVEL - 1;

export function headingLevelForDepth(depth: number): number {
  return Math.min(MAX_HEADING_LEVEL, depth + 1);
}
