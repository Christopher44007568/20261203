import { act, cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import App from './App.svelte';
import { commentStore } from './lib/comment-store.svelte';

function collapseButton(commentId: string): HTMLButtonElement {
  const article = document.getElementById(`comment-${commentId}`)!;
  return article.querySelector('.collapse-btn') as HTMLButtonElement;
}

function replyButton(commentId: string): HTMLButtonElement {
  const article = document.getElementById(`comment-${commentId}`)!;
  const buttons = [...article.querySelector('.comment-actions')!.querySelectorAll('.link-btn')] as HTMLButtonElement[];
  return buttons.find((btn) => btn.textContent?.includes('回复'))!;
}

function actionButtons(commentId: string): HTMLButtonElement[] {
  const article = document.getElementById(`comment-${commentId}`)!;
  return [...article.querySelector('.comment-actions')!.querySelectorAll('.link-btn')] as HTMLButtonElement[];
}

function textareaOf(commentId: string): HTMLTextAreaElement {
  const article = document.getElementById(`comment-${commentId}`)!;
  return article.querySelector('textarea')!;
}

describe('评论线程树组件', () => {
  beforeEach(() => {
    localStorage.clear();
    commentStore.collapsedIds = new Set();
    commentStore.onlyUnread = false;
    commentStore.drafts = {};
    commentStore.newReplyCounts = {};
    commentStore.openReplyIds = new Set();
    commentStore.jumpTargetId = null;
    commentStore.highlightId = null;
  });

  afterEach(() => cleanup());

  it('折叠子线程后新回复出现可见徽标，展开后消失', async () => {
    render(App);

    await act();
    await fireEvent.click(collapseButton('c1-1'));
    await act();
    expect(document.getElementById('comment-c1-1-1')).toBeNull();

    let article = document.getElementById('comment-c1-1')!;
    const simulateBtn = actionButtons('c1-1').find((b) =>
      b.textContent?.includes('模拟新回复'),
    ) as HTMLButtonElement;
    await fireEvent.click(simulateBtn);
    await act();

    expect(document.getElementById('comment-c1-1')!.textContent).toContain('1 条新回复');

    await fireEvent.click(collapseButton('c1-1'));
    await act();
    expect(document.getElementById('comment-c1-1-1')).not.toBeNull();
    article = document.getElementById('comment-c1-1')!;
    const badge = article.querySelector('.new-reply-badge');
    expect(badge).toBeNull();
  });

  it('折叠再展开后草稿文本、编辑器与选区位置不丢失', async () => {
    render(App);

    await fireEvent.click(replyButton('c1-1'));
    const textarea = textareaOf('c1-1');
    await fireEvent.input(textarea, { target: { value: '保留光标位置的草稿' } });
    textarea.setSelectionRange(4, 6, 'forward');
    fireEvent.select(textarea);
    fireEvent.blur(textarea);
    await act();

    expect(commentStore.getDraft('c1-1')).toMatchObject({
      text: '保留光标位置的草稿',
      selectionStart: 4,
      selectionEnd: 6,
      selectionDirection: 'forward',
    });

    await fireEvent.click(collapseButton('c1-1'));
    await act();
    expect(textareaOf('c1-1') ?? null).toBeNull();

    await fireEvent.click(collapseButton('c1-1'));
    await act();
    const restored = textareaOf('c1-1');
    expect(restored.value).toBe('保留光标位置的草稿');
    expect(restored.selectionStart).toBe(4);
    expect(restored.selectionEnd).toBe(6);
    expect(restored.selectionDirection).toBe('forward');
  });

  it('未读筛选只展示含未读的分支，并可一键全部已读', async () => {
    render(App);

    const checkbox = screen.getByRole('checkbox');
    await fireEvent.click(checkbox);
    await act();

    expect(document.getElementById('comment-c4')).toBeNull();
    expect(document.getElementById('comment-c1-1-1')).not.toBeNull();

    await fireEvent.click(screen.getByRole('button', { name: '全部标为已读' }));
    await act();
    expect(screen.getByRole('status').textContent).toContain('没有未读评论');
  });

  it('根节点无跳转入口；子节点跳转父评论时展开祖先链', async () => {
    render(App);

    const rootArticle = document.getElementById('comment-c1')!;
    expect(actionButtons('c1').some((b) => b.textContent?.includes('跳转父评论'))).toBe(false);

    await fireEvent.click(collapseButton('c1'));
    await act();
    expect(document.getElementById('comment-c1-1')).toBeNull();
    await fireEvent.click(collapseButton('c1'));
    await act();

    const childJump = actionButtons('c1-1').find((b) => b.textContent?.includes('跳转父评论'))!;
    await fireEvent.click(childJump);
    await act();

    expect(commentStore.jumpTargetId).toBeNull();
    expect(document.getElementById('comment-c1')).not.toBeNull();
  });

  it('发送回复后清空草稿并出现在线程中', async () => {
    render(App);

    await fireEvent.click(replyButton('c2'));
    await act();
    const textarea = textareaOf('c2');
    await fireEvent.input(textarea, { target: { value: '一条即将发送的回复' } });
    await act();

    const sendBtn = screen.getByRole('button', { name: '发送' });
    expect(sendBtn).not.toBeDisabled();

    await fireEvent.click(sendBtn);
    const c2 = document.getElementById('comment-c2')!;
    expect(c2.textContent).toContain('一条即将发送的回复');
    expect(commentStore.getDraft('c2').text).toBe('');
  });
});
