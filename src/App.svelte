<script lang="ts">
  import { onMount } from 'svelte';
  import { tick } from 'svelte';

  import SelectionBar from './lib/components/SelectionBar.svelte';
  import Toolbar from './lib/components/Toolbar.svelte';
  import VirtualTree from './lib/components/VirtualTree.svelte';
  import HistoryPanel from './lib/components/HistoryPanel.svelte';
  import SelectedPanel from './lib/components/SelectedPanel.svelte';
  import ExplainPanel from './lib/components/ExplainPanel.svelte';

  import {
    activeTab,
    expandedIds,
    engine,
    explainId,
    flatResult,
    formatNumber,
    query,
    tree
  } from './lib/state';
  import { toast } from './lib/toast';

  interface TreeApi {
    scrollToId: (id: string) => void;
  }
  let treeRef: TreeApi | null = null;

  $: result = $flatResult;

  async function locateNode(id: string): Promise<void> {
    query.set('');
    const index = tree.indexOf(id);
    const ancestorIds = tree.ancestorChain(index).map((i) => tree.idAt(i));
    expandedIds.update((currentSet) => new Set([...currentSet, ...ancestorIds]));
    explainId.set(id);
    await tick();
    requestAnimationFrame(() => treeRef?.scrollToId(id));
  }

  function handleKeydown(event: KeyboardEvent): void {
    const mod = event.ctrlKey || event.metaKey;
    if (!mod) return;
    const key = event.key.toLowerCase();
    if (key === 'z' && !event.shiftKey) {
      event.preventDefault();
      engine.undo();
    } else if ((key === 'z' && event.shiftKey) || key === 'y') {
      event.preventDefault();
      engine.redo();
    }
  }

  onMount(() => {
    window.addEventListener('keydown', handleKeydown);
    return () => window.removeEventListener('keydown', handleKeydown);
  });

  const legendStates = [
    { cls: 'on', label: '全选' },
    { cls: 'mix', label: '半选（部分后代）' },
    { cls: '', label: '未选' }
  ];
</script>

<div class="app-shell">
  <header class="app-header">
    <div class="brand-mark" aria-hidden="true">
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
        <path
          d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z"
          stroke="currentColor"
          stroke-width="1.7"
          stroke-linejoin="round"
        />
        <path d="M12 12l8-4.5M12 12v9M12 12L4 7.5" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" />
      </svg>
    </div>
    <div>
      <h1 class="app-title">数据目录树多选器</h1>
      <p class="app-subtitle">父子级联 · 半选状态 · 跨筛选保持选择 · 批次撤销（Svelte + TypeScript）</p>
    </div>
    <div class="header-badges">
      <span class="chip"><span class="dot"></span>{formatNumber(tree.n)} 个目录节点</span>
      <span class="chip">10 个数据域 · 4 级层级</span>
      <span class="chip">Ctrl+Z 批量撤销</span>
    </div>
  </header>

  <SelectionBar />

  <main class="workspace">
    <section class="card tree-card" aria-label="数据目录树">
      <Toolbar />
      <VirtualTree
        bind:this={treeRef}
        rows={result.rows}
        query={$query}
        filtering={result.filtering}
      />
      <div class="tree-footer">
        {#each legendStates as legend (legend.label)}
          <span class="legend-item">
            <span class="legend-box {legend.cls}" aria-hidden="true"></span>
            {legend.label}
          </span>
        {/each}
        <span style="margin-left:auto">
          可见 {formatNumber(result.rows.length)} 行
          {#if result.filtering} · 匹配 {formatNumber(result.matchedCount)} 个节点{/if}
        </span>
      </div>
    </section>

    <aside class="card side-card" aria-label="选择与历史面板">
      <div class="side-tabs" role="tablist">
        <button
          type="button"
          class="side-tab"
          class:active={$activeTab === 'selected'}
          role="tab"
          aria-selected={$activeTab === 'selected'}
          on:click={() => activeTab.set('selected')}
        >
          已选
          <span class="tab-badge">{formatNumber($engine.selectedCount)}</span>
        </button>
        <button
          type="button"
          class="side-tab"
          class:active={$activeTab === 'history'}
          role="tab"
          aria-selected={$activeTab === 'history'}
          on:click={() => activeTab.set('history')}
        >
          操作历史
          <span class="tab-badge">{$engine.undoStack.length}</span>
        </button>
        <button
          type="button"
          class="side-tab"
          class:active={$activeTab === 'explain'}
          role="tab"
          aria-selected={$activeTab === 'explain'}
          on:click={() => activeTab.set('explain')}
        >
          选择说明
        </button>
      </div>

      {#if $activeTab === 'selected'}
        <SelectedPanel onLocate={locateNode} />
      {:else if $activeTab === 'history'}
        <HistoryPanel onLocate={locateNode} />
      {:else}
        <ExplainPanel onLocate={locateNode} />
      {/if}
    </aside>
  </main>

  {#if $toast}
    <div class="toast" role="status" aria-live="polite">{$toast}</div>
  {/if}
</div>
