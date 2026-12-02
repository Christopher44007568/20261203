<script lang="ts">
  import VirtualList from './lib/components/VirtualList.svelte';
  import { createRecords } from './lib/data';
  import { ListStore } from './lib/listStore.svelte';

  const store = new ListStore(createRecords(120));

  const stats = $derived.by(() => {
    let expanded = 0;
    let editing = 0;
    let pinned = 0;
    for (const state of Object.values(store.rows)) {
      if (state.expanded) expanded += 1;
      if (state.editing) editing += 1;
      if (state.pinned) pinned += 1;
    }
    return { expanded, editing, pinned };
  });
</script>

<main class="app">
  <header class="app-header">
    <h1>任务列表</h1>
    <p class="hint">
      展开行内详情可编辑多个字段；固定行始终置顶。滚动离开再返回（或刷新页面）后，
      展开状态与未提交草稿都会恢复；编辑导致行高变化时滚动位置自动锚定。
    </p>
    <div class="stats" aria-live="polite">
      <span>固定 {stats.pinned}</span>
      <span>展开 {stats.expanded}</span>
      <span>编辑中 {stats.editing}</span>
    </div>
  </header>
  <div class="list-container">
    <VirtualList {store} />
  </div>
</main>

<style>
  .app {
    height: 100vh;
    display: flex;
    flex-direction: column;
    background: var(--bg);
  }
  .app-header {
    padding: 18px 24px 12px;
    flex-shrink: 0;
  }
  h1 {
    margin: 0 0 6px;
    font-size: 20px;
  }
  .hint {
    margin: 0;
    font-size: 13px;
    color: var(--text-muted);
    max-width: 820px;
    line-height: 1.6;
  }
  .stats {
    display: flex;
    gap: 16px;
    margin-top: 10px;
    font-size: 12px;
    color: var(--accent);
    font-weight: 600;
  }
  .list-container {
    flex: 1;
    min-height: 0;
    margin: 0 16px 16px;
    border: 1px solid var(--border);
    border-radius: 14px;
    overflow: hidden;
    background: var(--surface);
  }
</style>
