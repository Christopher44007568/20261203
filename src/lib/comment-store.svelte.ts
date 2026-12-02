import { buildTree, expandSetForId, findNode, getPath, markSubtreeRead } from './thread';
import { seedComments } from './seed';
import type { CommentDraft, CommentNode, DraftMap } from './types';

const STORAGE_KEY = 'comment-thread-state-v1';

interface PersistedState {
  collapsedIds: string[];
  drafts: DraftMap;
  readIds: string[];
}

function emptyDraft(): CommentDraft {
  return { text: '', selectionStart: 0, selectionEnd: 0, selectionDirection: 'none' };
}

function loadPersisted(): Partial<PersistedState> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as PersistedState) : {};
  } catch {
    return {};
  }
}

export class CommentStore {
  roots = $state<CommentNode[]>([]);
  collapsedIds = $state.raw<Set<string>>(new Set());
  onlyUnread = $state(false);
  drafts = $state<DraftMap>({});
  /** 折叠期间新增的回复数，展开时清零。 */
  newReplyCounts = $state<Record<string, number>>({});
  openReplyIds = $state.raw<Set<string>>(new Set());
  /** 请求滚动定位的目标节点 id，组件消费后清除。 */
  jumpTargetId = $state<string | null>(null);
  highlightId = $state<string | null>(null);

  private readIds: Set<string>;
  private persistTimer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    const persisted = loadPersisted();
    this.roots = buildTree(seedComments);
    this.collapsedIds = new Set(persisted.collapsedIds ?? []);
    this.drafts = persisted.drafts ?? {};
    this.readIds = new Set(persisted.readIds ?? []);
    if (this.readIds.size > 0) {
      for (const id of this.readIds) {
        const node = findNode(this.roots, id);
        if (node) node.unread = false;
      }
    }

  }

  private schedulePersist(): void {
    const snapshot: PersistedState = {
      collapsedIds: [...this.collapsedIds],
      drafts: this.drafts,
      readIds: [...this.collectReadIds()],
    };
    clearTimeout(this.persistTimer);
    this.persistTimer = setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
      } catch {
        /* 存储不可用时静默降级为内存态 */
      }
    }, 200);
  }

  /** 测试中等待防抖写入完成。 */
  async flushPersist(): Promise<void> {
    clearTimeout(this.persistTimer);
    const snapshot: PersistedState = {
      collapsedIds: [...this.collapsedIds],
      drafts: this.drafts,
      readIds: [...this.collectReadIds()],
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
  }

  get totalUnread(): number {
    return this.roots.reduce((sum, root) => sum + this.subtreeUnread(root), 0);
  }

  private subtreeUnread(node: CommentNode): number {
    return (node.unread ? 1 : 0) + node.children.reduce((sum, child) => sum + this.subtreeUnread(child), 0);
  }

  private collectReadIds(): Set<string> {
    const ids = new Set<string>();
    const walk = (nodes: CommentNode[]) => {
      for (const node of nodes) {
        if (!node.unread) ids.add(node.id);
        walk(node.children);
      }
    };
    walk(this.roots);
    return ids;
  }

  isCollapsed(id: string): boolean {
    return this.collapsedIds.has(id);
  }

  toggleCollapse(id: string): void {
    const next = new Set(this.collapsedIds);
    if (next.has(id)) {
      next.delete(id);
      this.newReplyCounts = { ...this.newReplyCounts, [id]: 0 };
    } else {
      next.add(id);
    }
    this.collapsedIds = next;
    this.schedulePersist();
  }

  toggleUnreadFilter(): void {
    this.onlyUnread = !this.onlyUnread;
  }

  getDraft(id: string): CommentDraft {
    return this.drafts[id] ?? emptyDraft();
  }

  saveDraft(id: string, draft: CommentDraft): void {
    const current = this.drafts[id];
    if (current && current.text === draft.text && current.selectionStart === draft.selectionStart &&
      current.selectionEnd === draft.selectionEnd && current.selectionDirection === draft.selectionDirection) {
      return;
    }
    this.drafts = { ...this.drafts, [id]: { ...draft } };
    this.schedulePersist();
  }

  clearDraft(id: string): void {
    if (!(id in this.drafts)) return;
    const next = { ...this.drafts };
    delete next[id];
    this.drafts = next;
    this.schedulePersist();
  }

  isReplyOpen(id: string): boolean {
    return this.openReplyIds.has(id);
  }

  setReplyOpen(id: string, open: boolean): void {
    const next = new Set(this.openReplyIds);
    if (open) next.add(id);
    else next.delete(id);
    this.openReplyIds = next;
  }

  addReply(parentId: string, text: string): CommentNode | null {
    const parent = findNode(this.roots, parentId);
    if (!parent || !text.trim()) return null;

    const reply: CommentNode = {
      id: `c-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      parentId,
      author: '我',
      content: text.trim(),
      createdAt: Date.now(),
      unread: false,
      children: [],
    };
    parent.children.push(reply);

    if (this.collapsedIds.has(parentId)) {
      this.newReplyCounts = {
        ...this.newReplyCounts,
        [parentId]: (this.newReplyCounts[parentId] ?? 0) + 1,
      };
    }
    return reply;
  }

  /** 模拟他人推送的新回复，用于演示折叠提示。 */
  simulateIncomingReply(parentId: string): CommentNode | null {
    const parent = findNode(this.roots, parentId);
    if (!parent) return null;

    const reply: CommentNode = {
      id: `in-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      parentId,
      author: '远程同事',
      content: `（模拟推送）关于「${parent.content.slice(0, 18)}${parent.content.length > 18 ? '…' : ''}」的新回复`,
      createdAt: Date.now(),
      unread: true,
      children: [],
    };
    parent.children.push(reply);

    const ancestors = getPath(this.roots, parentId);
    const updates: Record<string, number> = {};
    for (const ancestor of ancestors) {
      if (this.collapsedIds.has(ancestor.id)) {
        updates[ancestor.id] = (this.newReplyCounts[ancestor.id] ?? 0) + 1;
      }
    }
    if (Object.keys(updates).length > 0) {
      this.newReplyCounts = { ...this.newReplyCounts, ...updates };
    }
    return reply;
  }

  jumpToParent(id: string): void {
    const node = findNode(this.roots, id);
    if (!node || !node.parentId) return;
    this.jumpTo(node.parentId);
  }

  jumpTo(id: string): void {
    if (!findNode(this.roots, id)) return;
    const required = expandSetForId(this.roots, id);
    let changed = false;
    const next = new Set(this.collapsedIds);
    for (const ancestorId of required) {
      if (next.has(ancestorId)) {
        next.delete(ancestorId);
        changed = true;
      }
    }
    if (changed) this.collapsedIds = next;
    this.jumpTargetId = id;
  }

  consumeJumpTarget(): string | null {
    const target = this.jumpTargetId;
    this.jumpTargetId = null;
    return target;
  }

  setHighlight(id: string | null): void {
    this.highlightId = id;
  }

  markAllRead(): void {
    for (const root of this.roots) markSubtreeRead(root);
    this.roots = [...this.roots];
    this.schedulePersist();
  }

  markRead(id: string): void {
    const node = findNode(this.roots, id);
    if (node && node.unread) {
      node.unread = false;
      this.roots = [...this.roots];
      this.schedulePersist();
    }
  }
}

export const commentStore = new CommentStore();
