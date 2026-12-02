<script lang="ts">
  import { SIDE_LABEL, type Side } from '../types';
  import { store } from '../transfer/store.svelte';
  import {
    buildRows,
    clampIndex,
    rangeIdsBetween,
    type ItemRow,
    type FlatRow,
  } from '../transfer/rows';
  import VirtualList from './VirtualList.svelte';

  interface Props {
    side: Side;
    accent: string;
  }

  let { side, accent }: Props = $props();

  let listRef = $state<VirtualList | null>(null);
  let activeId = $state<string | null>(null);
  let anchorId = $state<string | null>(null);
  let dragDepth = 0;

  const query = $derived(store.queries[side]);
  const projects = $derived(store.projectsOn(side));
  const collapsedSet = $derived(store.collapsed[side]);
  const built = $derived(
    buildRows({ groups: store.groups, projects, query, collapsed: collapsedSet }),
  );
  const itemIds = $derived(built.itemIds);
  const selectedCount = $derived(store.selectedCount(side));
  const totalCount = $derived(projects.length);
  const visibleGroupCount = $derived(
    new Set(built.rows.filter((row) => row.kind === 'group').map((row) => row.groupId)).size,
  );
  const allGroupsCollapsed = $derived(
    store.groups.length > 0 && store.groups.every((group) => collapsedSet.has(group.id)),
  );
  const isDropTarget = $derived(store.dropTarget === side && store.dragFrom !== null && store.dragFrom !== side);
  const activeKey = $derived(activeId ? `item:${activeId}` : null);
  const activeDescendant = $derived(activeId ? `opt-${side}-${activeId}` : null);

  // Keep the cursor valid as filters / transfers change the row model.
  let previousIds: string[] = [];
  $effect(() => {
    const ids = built.itemIds;
    if (activeId !== null && !ids.includes(activeId)) {
      const previousIndex = previousIds.indexOf(activeId);
      const nextIndex = previousIndex === -1 ? 0 : Math.min(previousIndex, ids.length - 1);
      activeId = ids[nextIndex] ?? null;
    } else if (activeId === null && ids.length > 0) {
      activeId = ids[0];
    }
    previousIds = ids;
  });

  // New searches start from the top of the list.
  $effect(() => {
    store.queries[side];
    listRef?.scrollToTop();
  });

  function toggleQueryClear(): void {
    store.setQuery(side, '');
  }

  function toggleAllGroups(): void {
    store.setAllGroupsCollapsed(side, !allGroupsCollapsed);
  }

  function toggleRowSelection(row: ItemRow): void {
    store.toggleSelected(side, row.id);
    anchorId = row.id;
  }

  function handleRowClick(event: MouseEvent, row: ItemRow): void {
    activeId = row.id;
    if (event.shiftKey) {
      const anchor = anchorId ?? row.id;
      anchorId = anchor;
      store.addSelection(side, rangeIdsBetween(itemIds, anchor, row.id));
    } else if (event.ctrlKey || event.metaKey) {
      store.toggleSelected(side, row.id);
      anchorId = row.id;
    } else {
      toggleRowSelection(row);
    }
  }

  function moveCursor(delta: number, extend: boolean): void {
    const currentIndex = activeId ? itemIds.indexOf(activeId) : -1;
    const startIndex = currentIndex === -1 ? (delta > 0 ? -1 : itemIds.length) : currentIndex;
    const nextIndex = clampIndex(startIndex + delta, itemIds.length);
    const nextId = itemIds[nextIndex] ?? null;

    if (extend) {
      const rangeAnchor = anchorId ?? activeId ?? nextId;
      if (rangeAnchor && nextId) {
        store.addSelection(side, rangeIdsBetween(itemIds, rangeAnchor, nextId));
      }
    } else {
      anchorId = nextId;
    }
    activeId = nextId;
  }

  async function moveActiveWithKeyboard(): Promise<void> {
    const idsToMove = store.resolveMoveIds(side, activeId);
    if (idsToMove.length === 0) return;
    await store.transfer(idsToMove, side, 'keyboard');
  }

  function handleKeyDown(event: KeyboardEvent): void {
    // Let a focused group-header button handle its own Enter/Space activation.
    const targetElement = event.target as HTMLElement | null;
    if (
      targetElement?.closest('.group-row') &&
      (event.key === 'Enter' || event.key === ' ')
    ) {
      return;
    }

    if (event.ctrlKey || event.metaKey) {
      if (event.key.toLowerCase() === 'a') {
        event.preventDefault();
        store.addSelection(side, itemIds);
        if (activeId === null && itemIds[0]) activeId = itemIds[0];
        anchorId = activeId;
      }
      return;
    }

    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        moveCursor(1, event.shiftKey);
        break;
      case 'ArrowUp':
        event.preventDefault();
        moveCursor(-1, event.shiftKey);
        break;
      case 'Home':
        event.preventDefault();
        moveCursorTo(itemIds[0] ?? null, event.shiftKey);
        break;
      case 'End':
        event.preventDefault();
        moveCursorTo(itemIds[itemIds.length - 1] ?? null, event.shiftKey);
        break;
      case ' ':
        event.preventDefault();
        if (activeId) {
          store.toggleSelected(side, activeId);
          anchorId = activeId;
        }
        break;
      case 'Enter':
        event.preventDefault();
        void moveActiveWithKeyboard();
        break;
      case 'ArrowRight':
        if (side === 'left') {
          event.preventDefault();
          void moveActiveWithKeyboard();
        }
        break;
      case 'ArrowLeft':
        if (side === 'right') {
          event.preventDefault();
          void moveActiveWithKeyboard();
        }
        break;
      case 'Escape':
        event.preventDefault();
        if (query) store.setQuery(side, '');
        else store.clearSelection(side);
        break;
      default:
        break;
    }
  }

  function moveCursorTo(targetId: string | null, extend: boolean): void {
    if (!targetId) return;
    if (extend) {
      const rangeAnchor = anchorId ?? activeId ?? targetId;
      store.addSelection(side, rangeIdsBetween(itemIds, rangeAnchor, targetId));
    } else {
      anchorId = targetId;
    }
    activeId = targetId;
  }

  function handleDragStart(event: DragEvent, row: ItemRow): void {
    const moveIds = store.resolveMoveIds(side, row.id);
    store.beginDrag(side, moveIds);
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('application/x-transfer-ids', JSON.stringify(moveIds));
      event.dataTransfer.setData('text/plain', row.project.name);
    }
  }

  function handleDragEnd(): void {
    dragDepth = 0;
    store.endDrag();
  }

  function handleDragEnter(event: DragEvent): void {
    if (!store.dragFrom || store.dragFrom === side) return;
    event.preventDefault();
    dragDepth += 1;
    store.setDropTarget(side);
  }

  function handleDragOver(event: DragEvent): void {
    if (!store.dragFrom || store.dragFrom === side) return;
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
    store.setDropTarget(side);
  }

  function handleDragLeave(): void {
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0 && store.dropTarget === side) store.setDropTarget(null);
  }

  async function handleDrop(event: DragEvent): Promise<void> {
    event.preventDefault();
    dragDepth = 0;
    const from = store.dragFrom;
    let ids = store.dragIds;
    try {
      const raw = event.dataTransfer?.getData('application/x-transfer-ids');
      if (raw) {
        const parsed: unknown = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.every((value) => typeof value === 'string')) {
          ids = parsed as string[];
        }
      }
    } catch {
      // Fall back to the ids captured at drag start.
    }
    store.endDrag();
    if (!from || from === side || ids.length === 0) return;
    await store.transfer(ids, from, 'drag');
  }

  function priorityClass(priority: ItemRow['project']['priority']): string {
    return `priority priority-${priority.toLowerCase()}`;
  }
</script>

<div
  class="panel"
  class:drop-active={isDropTarget}
  data-side={side}
  role="region"
  aria-label={`${SIDE_LABEL[side]}项目列表（支持搜索、分组、多选与拖放）`}
  style={`--accent:${accent}`}
  ondragenter={handleDragEnter}
  ondragover={handleDragOver}
  ondragleave={handleDragLeave}
  ondrop={handleDrop}
>
  <header class="panel-head">
    <div class="panel-title-row">
      <h2 class="panel-title">
        <span class="side-dot" aria-hidden="true"></span>
        {SIDE_LABEL[side]}
      </h2>
      <span class="count-badge" title="当前栏项目总数">{totalCount.toLocaleString()}</span>
      <button
        type="button"
        class="mini-btn"
        onclick={toggleAllGroups}
        title={allGroupsCollapsed ? '展开全部分组' : '折叠全部分组'}
      >
        {allGroupsCollapsed ? '展开分组' : '折叠分组'}
      </button>
    </div>

    <div class="search-box">
      <span class="search-icon" aria-hidden="true">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round">
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.2-3.2" />
        </svg>
      </span>
      <input
        type="search"
        class="search-input"
        placeholder="搜索名称 / 编号 / 负责人 / 标签 / 分组"
        value={query}
        aria-label={`搜索${SIDE_LABEL[side]}`}
        oninput={(event) => store.setQuery(side, event.currentTarget.value)}
      />
      {#if query}
        <button type="button" class="search-clear" aria-label="清空搜索" onclick={toggleQueryClear}>×</button>
      {/if}
    </div>

    <div class="selection-row">
      <span class="selection-info">
        已选 <strong>{selectedCount.toLocaleString()}</strong> 项
        {#if query}
          <span class="filter-info">· 筛选结果 {itemIds.length.toLocaleString()} / {totalCount.toLocaleString()}</span>
        {/if}
      </span>
      <button
        type="button"
        class="mini-btn"
        disabled={selectedCount === 0}
        onclick={() => store.clearSelection(side)}
      >
        清空选择
      </button>
    </div>
  </header>

  <VirtualList
    bind:this={listRef}
    {built}
    {activeKey}
    {activeDescendant}
    ariaLabel={`${SIDE_LABEL[side]}项目列表`}
    onKeydown={handleKeyDown}
  >
    {#snippet rowSnippet(row: FlatRow)}
      {#if row.kind === 'group'}
        <button
          type="button"
          class="group-row"
          aria-expanded={!row.collapsed}
          onclick={() => store.toggleGroupCollapsed(side, row.groupId)}
          title={row.collapsed ? '展开分组' : '折叠分组'}
        >
          <span class="chevron" class:collapsed={row.collapsed} aria-hidden="true">▶</span>
          <span class="group-dot" style={`background:${row.color}`} aria-hidden="true"></span>
          <span class="group-name">{row.label}</span>
          <span class="group-count">{row.count}</span>
        </button>
      {:else}
        <!-- Keyboard handling is delegated to the listbox viewport via aria-activedescendant. -->
        <!-- svelte-ignore a11y_click_events_have_key_events -->
        <div
          class="item-row"
          id={`opt-${side}-${row.id}`}
          role="option"
          tabindex="-1"
          aria-selected={store.isSelected(side, row.id)}
          class:selected={store.isSelected(side, row.id)}
          class:active={activeId === row.id}
          data-item-id={row.id}
          draggable="true"
          ondragstart={(event) => handleDragStart(event, row)}
          ondragend={handleDragEnd}
          onclick={(event) => handleRowClick(event, row)}
          title={`${row.project.name}（${row.project.code}）· 拖拽到另一栏可转移`}
        >
          <button
            type="button"
            class="row-check"
            role="checkbox"
            aria-checked={store.isSelected(side, row.id)}
            aria-label={`选择 ${row.project.name}`}
            tabindex="-1"
            onclick={(event) => {
              event.stopPropagation();
              activeId = row.id;
              toggleRowSelection(row);
            }}
          >
            <span class="check-mark" aria-hidden="true">✓</span>
          </button>
          <div class="item-body">
            <div class="item-name-line">
              <span class="item-name">{row.project.name}</span>
              <span class={priorityClass(row.project.priority)}>{row.project.priority}</span>
            </div>
            <div class="item-meta-line">
              <code class="item-code">{row.project.code}</code>
              <span class="meta-owner">{row.project.owner}</span>
              <span class="meta-id">{row.project.id}</span>
              <span class="meta-progress" title={`进度 ${row.project.progress}%`}>
                <i style={`width:${row.project.progress}%`}></i>
              </span>
            </div>
          </div>
        </div>
      {/if}
    {/snippet}
  </VirtualList>

  <footer class="panel-foot">
    <span>{visibleGroupCount} 个分组 · {itemIds.length.toLocaleString()} 个可见项目</span>
    <span class="foot-hint">点击勾选 · Shift 连选 · 空格切换 · Enter 转移 · 可拖拽</span>
  </footer>
</div>

<style>
  .panel {
    display: flex;
    flex-direction: column;
    min-height: 0;
    min-width: 0;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 14px;
    box-shadow: var(--shadow-panel);
    overflow: hidden;
    transition: border-color 0.15s ease, box-shadow 0.15s ease;
  }

  .panel.drop-active {
    border-color: var(--accent, #4f7cff);
    box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent, #4f7cff) 22%, transparent),
      var(--shadow-panel);
  }

  .panel-head {
    padding: 14px 16px 10px;
    border-bottom: 1px solid var(--border-soft);
    background: linear-gradient(180deg, var(--surface-alt), var(--surface));
  }

  .panel-title-row {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .panel-title {
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 0;
    font-size: 15px;
    font-weight: 700;
    color: var(--text-primary);
    letter-spacing: 0.01em;
  }

  .side-dot {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background: var(--accent);
    box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 18%, transparent);
  }

  .count-badge {
    min-width: 34px;
    padding: 2px 8px;
    border-radius: 999px;
    background: var(--accent-soft);
    color: var(--accent);
    font-size: 12px;
    font-weight: 700;
    text-align: center;
    font-variant-numeric: tabular-nums;
  }

  .mini-btn {
    margin-left: auto;
    border: 1px solid var(--border);
    background: var(--surface);
    color: var(--text-secondary);
    font-size: 12px;
    line-height: 1;
    padding: 6px 10px;
    border-radius: 8px;
    cursor: pointer;
    transition: all 0.14s ease;
    white-space: nowrap;
  }

  .mini-btn:hover:not(:disabled) {
    border-color: var(--accent);
    color: var(--accent);
  }

  .mini-btn:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  .search-box {
    position: relative;
    margin-top: 10px;
    display: flex;
    align-items: center;
  }

  .search-icon {
    position: absolute;
    left: 10px;
    display: flex;
    color: var(--text-muted);
    pointer-events: none;
  }

  .search-input {
    width: 100%;
    height: 36px;
    padding: 0 30px 0 34px;
    border: 1px solid var(--border);
    border-radius: 10px;
    background: var(--input-bg);
    color: var(--text-primary);
    font-size: 13px;
    outline: none;
    transition: border-color 0.14s ease, box-shadow 0.14s ease;
  }

  .search-input::placeholder {
    color: var(--text-muted);
  }

  .search-input:focus {
    border-color: var(--accent);
    box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 16%, transparent);
  }

  .search-input::-webkit-search-cancel-button {
    display: none;
  }

  .search-clear {
    position: absolute;
    right: 6px;
    width: 24px;
    height: 24px;
    border: none;
    border-radius: 50%;
    background: var(--border);
    color: #fff;
    font-size: 15px;
    line-height: 1;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .search-clear:hover {
    background: var(--text-muted);
  }

  .selection-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-top: 8px;
    font-size: 12.5px;
    color: var(--text-secondary);
  }

  .selection-info strong {
    color: var(--accent);
    font-variant-numeric: tabular-nums;
  }

  .filter-info {
    color: var(--text-muted);
  }

  .panel-foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding: 8px 16px;
    border-top: 1px solid var(--border-soft);
    font-size: 11.5px;
    color: var(--text-muted);
    background: var(--surface-alt);
    white-space: nowrap;
  }

  .foot-hint {
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .group-row {
    height: 100%;
    width: 100%;
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 0 12px;
    border: 0;
    border-bottom: 1px solid var(--border-soft);
    font-family: inherit;
    text-align: left;
    cursor: pointer;
    user-select: none;
    background: var(--group-bg);
    font-size: 12.5px;
    font-weight: 700;
    color: var(--text-secondary);
  }

  .group-row:hover {
    background: var(--group-bg-hover);
  }

  .chevron {
    font-size: 9px;
    color: var(--text-muted);
    transition: transform 0.16s ease;
    transform: rotate(90deg);
    width: 10px;
  }

  .chevron.collapsed {
    transform: rotate(0deg);
  }

  .group-dot {
    width: 8px;
    height: 8px;
    border-radius: 3px;
    flex: none;
  }

  .group-name {
    flex: 1;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .group-count {
    font-size: 11px;
    font-weight: 600;
    color: var(--text-muted);
    background: var(--surface);
    border: 1px solid var(--border-soft);
    padding: 1px 7px;
    border-radius: 999px;
    font-variant-numeric: tabular-nums;
  }

  .item-row {
    height: 100%;
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 0 12px;
    cursor: grab;
    border-bottom: 1px solid var(--border-soft);
    background: var(--surface);
    transition: background 0.1s ease;
  }

  .item-row:hover {
    background: var(--row-hover);
  }

  .item-row.active {
    background: var(--row-active);
    box-shadow: inset 3px 0 0 var(--accent);
  }

  .item-row.selected {
    background: var(--row-selected);
  }

  .item-row.selected.active {
    background: var(--row-selected-active);
  }

  .item-row:active {
    cursor: grabbing;
  }

  .row-check {
    flex: none;
    width: 18px;
    height: 18px;
    border-radius: 6px;
    border: 1.5px solid var(--checkbox-border);
    background: var(--surface);
    padding: 0;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: all 0.12s ease;
  }

  .item-row.selected .row-check {
    background: var(--accent);
    border-color: var(--accent);
  }

  .check-mark {
    color: #fff;
    font-size: 11px;
    font-weight: 900;
    opacity: 0;
    transform: scale(0.5);
    transition: all 0.12s ease;
  }

  .item-row.selected .check-mark {
    opacity: 1;
    transform: scale(1);
  }

  .item-body {
    flex: 1;
    min-width: 0;
  }

  .item-name-line {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .item-name {
    font-size: 13.5px;
    font-weight: 600;
    color: var(--text-primary);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .priority {
    flex: none;
    font-size: 10.5px;
    font-weight: 800;
    padding: 1px 6px;
    border-radius: 5px;
    letter-spacing: 0.04em;
  }

  .priority-p0 {
    color: #b91c1c;
    background: #fee2e2;
  }

  .priority-p1 {
    color: #b45309;
    background: #fef3c7;
  }

  .priority-p2 {
    color: #475569;
    background: #e2e8f0;
  }

  .item-meta-line {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-top: 2px;
    font-size: 11.5px;
    color: var(--text-muted);
    min-width: 0;
  }

  .item-code {
    font-family: var(--mono);
    font-size: 11px;
    color: var(--text-secondary);
    background: var(--border-soft);
    padding: 0 5px;
    border-radius: 4px;
  }

  .meta-owner {
    white-space: nowrap;
  }

  .meta-id {
    font-family: var(--mono);
    font-size: 10.5px;
    opacity: 0.8;
    white-space: nowrap;
  }

  .meta-progress {
    position: relative;
    flex: none;
    width: 52px;
    height: 4px;
    border-radius: 2px;
    background: var(--border-soft);
    overflow: hidden;
    margin-left: auto;
  }

  .meta-progress i {
    position: absolute;
    inset: 0 auto 0 0;
    border-radius: 2px;
    background: linear-gradient(90deg, var(--accent), color-mix(in srgb, var(--accent) 55%, #22c55e));
  }

  @media (max-width: 1100px) {
    .meta-id,
    .foot-hint {
      display: none;
    }
  }
</style>
