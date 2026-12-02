<script lang="ts">
  import { commentStore } from './lib/comment-store.svelte';
  import ThreadTree from './lib/ThreadTree.svelte';

  const expandAll = () => {
    commentStore.collapsedIds = new Set();
    commentStore.newReplyCounts = {};
  };

  const collapseAll = () => {
    const ids = new Set<string>();
    const walk = (nodes: typeof commentStore.roots) => {
      for (const node of nodes) {
        if (node.children.length > 0) ids.add(node.id);
        walk(node.children);
      }
    };
    walk(commentStore.roots);
    commentStore.collapsedIds = ids;
  };
</script>

<main class="page">
  <header class="page-header">
    <h1>评论线程树</h1>
    <p class="subtitle">
      折叠子线程 · 未读筛选 · 跳转父评论 · 草稿与选区保持（Svelte 5 + TypeScript）
    </p>
  </header>

  <section class="toolbar" aria-label="评论筛选与折叠控制">
    <label class="toggle">
      <input
        type="checkbox"
        checked={commentStore.onlyUnread}
        onchange={() => commentStore.toggleUnreadFilter()}
      />
      只看未读
      <span class="count-pill">{commentStore.totalUnread}</span>
    </label>
    <button type="button" class="tool-btn" onclick={expandAll}>全部展开</button>
    <button type="button" class="tool-btn" onclick={collapseAll}>全部折叠</button>
    <button type="button" class="tool-btn" onclick={() => commentStore.markAllRead()}>
      全部标为已读
    </button>
  </section>

  <ThreadTree />

  <footer class="page-footer">
    <p>
      提示：在任意评论中打开回复并输入内容，折叠该线程或切换未读筛选后重新展开，
      草稿文本、光标位置与文本选区都会恢复；折叠期间点击“模拟新回复”会出现新回复徽标。
    </p>
  </footer>
</main>
