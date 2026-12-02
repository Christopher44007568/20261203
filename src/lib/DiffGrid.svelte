<script lang="ts">
  import Icon from './Icon.svelte';
  import type { DiffStore } from './diff-store.svelte';
  import type { CellDiff, ColumnDef, RowDiff } from './types';
  import { diffIdForRow } from './diff';
  import { placementFromPointer } from './columns';
  import { formatCell, kindLabel } from './format';

  let { store }: { store: DiffStore } = $props();

  let scrollEl = $state<HTMLDivElement | null>(null);
  let draggingKey = $state<string | null>(null);

  const columnByKey = $derived(
    new Map<string, ColumnDef>(store.model.columns.map((column) => [column.key, column])),
  );
  const orderedColumns = $derived(
    store.columnOrder
      .map((key) => columnByKey.get(key))
      .filter((column): column is ColumnDef => Boolean(column)),
  );
  const navIndexById = $derived(new Map(store.navItems.map((item, index) => [item.diffId, index])));

  function cellFor(diff: RowDiff, key: string): CellDiff {
    return (
      diff.cells.find((cell) => cell.columnKey === key) ?? {
        columnKey: key,
        state: 'same' as const,
        oldValue: null,
        newValue: null,
      }
    );
  }

  function cellText(cell: CellDiff, column: ColumnDef | undefined): string {
    return cell.state === 'removed'
      ? formatCell(cell.oldValue, column)
      : formatCell(cell.newValue, column);
  }

  function isCurrent(diff: RowDiff): boolean {
    return store.currentDiffId === diffIdForRow(diff.rowId);
  }

  function onDragStart(event: DragEvent, key: string): void {
    draggingKey = key;
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', key);
    }
    store.setDragOver(key, 'before');
  }

  function onDragOver(event: DragEvent, key: string): void {
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
    const target = event.currentTarget as HTMLTableCellElement;
    const placement = placementFromPointer(target.getBoundingClientRect(), event.clientX);
    store.setDragOver(key, placement);
  }

  function onDrop(event: DragEvent, targetKey: string): void {
    event.preventDefault();
    const fromKey = event.dataTransfer?.getData('text/plain') || draggingKey;
    if (fromKey && fromKey !== targetKey) {
      store.dropColumn(fromKey, targetKey, store.dragPlacement);
    }
    draggingKey = null;
  }

  function onDragEnd(): void {
    draggingKey = null;
    store.setDragOver(null);
  }

  function onRowKeydown(event: KeyboardEvent, diff: RowDiff): void {
    if (diff.kind === 'same') return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      store.selectDiff(diffIdForRow(diff.rowId));
    }
  }

  // 当前差异变化后，把对应行滚动到滚动容器可视区域内。
  $effect(() => {
    const diffId = store.currentDiffId;
    if (!diffId || !scrollEl) return;
    const target = scrollEl.querySelector<HTMLElement>(`[data-diff-id="${diffId}"]`);
    target?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  });
</script>

<section class="grid-card" data-testid="diff-grid-card" aria-label="数据差异网格">
  <header class="grid-card-head">
    <h2>两版本数据差异网格</h2>
    <span class="grid-sub" data-testid="grid-row-count">
      显示 {store.gridRows.length} 行 · 当前过滤下 {store.navItems.length} 处差异
    </span>
    <div class="legend" aria-hidden="true">
      <span class="legend-item"><span class="legend-swatch added"></span>新增（仅 B）</span>
      <span class="legend-item"><span class="legend-swatch removed"></span>删除（仅 A）</span>
      <span class="legend-item"><span class="legend-swatch modified"></span>冲突/修改（A→B）</span>
    </div>
  </header>

  <div class="grid-scroll" bind:this={scrollEl} data-testid="grid-scroll">
    <table class={`diff-table ${store.pinned ? '' : 'pin-off'}`} data-testid="diff-table">
      <caption class="sr-only">
        版本 A（{store.dataset.versionA.label}）与版本 B（{store.dataset.versionB.label}）的逐行逐列差异
      </caption>
      <thead>
        <tr>
          <th class="status-head" scope="col" style="width: 86px">
            <div class="th-inner"><span class="th-label">状态</span></div>
          </th>
          {#each orderedColumns as column, colIndex (column.key)}
            {@const diffCount = store.model.stats.columnDiffCounts[column.key] ?? 0}
            {@const isId = column.key === store.dataset.idColumn || column.id === true}
            <th
              scope="col"
              class:col-id={isId}
              class:drag-over-before={store.dragOverKey === column.key && store.dragPlacement === 'before'}
              class:drag-over-after={store.dragOverKey === column.key && store.dragPlacement === 'after'}
              draggable="true"
              data-testid={`column-header-${column.key}`}
              data-column-key={column.key}
              title={column.hint ?? column.label}
              ondragstart={(event) => onDragStart(event, column.key)}
              ondragover={(event) => onDragOver(event, column.key)}
              ondrop={(event) => onDrop(event, column.key)}
              ondragend={onDragEnd}
            >
              <div class="th-inner">
                <span class="th-drag-handle" aria-hidden="true" title="拖拽重排列"><Icon name="drag" size={14} /></span>
                {#if isId}<span class="th-pin" title="标识列已固定"><Icon name="pin" size={14} /></span>{/if}
                <span class="th-label">{column.label}</span>
                {#if diffCount > 0}
                  <span class={`th-badge ${diffCount > 0 ? 'has-diff' : ''}`} data-testid={`col-badge-${column.key}`}>{diffCount}</span>
                {/if}
                <button
                  type="button"
                  class="th-move"
                  data-testid={`col-move-left-${column.key}`}
                  aria-label={`将列「${column.label}」向左移动`}
                  title="左移一列"
                  disabled={colIndex === 0}
                  onclick={(event) => { event.stopPropagation(); store.moveColumnBy(column.key, -1); }}
                ><Icon name="left" size={13} /></button>
                <button
                  type="button"
                  class="th-move"
                  data-testid={`col-move-right-${column.key}`}
                  aria-label={`将列「${column.label}」向右移动`}
                  title="右移一列"
                  disabled={colIndex === orderedColumns.length - 1}
                  onclick={(event) => { event.stopPropagation(); store.moveColumnBy(column.key, 1); }}
                ><Icon name="right" size={13} /></button>
              </div>
            </th>
          {/each}
        </tr>
      </thead>
      <tbody>
        {#each store.gridRows as diff (diff.rowId)}
          {@const current = isCurrent(diff)}
          {@const navIndex = navIndexById.get(diffIdForRow(diff.rowId)) ?? -1}
          <tr
            class={`row-${diff.kind} ${diff.kind === 'same' ? 'row-same' : 'diff-row'} ${current ? 'current-diff' : ''}`}
            data-row-id={diff.rowId}
            data-diff-id={diffIdForRow(diff.rowId)}
            data-row-kind={diff.kind}
            data-current={current ? 'true' : 'false'}
            data-diff-index={navIndex >= 0 ? String(navIndex) : undefined}
            tabindex={diff.kind === 'same' ? -1 : 0}
            aria-selected={current}
            aria-label={`${kindLabel(diff.kind)}行 ${diff.rowId}${current ? '，当前跳转差异' : ''}`}
            onclick={() => store.selectDiff(diffIdForRow(diff.rowId))}
            onkeydown={(event) => onRowKeydown(event, diff)}
          >
            <td class="status-cell">
              <span
                class={`kind-badge ${diff.kind}`}
                data-testid={`row-kind-${diff.rowId}`}
                title={diff.kind === 'modified' ? `两个版本均存在，${diff.changedColumns.length} 列内容不一致` : ''}
              ><span class="kind-dot" aria-hidden="true"></span>{kindLabel(diff.kind)}</span>
            </td>
            {#each orderedColumns as column (column.key)}
              {@const cell = cellFor(diff, column.key)}
              {@const isIdColumn = column.key === store.dataset.idColumn}
              <td
                class={`cell col-${column.key} cell-${cell.state} ${current && cell.state !== 'same' ? 'cell-current-cell' : ''}`}
                class:col-id={isIdColumn}
                data-column-key={column.key}
                data-cell-state={cell.state}
                data-testid={`cell-${diff.rowId}-${column.key}`}
                title={`${column.label}：${formatCell(cell.oldValue, column)} → ${formatCell(cell.newValue, column)}`}
              >
                {#if isIdColumn}
                  <span class="id-cell-text">{cellText(cell, column)}</span>
                {:else if cell.state === 'changed'}
                  <span class="cell-old">{formatCell(cell.oldValue, column)}</span>
                  <span class="cell-new">{formatCell(cell.newValue, column)}</span>
                {:else if cell.state === 'added'}
                  <span class="cell-new">{formatCell(cell.newValue, column)}</span>
                {:else if cell.state === 'removed'}
                  <span class="cell-old">{formatCell(cell.oldValue, column)}</span>
                {:else}
                  <span class="cell-new">{formatCell(cell.newValue, column)}</span>
                {/if}
              </td>
            {/each}
          </tr>
        {:else}
          <tr>
            <td colspan={orderedColumns.length + 1}>
              <div class="empty-state" data-testid="grid-empty">
                <div class="empty-icon" aria-hidden="true">🔍</div>
                <h3>当前过滤条件下没有匹配的行</h3>
                <p>试试切换差异类型、清除关键字，或关闭「只显示冲突」。</p>
              </div>
            </td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
</section>
