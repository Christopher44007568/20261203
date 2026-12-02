<script lang="ts">
  import { onMount } from 'svelte';
  import {
    collapseAll,
    expandAll,
    flatResult,
    formatNumber,
    query,
    tree
  } from '../state';
  import { engine } from '../state';
  import { showToast } from '../toast';

  let keyword = '';
  let debounceTimer: number | undefined;

  onMount(() => {
    // External clears (e.g. history "locate") reset the input too.
    return query.subscribe((value) => {
      if (value === '' && keyword !== '') keyword = '';
    });
  });

  function onInput(event: Event): void {
    keyword = (event.target as HTMLInputElement).value;
    if (debounceTimer) window.clearTimeout(debounceTimer);
    debounceTimer = window.setTimeout(() => query.set(keyword), 140);
  }

  function clearSearch(): void {
    keyword = '';
    if (debounceTimer) window.clearTimeout(debounceTimer);
    query.set('');
  }

  function selectMatches(): void {
    const result = $flatResult;
    const matchedIds = result.rows.filter((row) => row.isMatch).map((row) => row.id);
    if (matchedIds.length === 0) return;
    const batch = engine.selectIds(
      matchedIds,
      `全选筛选结果（${formatNumber(matchedIds.length)} 个匹配节点）`
    );
    if (!batch) {
      showToast('当前匹配节点都已在选择集中');
    } else {
      showToast(`已将 ${formatNumber(matchedIds.length)} 个匹配节点加入选择集（可整批撤销）`);
    }
  }

  $: filtering = $flatResult.filtering;
  $: matchedCount = $flatResult.matchedCount;
</script>

<div class="toolbar">
  <div class="search-row">
    <div class="search-box">
      <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <circle cx="7" cy="7" r="5" stroke="currentColor" stroke-width="1.7" />
        <path d="M11 11l3 3" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" />
      </svg>
      <input
        class="search-input"
        type="search"
        value={keyword}
        placeholder="搜索目录名称 / 编码 / 路径，如：订单、金额、支付…"
        aria-label="搜索数据目录节点"
        on:input={onInput}
      />
      {#if keyword}
        <button type="button" class="icon-btn search-clear" aria-label="清除搜索" on:click={clearSearch}>
          <svg width="13" height="13" viewBox="0 0 14 14" fill="none" aria-hidden="true">
            <path d="M3 3l8 8M11 3l-8 8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
          </svg>
        </button>
      {/if}
    </div>
  </div>

  <div class="toolbar-actions">
    {#if filtering}
      <span class="filter-status">
        筛选匹配 <strong>{formatNumber(matchedCount)}</strong> 个节点（已自动保留祖先路径）
      </span>
      <button
        type="button"
        class="btn btn-primary btn-sm"
        disabled={matchedCount === 0}
        on:click={selectMatches}
      >
        全选筛选结果
      </button>
      <button type="button" class="btn btn-sm" on:click={clearSearch}>清除筛选</button>
    {:else}
      <span class="filter-status">共 {formatNumber(tree.n)} 个目录节点 · 虚拟滚动</span>
      <button type="button" class="btn btn-sm" on:click={expandAll}>全部展开</button>
      <button type="button" class="btn btn-sm" on:click={collapseAll}>全部折叠</button>
    {/if}
  </div>
</div>
