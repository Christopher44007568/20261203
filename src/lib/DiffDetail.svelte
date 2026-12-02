<script lang="ts">
  import Icon from './Icon.svelte';
  import type { DiffStore } from './diff-store.svelte';
  import type { ColumnDef } from './types';
  import { formatCell, kindLabel } from './format';

  let { store }: { store: DiffStore } = $props();

  const columnByKey = $derived(
    new Map<string, ColumnDef>(store.model.columns.map((column) => [column.key, column])),
  );

  // 详情中只列出有差异的列（按规范列顺序，与展示列顺序无关）。
  const changeCells = $derived(
    (store.currentRow?.cells ?? []).filter((cell) => cell.state !== 'same'),
  );
</script>

<aside class="detail-card" data-testid="diff-detail" aria-label="当前差异详情">
  <header class="detail-head">
    <div class="dh-top">
      <h2>差异详情</h2>
      {#if store.currentNav}
        <span class={`kind-badge ${store.currentNav.kind}`} data-testid="detail-kind">
          <span class="kind-dot" aria-hidden="true"></span>{kindLabel(store.currentNav.kind)}
        </span>
      {/if}
    </div>
    {#if store.currentRow && store.currentNav}
      <p class="detail-id" data-testid="detail-row-id">{store.currentRow.rowId}</p>
      <p class="detail-index" data-testid="detail-index">
        当前第 <strong>{store.currentIndex + 1}</strong> / {store.navItems.length} 处差异
        · 共 {store.currentNav.changeCount} 个列级差异
      </p>
    {:else}
      <p class="detail-id" data-testid="detail-row-id">无选中差异</p>
      <p class="detail-index">调整过滤条件后可查看差异明细</p>
    {/if}
  </header>

  <div class="detail-body">
    {#if store.currentRow && store.currentNav}
      {#each changeCells as cell (cell.columnKey)}
        {@const column = columnByKey.get(cell.columnKey)}
        <div class="change-row" data-testid={`detail-change-${cell.columnKey}`} data-column-key={cell.columnKey}>
          <div class="change-col">
            <span>{column?.label ?? cell.columnKey}</span>
            <span class={`cc-state ${cell.state}`} data-testid={`detail-state-${cell.columnKey}`}>
              {cell.state === 'changed' ? '修改' : cell.state === 'added' ? '新增列值' : '删除列值'}
            </span>
          </div>
          <div class="value-pair">
            <div class="value-box old" data-testid={`detail-old-${cell.columnKey}`}>
              <span class="vb-tag">版本 A · 旧</span>
              {formatCell(cell.oldValue, column)}
            </div>
            <div class="value-arrow" aria-hidden="true"><Icon name="right" size={15} /></div>
            <div class="value-box new" data-testid={`detail-new-${cell.columnKey}`}>
              <span class="vb-tag">版本 B · 新</span>
              {formatCell(cell.newValue, column)}
            </div>
          </div>
        </div>
      {/each}
      {#if changeCells.length === 0}
        <p class="detail-empty">该行没有列级差异。</p>
      {/if}
    {:else}
      <div class="detail-empty" data-testid="detail-empty">
        <Icon name="conflict" size={28} />
        <p style="margin: 8px 0 0">当前过滤条件下没有可跳转的差异。</p>
      </div>
    {/if}
  </div>
</aside>
