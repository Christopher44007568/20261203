<script lang="ts">
  import { commentStore } from './comment-store.svelte';
  import { flattenThread, isBranchVisible } from './thread';
  import CommentItem from './CommentItem.svelte';

  const view = $derived(flattenThread(commentStore.roots, {
    collapsedIds: commentStore.collapsedIds,
    onlyUnread: commentStore.onlyUnread,
  }));

  const visibleCount = $derived(view.length);
  const totalCount = $derived.by(() => {
    let count = 0;
    const walk = (nodes: typeof commentStore.roots) => {
      for (const node of nodes) {
        count += 1;
        walk(node.children);
      }
    };
    walk(commentStore.roots);
    return count;
  });
</script>

{#if view.length === 0}
  <div class="empty-state" role="status">
    {commentStore.onlyUnread ? '当前没有未读评论，全部讨论都已读完 🎉' : '暂无评论'}
  </div>
{:else}
  <div class="thread-meta" aria-live="polite">
    显示 {visibleCount} / {totalCount} 条评论
  </div>
  <div class="thread-tree">
    {#each commentStore.roots as root (root.id)}
      {#if isBranchVisible(root, commentStore.onlyUnread)}
        <CommentItem node={root} depth={0} />
      {/if}
    {/each}
  </div>
{/if}
