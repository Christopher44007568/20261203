<script lang="ts">
  import { onMount } from 'svelte';
  import { highlightId, ROW_HEIGHT } from '../state';
  import type { FlatRow } from '../catalog/treeIndex';
  import TreeRow from './TreeRow.svelte';

  export let rows: FlatRow[] = [];
  export let query = '';
  export let filtering = false;

  const OVERSCAN = 12;
  let scrollEl: HTMLDivElement | null = null;
  let viewportHeight = 600;
  let scrollTop = 0;
  let highlightTimer: number | undefined;

  onMount(() => {
    if (!scrollEl) return;
    viewportHeight = scrollEl.clientHeight;
    const observer = new ResizeObserver(() => {
      if (scrollEl) viewportHeight = scrollEl.clientHeight;
    });
    observer.observe(scrollEl);
    return () => {
      observer.disconnect();
      if (highlightTimer) window.clearTimeout(highlightTimer);
    };
  });

  $: totalHeight = rows.length * ROW_HEIGHT;
  $: startIndex = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - OVERSCAN);
  $: endIndex = Math.min(
    rows.length,
    Math.ceil((scrollTop + viewportHeight) / ROW_HEIGHT) + OVERSCAN
  );
  $: visibleRows = rows.slice(startIndex, endIndex);

  function handleScroll(): void {
    if (scrollEl) scrollTop = scrollEl.scrollTop;
  }

  /** Scroll a row into view and flash it (used by history "locate"). */
  export function scrollToId(id: string): void {
    if (!scrollEl) return;
    const index = rows.findIndex((row) => row.id === id);
    if (index < 0) return;
    scrollEl.scrollTop = Math.max(0, index * ROW_HEIGHT - scrollEl.clientHeight / 2);
    scrollTop = scrollEl.scrollTop;
    highlightId.set(id);
    if (highlightTimer) window.clearTimeout(highlightTimer);
    highlightTimer = window.setTimeout(() => highlightId.set(null), 2600);
  }
</script>

<div
  class="tree-scroll"
  bind:this={scrollEl}
  on:scroll={handleScroll}
  role="tree"
  aria-label="数据目录树，共 {rows.length} 个可见节点"
>
  <div class="vt-spacer" style="height:{totalHeight}px">
    {#each visibleRows as row, offset (row.id)}
      <div
        class="vt-row-slot"
        style="height:{ROW_HEIGHT}px; transform: translateY({(startIndex + offset) * ROW_HEIGHT}px);"
      >
        <TreeRow
          {row}
          {query}
          {filtering}
          highlighted={$highlightId === row.id}
        />
      </div>
    {/each}
    {#if rows.length === 0}
      <div class="vt-empty">没有匹配「{query}」的目录节点，试试更换关键词或清除筛选。</div>
    {/if}
  </div>
</div>
