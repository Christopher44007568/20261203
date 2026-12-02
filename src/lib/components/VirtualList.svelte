<script lang="ts">
  import { measureRow } from '../actions/measureRow';
  import type { ListStore } from '../listStore.svelte';
  import { VirtualScroller } from '../virtualList.svelte';
  import RowCard from './RowCard.svelte';

  interface Props {
    store: ListStore;
  }

  let { store }: Props = $props();

  let viewportEl: HTMLElement | null = $state(null);
  const scroller = new VirtualScroller([]);

  const pinned = $derived(store.pinnedRecords);
  const visible = $derived(scroller.visibleRecords);
  const range = $derived(scroller.visibleRange);

  let topSpacer = $derived.by(() => {
    let height = 0;
    const { start } = range;
    for (let i = 0; i < start; i += 1) {
      height += scroller.heights[scroller.records[i].id] ?? 64;
    }
    return height;
  });

  let bottomSpacer = $derived(scroller.totalHeight - topSpacer - sumVisibleHeights());

  function sumVisibleHeights(): number {
    let height = 0;
    for (const record of visible) {
      height += scroller.heights[record.id] ?? 64;
    }
    return height;
  }

  function onScroll() {
    scroller.handleScroll();
  }

  $effect(() => {
    scroller.setViewport(viewportEl);
  });

  // 固定/取消固定会改变普通行集合，按 id 维护的高度表无需重建。
  $effect(() => {
    scroller.records = store.normalRecords;
  });
</script>

<section class="list-shell">
  <div class="sticky-header" role="row">
    <span class="col-id">编号</span>
    <span class="col-main">标题 / 状态</span>
    <span class="col-meta">负责人</span>
    <span class="col-meta">进度</span>
    <span class="col-actions">操作</span>
  </div>

  {#if pinned.length > 0}
    <div class="pinned-zone" aria-label="固定行">
      <div class="pinned-label">
        <span>📌 固定行（{pinned.length}）</span>
      </div>
      {#each pinned as record (record.id)}
        <RowCard {record} {store} />
      {/each}
    </div>
  {/if}

  <div
    class="viewport"
    role="list"
    bind:this={viewportEl}
    onscroll={onScroll}
  >
    <div class="spacer" style:height="{topSpacer}px" aria-hidden="true"></div>
    {#each visible as record (record.id)}
      <div role="listitem" use:measureRow={{ id: record.id, scroller }}>
        <RowCard {record} {store} />
      </div>
    {/each}
    <div class="spacer" style:height="{Math.max(0, bottomSpacer)}px" aria-hidden="true"></div>
  </div>
</section>

<style>
  .list-shell {
    display: flex;
    flex-direction: column;
    height: 100%;
    min-height: 0;
    background: var(--bg);
  }
  .sticky-header {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 10px 24px;
    background: var(--surface);
    border-bottom: 1px solid var(--border);
    font-size: 12px;
    font-weight: 600;
    color: var(--text-muted);
    letter-spacing: 0.04em;
    flex-shrink: 0;
    z-index: 3;
  }
  .col-id {
    width: 72px;
  }
  .col-main {
    flex: 1;
    min-width: 0;
  }
  .col-meta {
    width: 90px;
  }
  .col-actions {
    width: 200px;
    text-align: right;
  }
  .pinned-zone {
    flex-shrink: 0;
    max-height: 45%;
    overflow: auto;
    background: var(--pin-bg);
    border-bottom: 2px solid var(--accent-soft);
    padding-top: 8px;
  }
  .pinned-label {
    display: flex;
    justify-content: space-between;
    padding: 0 20px 6px;
    font-size: 12px;
    font-weight: 600;
    color: var(--accent);
  }
  .viewport {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
    padding: 10px 0 24px;
  }
  .spacer {
    width: 100%;
  }
</style>
