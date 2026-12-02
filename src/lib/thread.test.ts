import { describe, expect, it } from 'vitest';
import {
  buildTree,
  expandSetForId,
  findNode,
  flattenThread,
  getPath,
  isBranchVisible,
  markSubtreeRead,
  subtreeReplyCount,
  subtreeUnreadCount,
  type RawComment,
} from './thread';

const raw: RawComment[] = [
  { id: 'a', parentId: null, author: 'A', content: 'root', createdAt: 1, unread: false },
  { id: 'a1', parentId: 'a', author: 'B', content: 'child', createdAt: 2, unread: true },
  { id: 'a1x', parentId: 'a1', author: 'C', content: 'grand', createdAt: 3, unread: false },
  { id: 'a2', parentId: 'a', author: 'D', content: 'child2', createdAt: 4, unread: true },
  { id: 'b', parentId: null, author: 'E', content: 'root2', createdAt: 5, unread: false },
  { id: 'orphan', parentId: 'missing', author: 'F', content: 'orphan', createdAt: 6, unread: false },
];

describe('buildTree', () => {
  it('按父子关系与输入顺序构建树，孤儿节点挂到根层', () => {
    const roots = buildTree(raw);
    expect(roots.map((n) => n.id)).toEqual(['a', 'b', 'orphan']);
    expect(roots[0].children.map((n) => n.id)).toEqual(['a1', 'a2']);
    expect(roots[0].children[0].children[0].id).toBe('a1x');
  });

  it('unread 缺省为 false', () => {
    const roots = buildTree([{ id: 'x', parentId: null, author: 'X', content: '', createdAt: 0 }]);
    expect(roots[0].unread).toBe(false);
  });
});

describe('findNode / getPath', () => {
  it('能在深层找到节点', () => {
    const roots = buildTree(raw);
    expect(findNode(roots, 'a1x')?.author).toBe('C');
    expect(findNode(roots, 'nope')).toBeUndefined();
  });

  it('返回从根到目标的祖先链', () => {
    const roots = buildTree(raw);
    expect(getPath(roots, 'a1x').map((n) => n.id)).toEqual(['a', 'a1', 'a1x']);
    expect(getPath(roots, 'a').map((n) => n.id)).toEqual(['a']);
  });
});

describe('子树统计', () => {
  it('统计未读与回复数量', () => {
    const roots = buildTree(raw);
    const a = roots[0];
    expect(subtreeUnreadCount(a)).toBe(2);
    expect(subtreeReplyCount(a)).toBe(3);
  });

  it('markSubtreeRead 清除整棵子树未读', () => {
    const roots = buildTree(raw);
    const a1 = findNode(roots, 'a1')!;
    markSubtreeRead(a1);
    expect(a1.unread).toBe(false);
    expect(subtreeUnreadCount(findNode(roots, 'a')!)).toBe(1);
  });
});

describe('flattenThread', () => {
  const roots = buildTree(raw);

  it('无折叠时输出深度有序的扁平序列', () => {
    const flat = flattenThread(roots, { collapsedIds: new Set(), onlyUnread: false });
    expect(flat.map((f) => f.node.id)).toEqual(['a', 'a1', 'a1x', 'a2', 'b', 'orphan']);
    expect(flat[2].depth).toBe(2);
    expect(flat[2].parentId).toBe('a1');
  });

  it('折叠节点保留自身、跳过整棵子树', () => {
    const flat = flattenThread(roots, { collapsedIds: new Set(['a1']), onlyUnread: false });
    expect(flat.map((f) => f.node.id)).toEqual(['a', 'a1', 'a2', 'b', 'orphan']);
  });

  it('未读筛选隐藏全已读分支，保留未读节点的祖先', () => {
    const flat = flattenThread(roots, { collapsedIds: new Set(), onlyUnread: true });
    expect(flat.map((f) => f.node.id)).toEqual(['a', 'a1', 'a2']);
  });

  it('未读筛选与折叠叠加时折叠优先', () => {
    const flat = flattenThread(roots, { collapsedIds: new Set(['a']), onlyUnread: true });
    expect(flat.map((f) => f.node.id)).toEqual(['a']);
  });

  it('isBranchVisible 与筛选结果一致', () => {
    const a = findNode(roots, 'a')!;
    const b = findNode(roots, 'b')!;
    expect(isBranchVisible(a, true)).toBe(true);
    expect(isBranchVisible(b, true)).toBe(false);
    expect(isBranchVisible(b, false)).toBe(true);
  });
});

describe('expandSetForId', () => {
  it('给出目标节点的全部祖先 id', () => {
    const roots = buildTree(raw);
    expect([...expandSetForId(roots, 'a1x')]).toEqual(['a', 'a1']);
    expect(expandSetForId(roots, 'a').size).toBe(0);
  });
});
