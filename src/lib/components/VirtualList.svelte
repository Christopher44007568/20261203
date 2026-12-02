<script lang="ts">
  import type { Snippet } from 'svelte';
  import {
    computeWindow,
    scrollToRow,
    type BuiltRows,
    type FlatRow,
  } from '../transfer/rows';

  interface Props {
    built: BuiltRows;
    activeKey: string | null;
    activeDescendant?: string | null;
    ariaLabel?: string;
    onKeydown?: (event: KeyboardEvent) => void;
    rowSnippet: Snippet<[row: FlatRow]>;
  }

  let { built, activeKey, activeDescendant = null, ariaLabel = '虚拟列表', onKeydown, rowSnippet }: Props =
    $props();

  let viewport = $state<HTMLDivElement | null>(null);
  let viewportHeight = $state(640);
  let scrollTop = $state(0);

  const window = $derived(computeWindow(built.offsets, scrollTop, viewportHeight));

  const visibleRows = $derived(
    built.rows.slice(window.start, window.end).map((row, offset) => ({
      row,
      index: window.start + offset,
    })),
  );

  $effect(() => {
    const element = viewport;
    if (!element) return;
    viewportHeight = element.clientHeight || 640;
    const observer = new ResizeObserver((entries) => {
      const height = entries[0]?.contentRect.height;
      if (height) viewportHeight = height;
    });
    observer.observe(element);
    return () => observer.disconnect();
  });

  // Keep the keyboard cursor visible when it moves or the row model changes.
  $effect(() => {
    if (!activeKey || !viewport) return;
    const rowIndex = built.rows.findIndex((row) => row.key === activeKey);
    if (rowIndex < 0) return;
    const nextScroll = scrollToRow(
      built.offsets,
      built.totalHeight,
      rowIndex,
      scrollTop,
      viewportHeight,
    );
    if (nextScroll !== scrollTop) {
      scrollTop = nextScroll;
      viewport.scrollTop = nextScroll;
    }
  });

  function handleScroll(): void {
    if (viewport) scrollTop = viewport.scrollTop;
  }

  export function scrollToTop(): void {
    scrollTop = 0;
    if (viewport) viewport.scrollTop = 0;
  }
</script>

<div
  class="vl-viewport"
  bind:this={viewport}
  role="listbox"
  aria-label={ariaLabel}
    aria-activedescendant={activeDescendant ?? undefined}
  tabindex="0"
  onscroll={handleScroll}
  onkeydown={(event) => onKeydown?.(event)}
>
  <div class="vl-spacer" style={`height:${built.totalHeight}px`}>
    {#each visibleRows as { row } (row.key)}
      <div
        class="vl-row"
        style={`transform:translateY(${row.top}px);height:${row.height}px`}
      >
        {@render rowSnippet(row)}
      </div>
    {/each}
  </div>

  {#if built.rows.length === 0}
    <div class="vl-empty">
      <div class="vl-empty-icon">🔍</div>
      <p>没有匹配的项目</p>
      <span>试试更换关键词，或清空搜索条件</span>
    </div>
  {/if}
</div>

<style>
  .vl-viewport {
    position: relative;
    flex: 1 1 auto;
    min-height: 0;
    overflow-y: auto;
    overflow-x: hidden;
    outline: none;
    scrollbar-width: thin;
    scrollbar-color: var(--scrollbar-thumb) transparent;
  }

  .vl-viewport::-webkit-scrollbar {
    width: 10px;
  }

  .vl-viewport::-webkit-scrollbar-thumb {
    background: var(--scrollbar-thumb);
    border-radius: 8px;
    border: 2px solid transparent;
    background-clip: content-box;
  }

  .vl-viewport::-webkit-scrollbar-thumb:hover {
    background: var(--scrollbar-thumb-hover);
    background-clip: content-box;
  }

  .vl-spacer {
    position: relative;
    width: 100%;
  }

  .vl-row {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
  }

  .vl-empty {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 6px;
    color: var(--text-muted);
    pointer-events: none;
    background: var(--surface);
  }

  .vl-empty-icon {
    font-size: 34px;
    opacity: 0.55;
  }

  .vl-empty p {
    margin: 0;
    font-size: 14px;
    font-weight: 600;
    color: var(--text-secondary);
  }

  .vl-empty span {
    font-size: 12.5px;
  }
</style>
