<script lang="ts">
  import { commentStore } from './comment-store.svelte';
  import { persistTextarea } from './persist-textarea';
  import { isBranchVisible, subtreeUnreadCount } from './thread';
  import type { CommentNode } from './types';
  import CommentItem from './CommentItem.svelte';

  let { node, depth }: { node: CommentNode; depth: number } = $props();

  const replying = $derived(commentStore.isReplyOpen(node.id));
  let textareaEl = $state<HTMLTextAreaElement | null>(null);
  // svelte-ignore state_referenced_locally — 组件重新挂载时才需要重新读取草稿初值
  let replyText = $state(commentStore.getDraft(node.id).text);

  const collapsed = $derived(commentStore.isCollapsed(node.id));
  const unreadInSubtree = $derived(subtreeUnreadCount(node));
  const newReplies = $derived(commentStore.newReplyCounts[node.id] ?? 0);
  const draft = $derived(commentStore.getDraft(node.id));
  const canSubmit = $derived(replying && replyText.trim().length > 0);
  const hasDraft = $derived(draft.text.length > 0);
  const isHighlighted = $derived(commentStore.highlightId === node.id);
  const indent = $derived(Math.min(depth, 4) * 22);

  $effect(() => {
    if (commentStore.jumpTargetId === node.id && !commentStore.isCollapsed(node.id)) {
      commentStore.consumeJumpTarget();
      requestAnimationFrame(() => {
        const el = document.getElementById(`comment-${node.id}`);
        el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        commentStore.setHighlight(node.id);
        setTimeout(() => commentStore.setHighlight(null), 1800);
      });
    }
  });

  const openReply = () => commentStore.setReplyOpen(node.id, true);

  const submitReply = () => {
    const text = textareaEl?.value ?? '';
    const created = commentStore.addReply(node.id, text);
    if (created) {
      replyText = '';
      commentStore.clearDraft(node.id);
      commentStore.setReplyOpen(node.id, false);
    }
  };

  const cancelReply = () => commentStore.setReplyOpen(node.id, false);

  const simulateIncoming = () => {
    commentStore.simulateIncomingReply(node.id);
  };

  const jumpParent = () => {
    if (node.parentId) commentStore.jumpTo(node.parentId);
  };

  const formatTime = (ts: number) =>
    new Date(ts).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
</script>

<article
  id="comment-{node.id}"
  class="comment"
  class:highlighted={isHighlighted}
  style:padding-left="{indent}px"
  data-comment-id={node.id}
>
  <div class="comment-head">
    {#if node.children.length > 0}
      <button
        type="button"
        class="collapse-btn"
        class:collapsed={collapsed}
        aria-expanded={!collapsed}
        aria-label={collapsed ? '展开子线程' : '折叠子线程'}
        onclick={() => commentStore.toggleCollapse(node.id)}
      >
        <span class="chevron" aria-hidden="true">▾</span>
      </button>
    {:else}
      <span class="collapse-placeholder" aria-hidden="true"></span>
    {/if}

    <span class="author">{node.author}</span>
    <span class="time">{formatTime(node.createdAt)}</span>
    {#if node.unread}
      <span class="unread-dot" title="未读" aria-label="未读"></span>
    {/if}
    {#if unreadInSubtree > 0 && !node.unread}
      <span class="unread-badge">{unreadInSubtree} 条未读</span>
    {/if}
    {#if newReplies > 0}
      <span class="new-reply-badge" role="status">📬 {newReplies} 条新回复</span>
    {/if}
    {#if hasDraft}
      <span class="draft-badge" title="存在未发送草稿">✏️ 草稿</span>
    {/if}
  </div>

  <p class="comment-content">{node.content}</p>

  <div class="comment-actions">
    <button type="button" class="link-btn" onclick={openReply}>回复</button>
    <button type="button" class="link-btn" onclick={simulateIncoming}>模拟新回复</button>
    {#if node.parentId}
      <button type="button" class="link-btn" onclick={jumpParent}>跳转父评论 ↑</button>
    {/if}
    {#if collapsed && node.children.length > 0}
      <span class="child-count">子回复 {node.children.length} 条（已折叠）</span>
    {/if}
  </div>

  {#if replying && !collapsed}
    <div class="reply-box">
      <textarea
        bind:this={textareaEl}
        rows="3"
        placeholder={`回复 ${node.author}…（折叠或筛选后草稿与光标都会保留）`}
        bind:value={replyText}
        use:persistTextarea={{
          getDraft: () => commentStore.getDraft(node.id),
          onSave: (next) => commentStore.saveDraft(node.id, next),
        }}
      ></textarea>
      <div class="reply-actions">
        <button type="button" class="primary-btn" disabled={!canSubmit} onclick={submitReply}>
          发送
        </button>
        <button type="button" class="link-btn" onclick={cancelReply}>收起</button>
      </div>
    </div>
  {/if}

  {#if !collapsed}
    <div class="children">
      {#each node.children as child (child.id)}
        {#if isBranchVisible(child, commentStore.onlyUnread)}
          <CommentItem node={child} depth={depth + 1} />
        {/if}
      {/each}
    </div>
  {/if}
</article>
