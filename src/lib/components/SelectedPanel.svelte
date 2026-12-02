<script lang="ts">
  import { onMount } from 'svelte';
  import { engine, formatNumber, tree } from '../state';
  import { showToast } from '../toast';

  export let onLocate: (id: string) => void = () => {};

  const ROW_H = 38;
  const OVERSCAN = 10;

  let scrollEl: HTMLDivElement | null = null;
  let viewportHeight = 420;
  let scrollTop = 0;
  let chosenIds = new Set<string>();

  onMount(() => {
    if (!scrollEl) return;
    viewportHeight = scrollEl.clientHeight;
    const observer = new ResizeObserver(() => {
      if (scrollEl) viewportHeight = scrollEl.clientHeight;
    });
    observer.observe(scrollEl);
    return () => observer.disconnect();
  });

  $: selectedIds = $engine.getSelectedInDfsOrder();
  $: totalHeight = selectedIds.length * ROW_H;
  $: startIndex = Math.max(0, Math.floor(scrollTop / ROW_H) - OVERSCAN);
  $: endIndex = Math.min(
    selectedIds.length,
    Math.ceil((scrollTop + viewportHeight) / ROW_H) + OVERSCAN
  );
  $: visibleIds = selectedIds.slice(startIndex, endIndex);
  $: empty = selectedIds.length === 0;

  function handleScroll(): void {
    if (scrollEl) scrollTop = scrollEl.scrollTop;
  }

  function toggleChosen(id: string): void {
    const next = new Set(chosenIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    chosenIds = next;
  }

  function removeOne(id: string): void {
    const name = tree.nodes[tree.indexOf(id)].name;
    const batch = engine.deselectSubtree(id, `从已选清单移除「${name}」子树`);
    if (batch) showToast(`已移除「${name}」及其子树（批次 #${batch.id}，可撤销）`);
    const next = new Set(chosenIds);
    next.delete(id);
    chosenIds = next;
  }

  function bulkRemove(): void {
    if (chosenIds.size === 0) return;
    const count = chosenIds.size;
    const batch = engine.removeSubtrees([...chosenIds], `批量移除 ${count} 个勾选子树`);
    chosenIds = new Set();
    if (batch) showToast(`已批量移除 ${count} 个勾选子树（批次 #${batch.id}，可撤销）`);
  }

  function clearAll(): void {
    const batch = engine.clearAll();
    chosenIds = new Set();
    if (batch) showToast(`已清空 ${formatNumber(batch.removed.length)} 个节点（可撤销恢复）`);
  }

  async function copyManifest(): Promise<void> {
    const lines = selectedIds.map((id) => {
      const node = tree.nodes[tree.indexOf(id)];
      return [node.name, node.code, node.path.join(' / ')].join('\t');
    });
    const text = lines.join('\n');
    try {
      await navigator.clipboard.writeText(text);
      showToast(`已复制 ${formatNumber(selectedIds.length)} 个已选节点清单（TSV）`);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      textarea.remove();
      showToast(`已复制 ${formatNumber(selectedIds.length)} 个已选节点清单（TSV）`);
    }
  }
</script>

<div class="side-body">
  <div class="panel-toolbar">
    <span class="panel-title">已选节点 · {formatNumber(selectedIds.length)}</span>
    <button type="button" class="btn btn-sm" disabled={empty} on:click={copyManifest}>复制清单</button>
    <button type="button" class="btn btn-sm btn-danger-ghost" disabled={empty} on:click={clearAll}>
      清空
    </button>
  </div>

  <div class="panel-scroll" bind:this={scrollEl} on:scroll={handleScroll}>
    {#if empty}
      <div class="empty-state">
        <div class="empty-icon">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M9 11l2 2 4-4.5M20 12a8 8 0 11-3.1-6.3" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
        </div>
        <h4>选择集为空</h4>
        <p>在左侧目录勾选节点，或搜索后使用「全选筛选结果」。<br />已选数量会实时显示在顶部。</p>
      </div>
    {:else}
      <div style="position:relative; height:{totalHeight}px">
        {#each visibleIds as id, offset (id)}
          {@const node = tree.nodes[tree.indexOf(id)]}
          <div
            class="sel-row"
            style="height:{ROW_H}px; transform: translateY({(startIndex + offset) * ROW_H}px); position:absolute; left:0; right:0; top:0;"
          >
            <input
              type="checkbox"
              class="sel-check"
              checked={chosenIds.has(id)}
              aria-label={`勾选 ${node.name} 用于批量移除`}
              on:change={() => toggleChosen(id)}
            />
            <button type="button" class="sel-info" title="在目录树中定位" on:click={() => onLocate(id)}>
              <span class="sel-name">{node.name}</span>
              <span class="sel-path">{node.path.length > 0 ? node.path.join(' / ') : '根数据域'}</span>
            </button>
            <button
              type="button"
              class="icon-btn danger"
              title="移除该节点及其整棵子树（可撤销）"
              aria-label={`移除 ${node.name} 子树`}
              on:click={() => removeOne(id)}
            >
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
                <path d="M3 3l8 8M11 3l-8 8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
              </svg>
            </button>
          </div>
        {/each}
      </div>
    {/if}
  </div>

  {#if chosenIds.size > 0}
    <div class="bulk-bar">
      <span>已勾选 {chosenIds.size} 个节点子树</span>
      <button type="button" class="btn btn-sm" on:click={() => (chosenIds = new Set())}>取消勾选</button>
      <button type="button" class="btn btn-sm btn-primary" on:click={bulkRemove}>批量移除</button>
    </div>
  {/if}
</div>
