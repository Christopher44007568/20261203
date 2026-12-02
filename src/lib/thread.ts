import type { CommentNode, FlatComment } from './types';

export interface RawComment {
  id: string;
  parentId: string | null;
  author: string;
  content: string;
  createdAt: number;
  unread?: boolean;
}

/**
 * 将扁平评论数组构建为有序树。输入顺序视为同一父级下的展示顺序。
 * 孤儿节点（父级缺失）会被挂载到根层级，避免数据丢失。
 */
export function buildTree(comments: RawComment[]): CommentNode[] {
  const map = new Map<string, CommentNode>();
  for (const raw of comments) {
    map.set(raw.id, {
      id: raw.id,
      parentId: raw.parentId,
      author: raw.author,
      content: raw.content,
      createdAt: raw.createdAt,
      unread: raw.unread ?? false,
      children: [],
    });
  }

  const roots: CommentNode[] = [];
  for (const node of map.values()) {
    const parent = node.parentId ? map.get(node.parentId) : undefined;
    if (parent) {
      parent.children.push(node);
    } else {
      roots.push(node);
    }
  }
  return roots;
}

export function findNode(roots: CommentNode[], id: string): CommentNode | undefined {
  for (const root of roots) {
    if (root.id === id) return root;
    const hit = findNode(root.children, id);
    if (hit) return hit;
  }
  return undefined;
}

export function getPath(roots: CommentNode[], id: string): CommentNode[] {
  const walk = (nodes: CommentNode[], trail: CommentNode[]): CommentNode[] | undefined => {
    for (const node of nodes) {
      const next = [...trail, node];
      if (node.id === id) return next;
      const hit = walk(node.children, next);
      if (hit) return hit;
    }
    return undefined;
  };
  return walk(roots, []) ?? [];
}

export function subtreeUnreadCount(node: CommentNode): number {
  return (node.unread ? 1 : 0) + node.children.reduce((sum, child) => sum + subtreeUnreadCount(child), 0);
}

export function subtreeReplyCount(node: CommentNode): number {
  return node.children.reduce((sum, child) => sum + 1 + subtreeReplyCount(child), 0);
}

export interface ThreadViewOptions {
  collapsedIds: ReadonlySet<string>;
  onlyUnread: boolean;
}

export function isBranchVisible(node: CommentNode, onlyUnread: boolean): boolean {
  return !onlyUnread || subtreeUnreadCount(node) > 0;
}

/**
 * 生成用于渲染的扁平视图序列。
 * - 折叠节点自身保留，子树整体跳过；
 * - 未读筛选下，隐藏不含任何未读后代的分支，但保留未读节点的祖先链。
 */
export function flattenThread(roots: CommentNode[], options: ThreadViewOptions): FlatComment[] {
  const { collapsedIds, onlyUnread } = options;
  const out: FlatComment[] = [];

  const walk = (nodes: CommentNode[], depth: number, parentId: string | null) => {
    for (const node of nodes) {
      if (onlyUnread && subtreeUnreadCount(node) === 0) continue;
      out.push({ node, depth, parentId });
      if (!collapsedIds.has(node.id)) {
        walk(node.children, depth + 1, node.id);
      }
    }
  };

  walk(roots, 0, null);
  return out;
}

/** 未读筛选下，为定位某节点需要展开的全部祖先 id。 */
export function expandSetForId(roots: CommentNode[], id: string): Set<string> {
  const path = getPath(roots, id);
  return new Set(path.slice(0, -1).map((node) => node.id));
}

export function markSubtreeRead(node: CommentNode): void {
  node.unread = false;
  for (const child of node.children) markSubtreeRead(child);
}
