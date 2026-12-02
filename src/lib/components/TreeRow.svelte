<script lang="ts">
  import { activeTab, engine, explainId, toggleExpanded } from '../state';
  import { TYPE_LABEL } from '../catalog/types';
  import type { FlatRow } from '../catalog/treeIndex';
  import Highlight from './Highlight.svelte';
  import TriCheckbox from './TriCheckbox.svelte';

  export let row: FlatRow;
  export let query = '';
  export let highlighted = false;
  export let filtering = false;

  function check(): void {
    engine.toggle(row.id);
  }

  function chevron(): void {
    if (!filtering && row.hasChildren) toggleExpanded(row.id);
  }

  function explain(): void {
    explainId.set(row.id);
    activeTab.set('explain');
  }
</script>

<div
  class="tree-row"
  class:row-highlight={highlighted}
  style="padding-left:{8 + row.depth * 18}px"
  role="treeitem"
  aria-level={row.depth + 1}
  aria-selected={$engine.isSelected(row.id)}
  aria-expanded={row.hasChildren ? row.expanded : undefined}
>
  <button
    type="button"
    class="chevron"
    disabled={!row.hasChildren || filtering}
    aria-label={row.expanded ? '折叠' : '展开'}
    on:click={(event) => {
      event.stopPropagation();
      chevron();
    }}
  >
    {#if row.hasChildren}
      <svg
        class:open={row.expanded}
        width="12"
        height="12"
        viewBox="0 0 12 12"
        fill="none"
        aria-hidden="true"
      >
        <path d="M4.5 2.5L8 6l-3.5 3.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
      </svg>
    {:else}
      <span class="leaf-dot" aria-hidden="true"></span>
    {/if}
  </button>

  <TriCheckbox state={$engine.stateOfId(row.id)} label={row.name} onToggle={check} />

  <button
    type="button"
    class="row-label"
    title={`${row.name}（${row.code}）`}
    on:click={check}
  >
    <span class="row-name">
      <Highlight text={row.name} {query} />
    </span>
    <span class="type-badge" data-type={row.type}>{TYPE_LABEL[row.type]}</span>
    <span class="row-code">{row.code}</span>
  </button>

  <button
    type="button"
    class="explain-btn"
    title="查看该节点的选择依据"
    aria-label={`解释 ${row.name} 的选择状态`}
    on:click={(event) => {
      event.stopPropagation();
      explain();
    }}
  >
    ?
  </button>
</div>
