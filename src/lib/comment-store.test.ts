import { beforeEach, describe, expect, it } from 'vitest';
import { CommentStore } from './comment-store.svelte';
import { findNode } from './thread';

describe('CommentStore', () => {
  let store: CommentStore;

  beforeEach(() => {
    localStorage.clear();
    store = new CommentStore();
  });

  it('折叠后新增回复累计提示，展开后清零', () => {
    store.toggleCollapse('c1-1');
    expect(store.isCollapsed('c1-1')).toBe(true);

    store.addReply('c1-1', '折叠期间发送的回复');
    store.simulateIncomingReply('c1-1');
    expect(store.newReplyCounts['c1-1']).toBe(2);

    store.toggleCollapse('c1-1');
    expect(store.isCollapsed('c1-1')).toBe(false);
    expect(store.newReplyCounts['c1-1']).toBe(0);
  });

  it('折叠祖先时，深层新回复冒泡到所有折叠祖先', () => {
    store.toggleCollapse('c1');
    store.toggleCollapse('c1-1');
    store.simulateIncomingReply('c1-1-1');
    expect(store.newReplyCounts['c1']).toBe(1);
    expect(store.newReplyCounts['c1-1']).toBe(1);
  });

  it('草稿保存、读取与清除，且相同内容不重复写入', () => {
    const draft = { text: '写到一半', selectionStart: 2, selectionEnd: 4, selectionDirection: 'forward' as const };
    store.saveDraft('c1', draft);
    expect(store.getDraft('c1')).toEqual(draft);

    store.saveDraft('c1', { ...draft });
    expect(Object.keys(store.drafts)).toEqual(['c1']);

    store.clearDraft('c1');
    expect(store.getDraft('c1').text).toBe('');
  });

  it('空回复不会创建节点', () => {
    const before = findNode(store.roots, 'c1')!.children.length;
    expect(store.addReply('c1', '   ')).toBeNull();
    expect(findNode(store.roots, 'c1')!.children.length).toBe(before);
  });

  it('跳转父评论自动展开祖先链并设置目标', () => {
    store.toggleCollapse('c1');
    store.toggleCollapse('c1-1');
    store.jumpTo('c1-1-1');

    expect(store.isCollapsed('c1')).toBe(false);
    expect(store.isCollapsed('c1-1')).toBe(false);
    expect(store.jumpTargetId).toBe('c1-1-1');
    expect(store.consumeJumpTarget()).toBe('c1-1-1');
    expect(store.jumpTargetId).toBeNull();
  });

  it('jumpToParent 跳到直接父级', () => {
    store.jumpToParent('c1-1-1');
    expect(store.jumpTargetId).toBe('c1-1');
  });

  it('未读筛选与全部已读', () => {
    expect(store.totalUnread).toBeGreaterThan(0);
    store.toggleUnreadFilter();
    expect(store.onlyUnread).toBe(true);
    store.markAllRead();
    expect(store.totalUnread).toBe(0);
  });

  it('回复编辑器开合状态由 store 托管', () => {
    expect(store.isReplyOpen('c1')).toBe(false);
    store.setReplyOpen('c1', true);
    expect(store.isReplyOpen('c1')).toBe(true);
    store.setReplyOpen('c1', false);
    expect(store.isReplyOpen('c1')).toBe(false);
  });

  it('状态持久化到 localStorage 并可恢复', async () => {
    store.toggleCollapse('c2');
    store.saveDraft('c1', { text: '持久化草稿', selectionStart: 3, selectionEnd: 3, selectionDirection: 'none' });
    await store.flushPersist();

    const restored = new CommentStore();
    expect(restored.isCollapsed('c2')).toBe(true);
    expect(restored.getDraft('c1').text).toBe('持久化草稿');
  });
});
