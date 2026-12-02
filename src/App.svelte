<script lang="ts">
  import { onMount } from 'svelte';
  import {
    ArrowDown,
    ArrowUp,
    ArrowUpDown,
    Check,
    ChevronDown,
    CircleCheck,
    Clock3,
    CloudCheck,
    Columns3,
    Copy,
    Ellipsis,
    Funnel,
    Gauge,
    Pencil,
    Redo2,
    RotateCcw,
    Save,
    Search,
    Share2,
    Sparkles,
    Table2,
    Trash,
    TriangleExclamationPoint,
    Undo2,
    X,
  } from '@lucide/svelte';
  import ColumnDrawer from './lib/components/ColumnDrawer.svelte';
  import DataTable from './lib/components/DataTable.svelte';
  import FilterDrawer from './lib/components/FilterDrawer.svelte';
  import Modal from './lib/components/Modal.svelte';
  import Sidebar from './lib/components/Sidebar.svelte';
  import VersionDrawer from './lib/components/VersionDrawer.svelte';
  import { rows } from './lib/data';
  import { loadState, saveState } from './lib/storage';
  import type {
    ColumnDef,
    Density,
    FilterRule,
    MissingReferences,
    TableView,
    ViewConfig,
    ViewVersion,
  } from './lib/types';
  import {
    applyFilters,
    applySort,
    clone,
    createId,
    densityLabel,
    getMissingReferences,
    missingReferenceCount,
    operatorLabel,
  } from './lib/utils';

  type ModalKind = 'unsaved' | 'rename' | 'reset' | 'repair' | 'delete-column' | null;
  type ToastTone = 'success' | 'info' | 'warning';

  const initialState = loadState();

  let views = initialState.views;
  let columns = initialState.columns;
  let deletedColumns = initialState.deletedColumns;
  let activeViewId = initialState.activeViewId;
  let draft = initialState.draft;
  let dirty = initialState.dirty;
  let undoStack = initialState.undoStack;
  let redoStack = initialState.redoStack;

  let mounted = false;
  let searchQuery = '';
  let filterOpen = false;
  let columnsOpen = false;
  let versionsOpen = false;
  let modal: ModalKind = null;
  let pendingSwitchId: string | null = null;
  let renameValue = '';
  let renameError = '';
  let deleteTarget: ColumnDef | null = null;
  let viewMenuOpen = false;
  let toast: { id: number; message: string; tone: ToastTone } | null = null;
  let toastTimer: ReturnType<typeof setTimeout> | null = null;

  $: activeView = views.find((view) => view.id === activeViewId) ?? views[0];
  $: validColumnIds = new Set(columns.map((column) => column.id));
  $: orderedColumns = draft.columnOrder
    .map((id) => columns.find((column) => column.id === id))
    .filter((column): column is ColumnDef => Boolean(column));
  $: missing = getMissingReferences(draft, columns);
  $: repairCount = missingReferenceCount(missing);
  $: allColumns = [...columns, ...deletedColumns];
  $: missingDetails = buildMissingDetails(missing, draft, allColumns);
  $: effectiveFilters = draft.filters.filter((filter) => validColumnIds.has(filter.columnId));
  $: filteredRows = applyFilters(rows, effectiveFilters);
  $: searchedRows = searchQuery.trim()
    ? filteredRows.filter((row) =>
        Object.values(row).some((value) =>
          String(value).toLocaleLowerCase('zh-CN').includes(searchQuery.trim().toLocaleLowerCase('zh-CN')),
        ),
      )
    : filteredRows;
  $: visibleRows = applySort(
    searchedRows,
    draft.sort && validColumnIds.has(draft.sort.columnId) ? draft.sort : null,
  );
  $: changedParts = buildChangedParts(activeView, draft);
  $: pendingTarget = views.find((view) => view.id === pendingSwitchId) ?? null;
  $: activeMrr = rows.filter((row) => row.status === '活跃').reduce((total, row) => total + row.mrr, 0);
  $: activeCount = rows.filter((row) => row.status === '活跃').length;
  $: renewalCount = rows.filter((row) => row.status === '流失风险' || row.status === '已暂停').length;
  $: sortColumn = draft.sort
    ? allColumns.find((column) => column.id === draft.sort?.columnId)
    : undefined;

  $: if (mounted) {
    saveState({
      schemaVersion: 1,
      views,
      columns,
      deletedColumns,
      activeViewId,
      draft,
      dirty,
      undoStack,
      redoStack,
    });
  }

  onMount(() => {
    mounted = true;
    const handleKeydown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const editing =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        target?.isContentEditable;
      const modifier = event.metaKey || event.ctrlKey;

      if (modifier && event.key.toLowerCase() === 's') {
        event.preventDefault();
        saveCurrentView();
        return;
      }
      if (modifier && event.key.toLowerCase() === 'd') {
        event.preventDefault();
        duplicateView();
        return;
      }
      if (modifier && event.key.toLowerCase() === 'z' && !editing) {
        event.preventDefault();
        event.shiftKey ? redo() : undo();
        return;
      }
      if (event.key === 'Escape') {
        if (modal) closeModal();
        else if (filterOpen || columnsOpen || versionsOpen) closeDrawers();
      }
    };
    window.addEventListener('keydown', handleKeydown);
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Element | null;
      if (!target?.closest('.view-menu') && !target?.closest('.toolbar-more')) {
        viewMenuOpen = false;
      }
    };
    window.addEventListener('pointerdown', handlePointerDown);
    return () => {
      window.removeEventListener('keydown', handleKeydown);
      window.removeEventListener('pointerdown', handlePointerDown);
    };
  });

  function buildMissingDetails(
    refs: MissingReferences,
    config: ViewConfig,
    definitions: ColumnDef[],
  ): { label: string; type: string; detail: string }[] {
    const details = refs.columns.map((id) => ({
      label: definitions.find((column) => column.id === id)?.label ?? id,
      type: '列顺序',
      detail: '该列已不在数据源中',
    }));
    refs.filters.forEach((filterId) => {
      const filter = config.filters.find((item) => item.id === filterId);
      if (!filter) return;
      details.push({
        label: definitions.find((column) => column.id === filter.columnId)?.label ?? filter.columnId,
        type: '筛选条件',
        detail: `${operatorLabel(filter.operator)} ${filter.value}`,
      });
    });
    if (refs.sort) {
      details.push({
        label: definitions.find((column) => column.id === refs.sort)?.label ?? refs.sort,
        type: '排序规则',
        detail: '无法对已删除列排序',
      });
    }
    return details;
  }

  function buildChangedParts(view: TableView, config: ViewConfig): string[] {
    const saved = view.config;
    const changed: string[] = [];
    if (JSON.stringify(saved.sort) !== JSON.stringify(config.sort)) changed.push('排序');
    if (JSON.stringify(saved.filters) !== JSON.stringify(config.filters)) changed.push('筛选');
    if (JSON.stringify(saved.columnOrder) !== JSON.stringify(config.columnOrder)) changed.push('列顺序');
    if (saved.density !== config.density) changed.push('密度');
    return changed;
  }

  function notify(message: string, tone: ToastTone = 'success') {
    if (toastTimer) clearTimeout(toastTimer);
    toast = { id: Date.now(), message, tone };
    toastTimer = setTimeout(() => {
      toast = null;
      toastTimer = null;
    }, 3000);
  }

  function closeDrawers() {
    filterOpen = false;
    columnsOpen = false;
    versionsOpen = false;
  }

  function closeModal() {
    modal = null;
    pendingSwitchId = null;
    deleteTarget = null;
    renameError = '';
  }

  function makeSnapshot(label: string) {
    return {
      id: createId('undo'),
      label,
      at: new Date().toISOString(),
      views: clone(views),
      columns: clone(columns),
      deletedColumns: clone(deletedColumns),
      activeViewId,
      draft: clone(draft),
      dirty,
    };
  }

  function capture(label: string) {
    undoStack = [...undoStack, makeSnapshot(label)].slice(-30);
    redoStack = [];
  }

  function restoreSnapshot(snapshot: ReturnType<typeof makeSnapshot>) {
    views = clone(snapshot.views);
    columns = clone(snapshot.columns);
    deletedColumns = clone(snapshot.deletedColumns);
    activeViewId = snapshot.activeViewId;
    draft = clone(snapshot.draft);
    dirty = snapshot.dirty;
  }

  function undo() {
    const snapshot = undoStack[undoStack.length - 1];
    if (!snapshot) return;
    redoStack = [...redoStack, makeSnapshot(snapshot.label)].slice(-30);
    undoStack = undoStack.slice(0, -1);
    restoreSnapshot(snapshot);
    notify(`已撤销：${snapshot.label}`, 'info');
  }

  function redo() {
    const snapshot = redoStack[redoStack.length - 1];
    if (!snapshot) return;
    undoStack = [...undoStack, makeSnapshot(snapshot.label)].slice(-30);
    redoStack = redoStack.slice(0, -1);
    restoreSnapshot(snapshot);
    notify(`已重做：${snapshot.label}`, 'info');
  }

  function switchToView(id: string) {
    const nextView = views.find((view) => view.id === id);
    if (!nextView) return;
    activeViewId = id;
    draft = clone(nextView.config);
    dirty = false;
    searchQuery = '';
    closeDrawers();
  }

  function requestSwitch(id: string) {
    if (id === activeViewId) return;
    if (dirty) {
      pendingSwitchId = id;
      modal = 'unsaved';
      return;
    }
    switchToView(id);
  }

  function saveCurrentView(showToast = true): boolean {
    if (repairCount > 0) {
      modal = 'repair';
      notify('请先修复失效列引用，再保存视图', 'warning');
      return false;
    }
    if (!dirty) return true;

    capture('保存视图配置');
    const savedAt = new Date().toISOString();
    const nextVersion = activeView.version + 1;
    const snapshot: ViewVersion = {
      version: nextVersion,
      savedAt,
      config: clone(draft),
      note: '手动保存视图配置',
    };
    views = views.map((view) =>
      view.id === activeViewId
        ? {
            ...view,
            config: clone(draft),
            version: nextVersion,
            updatedAt: savedAt,
            versions: [snapshot, ...view.versions].slice(0, 12),
          }
        : view,
    );
    dirty = false;
    viewMenuOpen = false;
    if (showToast) notify(`视图已保存为 v${nextVersion}`);
    return true;
  }

  function saveAndSwitch() {
    const targetId = pendingSwitchId;
    if (!targetId) return;
    const saved = saveCurrentView(false);
    if (!saved) return;
    modal = null;
    pendingSwitchId = null;
    switchToView(targetId);
    notify('当前更改已保存，已切换视图');
  }

  function discardAndSwitch() {
    const targetId = pendingSwitchId;
    if (!targetId) return;
    modal = null;
    pendingSwitchId = null;
    switchToView(targetId);
    notify('已放弃当前未保存的更改', 'info');
  }

  function setDensity(density: Density) {
    if (density === draft.density) return;
    capture('调整表格密度');
    draft = { ...draft, density };
    dirty = true;
  }

  function toggleSort(columnId: string) {
    capture('调整排序');
    if (draft.sort?.columnId !== columnId) {
      draft = { ...draft, sort: { columnId, direction: 'asc' } };
    } else if (draft.sort.direction === 'asc') {
      draft = { ...draft, sort: { columnId, direction: 'desc' } };
    } else {
      draft = { ...draft, sort: null };
    }
    dirty = true;
  }

  function clearSort() {
    if (!draft.sort) return;
    capture('清除排序');
    draft = { ...draft, sort: null };
    dirty = true;
  }

  function addFilter(filter: FilterRule) {
    capture('添加筛选条件');
    draft = { ...draft, filters: [...draft.filters, filter] };
    dirty = true;
    notify('筛选条件已添加');
  }

  function removeFilter(filterId: string) {
    capture('移除筛选条件');
    draft = { ...draft, filters: draft.filters.filter((filter) => filter.id !== filterId) };
    dirty = true;
  }

  function clearAllQuery() {
    if (!draft.filters.length && !draft.sort) return;
    capture('清除全部筛选与排序');
    draft = { ...draft, filters: [], sort: null };
    dirty = true;
  }

  function moveColumnByDrop(sourceId: string, targetId: string) {
    if (sourceId === targetId) return;
    const nextOrder = [...draft.columnOrder];
    const sourceIndex = nextOrder.indexOf(sourceId);
    if (sourceIndex < 0) return;
    nextOrder.splice(sourceIndex, 1);
    const targetIndex = nextOrder.indexOf(targetId);
    if (targetIndex < 0) return;
    nextOrder.splice(targetIndex, 0, sourceId);
    capture('调整列顺序');
    draft = { ...draft, columnOrder: nextOrder };
    dirty = true;
  }

  function moveColumnByDirection(columnId: string, direction: -1 | 1) {
    const visibleIds = draft.columnOrder.filter((id) => validColumnIds.has(id));
    const missingIds = draft.columnOrder.filter((id) => !validColumnIds.has(id));
    const index = visibleIds.indexOf(columnId);
    const targetIndex = index + direction;
    if (index < 0 || targetIndex < 0 || targetIndex >= visibleIds.length) return;
    [visibleIds[index], visibleIds[targetIndex]] = [visibleIds[targetIndex], visibleIds[index]];
    capture('调整列顺序');
    draft = { ...draft, columnOrder: [...visibleIds, ...missingIds] };
    dirty = true;
  }

  function requestDeleteColumn(column: ColumnDef) {
    deleteTarget = column;
    columnsOpen = false;
    modal = 'delete-column';
  }

  function confirmDeleteColumn() {
    if (!deleteTarget) return;
    const target = deleteTarget;
    capture(`删除列「${target.label}」`);
    columns = columns.filter((column) => column.id !== target.id);
    deletedColumns = [...deletedColumns.filter((column) => column.id !== target.id), target];
    dirty = true;
    modal = null;
    deleteTarget = null;
    notify('列已删除，引用它的视图已标记为待修复', 'warning');
  }

  function restoreColumn(columnId: string) {
    const column = deletedColumns.find((item) => item.id === columnId);
    if (!column) return;
    capture(`恢复列「${column.label}」`);
    columns = [...columns, column];
    deletedColumns = deletedColumns.filter((item) => item.id !== columnId);
    notify(`已恢复「${column.label}」，失效引用已重新生效`);
  }

  function repairView() {
    capture('修复失效列引用');
    draft = {
      ...draft,
      columnOrder: draft.columnOrder.filter((id) => validColumnIds.has(id)),
      filters: draft.filters.filter((filter) => validColumnIds.has(filter.columnId)),
      sort: draft.sort && validColumnIds.has(draft.sort.columnId) ? draft.sort : null,
    };
    dirty = true;
    modal = null;
    notify('已移除失效引用，请保存视图以生成新版本');
  }

  function openRename() {
    renameValue = activeView.name;
    renameError = '';
    viewMenuOpen = false;
    modal = 'rename';
  }

  function renameView() {
    const nextName = renameValue.trim();
    if (!nextName) {
      renameError = '视图名称不能为空';
      return;
    }
    if (views.some((view) => view.id !== activeViewId && view.name === nextName)) {
      renameError = '已存在同名视图，请换一个名称';
      return;
    }
    capture('重命名视图');
    views = views.map((view) => (view.id === activeViewId ? { ...view, name: nextName } : view));
    modal = null;
    renameError = '';
    notify('视图已重命名');
  }

  function openReset() {
    viewMenuOpen = false;
    modal = 'reset';
  }

  function restoreDefault() {
    capture('恢复默认配置');
    const nextConfig = clone(activeView.defaultConfig);
    nextConfig.columnOrder = [
      ...nextConfig.columnOrder.filter((id) => validColumnIds.has(id)),
      ...columns.map((column) => column.id).filter((id) => !nextConfig.columnOrder.includes(id)),
    ];
    nextConfig.filters = nextConfig.filters.filter((filter) => validColumnIds.has(filter.columnId));
    if (nextConfig.sort && !validColumnIds.has(nextConfig.sort.columnId)) nextConfig.sort = null;
    draft = nextConfig;
    dirty = true;
    modal = null;
    notify('已恢复默认配置，保存后生成新版本');
  }

  function uniqueName(base: string): string {
    if (!views.some((view) => view.name === base)) return base;
    let counter = 2;
    while (views.some((view) => view.name === `${base} ${counter}`)) counter += 1;
    return `${base} ${counter}`;
  }

  function duplicateView() {
    const source = activeView;
    const now = new Date().toISOString();
    const copiedConfig = clone(source.config);
    const name = uniqueName(`${source.name} 副本`);
    const newView: TableView = {
      id: createId('view'),
      name,
      description: `${source.description} · 复制自 ${source.name}`,
      config: copiedConfig,
      defaultConfig: clone(source.defaultConfig),
      version: 1,
      updatedAt: now,
      versions: [
        {
          version: 1,
          savedAt: now,
          config: clone(copiedConfig),
          note: `复制自「${source.name}」版本 ${source.version}`,
        },
      ],
    };
    capture('复制视图');
    views = [...views, newView];
    viewMenuOpen = false;
    if (dirty) {
      notify('已复制已保存版本，当前未保存的更改仍保留', 'info');
    } else {
      switchToView(newView.id);
      notify(`已复制为「${name}」`);
    }
  }

  function createNewView() {
    if (dirty) {
      notify('请先保存或放弃当前更改，再新建视图', 'warning');
      return;
    }
    const now = new Date().toISOString();
    const config: ViewConfig = {
      sort: null,
      filters: [],
      columnOrder: columns.map((column) => column.id),
      density: 'comfortable',
    };
    const newView: TableView = {
      id: createId('view'),
      name: uniqueName('未命名视图'),
      description: '从空白配置开始的自定义视图',
      config,
      defaultConfig: clone(config),
      version: 1,
      updatedAt: now,
      versions: [
        { version: 1, savedAt: now, config: clone(config), note: '创建空白视图' },
      ],
    };
    capture('新建视图');
    views = [...views, newView];
    switchToView(newView.id);
    notify('已创建空白视图');
  }

  function restoreVersion(version: ViewVersion) {
    capture(`载入版本 v${version.version}`);
    draft = clone(version.config);
    dirty = true;
    versionsOpen = false;
    notify(`已载入 v${version.version} 为草稿，保存后生成新版本`);
  }

  function openViewMenu() {
    viewMenuOpen = !viewMenuOpen;
  }

  async function shareView() {
    try {
      await navigator.clipboard?.writeText(window.location.href);
      notify('视图链接已复制', 'info');
    } catch {
      notify('当前环境无法访问剪贴板', 'warning');
    }
  }

  function countReferencingViews(columnId: string): number {
    return views.filter(
      (view) =>
        view.config.columnOrder.includes(columnId) ||
        view.config.filters.some((filter) => filter.columnId === columnId) ||
        view.config.sort?.columnId === columnId,
    ).length;
  }
</script>

<svelte:head>
  <title>Vista · 可版本化表格视图</title>
</svelte:head>

<div class="app-shell">
  <Sidebar
    {views}
    {columns}
    {activeViewId}
    onSelect={requestSwitch}
    onDuplicate={duplicateView}
    onRename={openRename}
    onReset={openReset}
    onNew={createNewView}
  />

  <main class="main">
    <header class="topbar">
      <div class="breadcrumb">
        <span>数据源</span>
        <span class="slash">/</span>
        <span>客户营收</span>
        <span class="slash">/</span>
        <strong>表格视图</strong>
      </div>
      <div class="topbar-right">
        <span class="sync-status"><CloudCheck size={13} /> 本地已同步</span>
        <span class="topbar-divider"></span>
        <div class="avatar-stack" aria-label="协作成员">
          <span class="stack-avatar stack-a">林</span>
          <span class="stack-avatar stack-b">顾</span>
          <span class="stack-avatar stack-c">沈</span>
          <span class="stack-more">+5</span>
        </div>
        <button class="top-action" type="button" title="分享视图" on:click={shareView}>
          <Share2 size={14} />
        </button>
      </div>
    </header>

    <section class="page-content">
      <div class="page-head">
        <div class="title-block">
          <div class="title-row">
            <span class="title-icon"><Table2 size={18} strokeWidth={1.8} /></span>
            <h1>{activeView.name}</h1>
            <span class="version-badge">v{activeView.version}</span>
            {#if dirty}
              <span class="unsaved-badge"><span></span> 未保存</span>
            {/if}
          </div>
          <p>{activeView.description}</p>
        </div>
        <div class="page-actions">
          <div class="history-actions">
            <button
              class="icon-button"
              type="button"
              title="撤销 (⌘Z)"
              aria-label="撤销"
              disabled={!undoStack.length}
              on:click={undo}
            >
              <Undo2 size={15} />
            </button>
            <button
              class="icon-button"
              type="button"
              title="重做 (⇧⌘Z)"
              aria-label="重做"
              disabled={!redoStack.length}
              on:click={redo}
            >
              <Redo2 size={15} />
            </button>
          </div>
          <button class="secondary-button" type="button" on:click={() => (versionsOpen = true)}>
            <Clock3 size={14} />
            版本历史
          </button>
          <button
            class="primary-button save-button"
            type="button"
            disabled={!dirty || repairCount > 0}
            on:click={() => saveCurrentView()}
          >
            {#if repairCount > 0}
              <TriangleExclamationPoint size={14} />
              待修复
            {:else if !dirty}
              <Check size={14} />
              已保存
            {:else}
              <Save size={14} />
              保存更改
            {/if}
          </button>
        </div>
      </div>

      <div class="metrics">
        <div class="metric">
          <span class="metric-label">活跃账户</span>
          <strong>{activeCount}<small> / {rows.length}</small></strong>
          <span class="metric-trend positive"><ArrowUp size={10} /> 12.4%</span>
        </div>
        <div class="metric">
          <span class="metric-label">月度经常性收入</span>
          <strong>¥{Math.round(activeMrr / 100) / 10}k</strong>
          <span class="metric-trend positive"><ArrowUp size={10} /> 8.2%</span>
        </div>
        <div class="metric">
          <span class="metric-label">需关注续约</span>
          <strong>{renewalCount}<small> 个账户</small></strong>
          <span class="metric-trend warning"><Clock3 size={10} /> 本季度</span>
        </div>
        <div class="metric-spacer"></div>
        <div class="view-health">
          <span class:warning={repairCount > 0} class="health-icon">
            {#if repairCount > 0}
              <TriangleExclamationPoint size={15} />
            {:else}
              <CircleCheck size={15} />
            {/if}
          </span>
          <span>
            <strong>{repairCount > 0 ? '视图需要修复' : '视图配置正常'}</strong>
            <small>
              {repairCount > 0
                ? `${repairCount} 个引用指向已删除列`
                : `已在本地保存 ${activeView.versions.length} 个版本快照`}
            </small>
          </span>
        </div>
      </div>

      {#if repairCount > 0}
        <div class="repair-banner">
          <span class="repair-icon"><TriangleExclamationPoint size={17} /></span>
          <div class="repair-copy">
            <strong>此视图引用了已删除的列</strong>
            <p>为避免覆盖配置，保存已暂时锁定。移除失效引用后即可继续编辑并保存。</p>
          </div>
          <span class="repair-count">{repairCount} 处引用</span>
          <button class="repair-button" type="button" on:click={() => (modal = 'repair')}>
            修复视图
          </button>
        </div>
      {/if}

      <div class="table-card">
        <div class="view-toolbar">
          <div class="active-view-pill">
            <span class="view-pill-icon"><Table2 size={13} /></span>
            <span>
              <small>当前视图</small>
              <strong>{activeView.name}</strong>
            </span>
            <ChevronDown size={13} />
          </div>

          <div class="toolbar-actions">
            <div class="density-control" aria-label="表格密度">
              <span class="density-label"><Gauge size={13} /> 密度</span>
              {#each ['compact', 'comfortable', 'spacious'] as density}
                <button
                  class:active={draft.density === density}
                  type="button"
                  title={densityLabel(density as Density)}
                  aria-label={densityLabel(density as Density)}
                  on:click={() => setDensity(density as Density)}
                >
                  <span class="density-bars density-{density}">
                    <i></i><i></i><i></i>
                  </span>
                </button>
              {/each}
            </div>
            <button class="toolbar-button" type="button" on:click={() => { viewMenuOpen = false; columnsOpen = true; }}>
              <Columns3 size={14} />
              列与顺序
              <span class="toolbar-count">{orderedColumns.length}</span>
            </button>
            <button class="toolbar-button" type="button" on:click={() => { viewMenuOpen = false; filterOpen = true; }}>
              <Funnel size={14} />
              筛选
              {#if draft.filters.length}<span class="toolbar-count accent">{draft.filters.length}</span>{/if}
            </button>
            <div class="more-wrap">
              <button class="toolbar-more" type="button" aria-label="更多视图操作" on:click={openViewMenu}>
                <Ellipsis size={16} />
              </button>
              {#if viewMenuOpen}
                <div class="view-menu">
                  <p>视图操作</p>
                  <button type="button" on:click={duplicateView}>
                    <Copy size={13} />复制当前视图<kbd>⌘D</kbd>
                  </button>
                  <button type="button" on:click={openRename}>
                    <Pencil size={13} />重命名视图
                  </button>
                  <button type="button" on:click={openReset}>
                    <RotateCcw size={13} />恢复默认配置
                  </button>
                  <span class="menu-separator"></span>
                  <button type="button" on:click={() => { viewMenuOpen = false; versionsOpen = true; }}>
                    <Clock3 size={13} />查看版本历史
                  </button>
                </div>
              {/if}
            </div>
          </div>
        </div>

        <div class="query-bar">
          <label class="search-box">
            <Search size={14} />
            <input bind:value={searchQuery} placeholder="搜索客户、公司或负责人…" aria-label="搜索表格" />
            {#if searchQuery}
              <button type="button" aria-label="清空搜索" on:click={() => (searchQuery = '')}><X size={12} /></button>
            {/if}
          </label>

          <div class="query-chips">
            {#if draft.sort && sortColumn}
              <button class="query-chip sort-chip" type="button" on:click={() => clearSort()}>
                {#if draft.sort.direction === 'asc'}
                  <ArrowUp size={11} />
                {:else}
                  <ArrowDown size={11} />
                {/if}
                {sortColumn.label}
                <span class="chip-value">{draft.sort.direction === 'asc' ? '升序' : '降序'}</span>
                <X size={11} />
              </button>
            {/if}
            {#each draft.filters as filter}
              {@const column = allColumns.find((item) => item.id === filter.columnId)}
              <button
                class="query-chip"
                class:missing-chip={!validColumnIds.has(filter.columnId)}
                type="button"
                on:click={() => removeFilter(filter.id)}
                title="移除该筛选条件"
              >
                <Funnel size={10} />
                {column?.label ?? '已删除列'}
                <span class="chip-value">{operatorLabel(filter.operator)} {filter.value}</span>
                <X size={11} />
              </button>
            {/each}
            {#if draft.filters.length || draft.sort}
              <button class="clear-all" type="button" on:click={clearAllQuery}>清除全部</button>
            {/if}
            {#if !draft.filters.length && !draft.sort}
              <span class="query-hint"><Sparkles size={11} /> 点击列标题排序，或添加筛选条件</span>
            {/if}
          </div>

          <div class="result-count">
            <span class="live-dot"></span>
            {visibleRows.length} 条记录
          </div>
        </div>

        <DataTable
          columns={orderedColumns}
          rows={visibleRows}
          sort={draft.sort}
          density={draft.density}
          search={searchQuery}
          onSort={toggleSort}
          onMoveColumn={moveColumnByDrop}
        />

        <footer class="table-footer">
          <div class="footer-left">
            <span>显示 {visibleRows.length} / {rows.length} 条记录</span>
            <span class="footer-divider"></span>
            <span>更新于 {new Date(activeView.updatedAt).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}</span>
          </div>
          <div class="footer-right">
            {#if dirty}
              <span class="dirty-note"><span></span> 有未保存的更改</span>
            {:else}
              <span class="saved-note"><CloudCheck size={12} /> 本地已保存</span>
            {/if}
            <span class="footer-divider"></span>
            <span class="footer-version">版本 v{activeView.version}</span>
          </div>
        </footer>
      </div>
    </section>
  </main>
</div>

<FilterDrawer
  open={filterOpen}
  columns={columns}
  deletedColumns={deletedColumns}
  filters={draft.filters}
  onAdd={addFilter}
  onRemove={removeFilter}
  onClose={() => (filterOpen = false)}
/>

<ColumnDrawer
  open={columnsOpen}
  orderedColumns={orderedColumns}
  deletedColumns={deletedColumns}
  onMove={moveColumnByDirection}
  onDelete={requestDeleteColumn}
  onRestore={restoreColumn}
  onClose={() => (columnsOpen = false)}
/>

<VersionDrawer
  open={versionsOpen}
  view={activeView}
  onRestore={restoreVersion}
  onClose={() => (versionsOpen = false)}
/>

<Modal
  open={modal === 'unsaved'}
  title="有未保存的视图设置"
  subtitle="切换视图不会覆盖当前配置。请先决定如何处理这份草稿。"
  onClose={closeModal}
>
  <svelte:fragment slot="icon"><TriangleExclamationPoint size={19} /></svelte:fragment>
  <div class="switch-summary">
    <span class="switch-direction">
      <span>{activeView.name}<small>当前视图</small></span>
      <span class="switch-arrow">→</span>
      <span>{pendingTarget?.name ?? '目标视图'}<small>切换目标</small></span>
    </span>
    <div class="change-tags">
      {#each changedParts as part}
        <span>{part}</span>
      {/each}
    </div>
  </div>
  {#if repairCount > 0}
    <p class="modal-warning"><TriangleExclamationPoint size={12} /> 当前视图有待修复引用，需先修复才能保存并切换。</p>
  {/if}
  <svelte:fragment slot="actions">
    <button class="modal-secondary" type="button" on:click={closeModal}>取消</button>
    <button class="modal-danger-quiet" type="button" on:click={discardAndSwitch}>放弃更改</button>
    <button class="modal-primary" type="button" disabled={repairCount > 0} on:click={saveAndSwitch}>
      保存并切换
    </button>
  </svelte:fragment>
</Modal>

<Modal
  open={modal === 'rename'}
  title="重命名视图"
  subtitle="只修改显示名称，不会创建新的配置版本。"
  onClose={closeModal}
>
  <svelte:fragment slot="icon"><Pencil size={18} /></svelte:fragment>
  <label class="modal-field">
    <span>视图名称</span>
    <input
      class="modal-input"
      bind:value={renameValue}
      maxlength="36"
      on:input={() => (renameError = '')}
      on:keydown={(event) => event.key === 'Enter' && renameView()}
    />
  </label>
  {#if renameError}
    <p class="field-error">{renameError}</p>
  {/if}
  <svelte:fragment slot="actions">
    <button class="modal-secondary" type="button" on:click={closeModal}>取消</button>
    <button class="modal-primary" type="button" on:click={renameView}>保存名称</button>
  </svelte:fragment>
</Modal>

<Modal
  open={modal === 'reset'}
  title="恢复默认配置？"
  subtitle="排序、筛选、列顺序和密度都会恢复为系统默认值。"
  tone="warning"
  onClose={closeModal}
>
  <svelte:fragment slot="icon"><RotateCcw size={18} /></svelte:fragment>
  <div class="reset-preview">
    <span><ArrowUpDown size={13} /> 不排序</span>
    <span><Funnel size={13} /> 0 个筛选</span>
    <span><Columns3 size={13} /> 全部列</span>
    <span><Gauge size={13} /> 标准密度</span>
  </div>
  <p class="reset-note">恢复后会先成为未保存草稿，你可以预览效果或使用撤销回退。</p>
  <svelte:fragment slot="actions">
    <button class="modal-secondary" type="button" on:click={closeModal}>取消</button>
    <button class="modal-warning-button" type="button" on:click={restoreDefault}>恢复默认</button>
  </svelte:fragment>
</Modal>

<Modal
  open={modal === 'repair'}
  title="修复失效视图"
  subtitle={`此视图有 ${repairCount} 处配置指向已删除的列，保存已锁定。`}
  tone="warning"
  onClose={closeModal}
>
  <svelte:fragment slot="icon"><TriangleExclamationPoint size={19} /></svelte:fragment>
  <div class="missing-list">
    {#each missingDetails as item}
      <div class="missing-item">
        <span class="missing-type">{item.type}</span>
        <span class="missing-copy">
          <strong>{item.label}</strong>
          <small>{item.detail}</small>
        </span>
        <span class="missing-state">已删除</span>
      </div>
    {/each}
  </div>
  <p class="repair-explainer">修复会移除这些失效引用，但保留其余排序、筛选、列顺序与密度设置。</p>
  <svelte:fragment slot="actions">
    <button class="modal-secondary" type="button" on:click={closeModal}>稍后处理</button>
    <button class="modal-warning-button" type="button" on:click={repairView}>移除失效引用</button>
  </svelte:fragment>
</Modal>

<Modal
  open={modal === 'delete-column'}
  title={`删除「${deleteTarget?.label ?? ''}」列？`}
  subtitle="数据源字段会从所有表格中移除，引用它的视图将进入待修复状态。"
  tone="warning"
  onClose={closeModal}
>
  <svelte:fragment slot="icon"><Trash size={18} /></svelte:fragment>
  <div class="delete-impact">
    <strong>{deleteTarget ? countReferencingViews(deleteTarget.id) : 0} 个视图引用此列</strong>
    <p>已保存的视图配置不会被自动覆盖。你可以修复视图，或在「列与顺序」中恢复该列。</p>
  </div>
  <svelte:fragment slot="actions">
    <button class="modal-secondary" type="button" on:click={closeModal}>取消</button>
    <button class="modal-delete-button" type="button" on:click={confirmDeleteColumn}>删除列</button>
  </svelte:fragment>
</Modal>

{#if toast}
  <div class="toast tone-{toast.tone}" role="status">
    <span class="toast-icon">
      {#if toast.tone === 'success'}
        <Check size={14} />
      {:else if toast.tone === 'warning'}
        <TriangleExclamationPoint size={14} />
      {:else}
        <Clock3 size={14} />
      {/if}
    </span>
    <span>{toast.message}</span>
    <button type="button" aria-label="关闭提示" on:click={() => (toast = null)}><X size={12} /></button>
  </div>
{/if}

<style>
  .app-shell {
    display: flex;
    width: 100%;
    height: 100vh;
    min-height: 640px;
    overflow: hidden;
    background: var(--canvas);
  }

  .main {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
    height: 100%;
  }

  .topbar {
    display: flex;
    flex: 0 0 auto;
    align-items: center;
    justify-content: space-between;
    height: 53px;
    padding: 0 26px;
    border-bottom: 1px solid rgba(218, 217, 210, 0.8);
    background: rgba(250, 249, 245, 0.76);
    backdrop-filter: blur(12px);
  }

  .breadcrumb {
    display: flex;
    align-items: center;
    gap: 8px;
    color: #8a928e;
    font-size: 10px;
  }

  .breadcrumb strong {
    color: #3f4a45;
    font-weight: 600;
  }

  .breadcrumb .slash {
    color: #c4c8c3;
  }

  .topbar-right {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .sync-status {
    display: flex;
    align-items: center;
    gap: 5px;
    color: #6e7c74;
    font-size: 9px;
    font-weight: 550;
  }

  .sync-status :global(svg) {
    color: #4c9a6e;
  }

  .topbar-divider {
    width: 1px;
    height: 16px;
    background: #dfe0da;
  }

  .avatar-stack {
    display: flex;
    align-items: center;
  }

  .stack-avatar,
  .stack-more {
    display: grid;
    place-items: center;
    width: 23px;
    height: 23px;
    margin-left: -5px;
    color: #3c483f;
    font-size: 7.5px;
    font-weight: 650;
    border: 2px solid #f9f8f4;
    border-radius: 50%;
  }

  .stack-avatar:first-child {
    margin-left: 0;
  }

  .stack-a {
    background: #d6e9dd;
  }

  .stack-b {
    background: #eadcc9;
  }

  .stack-c {
    background: #dcdcf0;
  }

  .stack-more {
    color: #7c8680;
    background: #ecece6;
  }

  .top-action {
    display: grid;
    place-items: center;
    width: 30px;
    height: 30px;
    padding: 0;
    color: #6d7772;
    border: 1px solid #e1e1db;
    border-radius: 8px;
    background: #fffefb;
    cursor: pointer;
  }

  .top-action:hover {
    color: #2f3c36;
    border-color: #cfd2cb;
  }

  .page-content {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 13px;
    min-height: 0;
    padding: 20px 26px 22px;
    overflow: hidden;
  }

  .page-head {
    display: flex;
    flex: 0 0 auto;
    align-items: center;
    justify-content: space-between;
    gap: 20px;
  }

  .title-block {
    min-width: 0;
  }

  .title-row {
    display: flex;
    align-items: center;
    gap: 9px;
  }

  .title-icon {
    display: grid;
    place-items: center;
    width: 34px;
    height: 34px;
    color: #24563c;
    border: 1px solid #cfe5d8;
    border-radius: 9px;
    background:
      linear-gradient(135deg, rgba(255, 255, 255, 0.8), transparent),
      #dff4e7;
    box-shadow: 0 3px 10px rgba(40, 106, 69, 0.07);
  }

  h1 {
    max-width: 520px;
    margin: 0;
    overflow: hidden;
    color: #1b2621;
    font-size: 24px;
    font-weight: 660;
    letter-spacing: -0.045em;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .version-badge {
    padding: 3px 6px;
    color: #617069;
    font-family: "SFMono-Regular", Consolas, monospace;
    font-size: 8.5px;
    font-weight: 650;
    border: 1px solid #dfe1da;
    border-radius: 5px;
    background: #f6f6f1;
  }

  .unsaved-badge {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 3px 7px;
    color: #9a622f;
    font-size: 8.5px;
    font-weight: 600;
    border: 1px solid #efd6bb;
    border-radius: 99px;
    background: #fcf4e8;
  }

  .unsaved-badge > span {
    width: 5px;
    height: 5px;
    border-radius: 99px;
    background: #e59b52;
  }

  .title-block > p {
    margin: 5px 0 0 43px;
    color: #7a837f;
    font-size: 10.5px;
  }

  .page-actions {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .history-actions {
    display: flex;
    gap: 4px;
    padding-right: 4px;
  }

  .icon-button:disabled {
    color: #c2c7c2;
    border-color: #e9e9e3;
    background: #f5f5f0;
  }

  .save-button {
    min-width: 116px;
  }

  .metrics {
    display: flex;
    flex: 0 0 auto;
    align-items: stretch;
    height: 68px;
    overflow: hidden;
    border: 1px solid #e3e2dc;
    border-radius: 11px;
    background:
      linear-gradient(110deg, rgba(255, 255, 255, 0.45), transparent 50%),
      #f8f8f3;
    box-shadow: var(--shadow-sm);
  }

  .metric {
    position: relative;
    display: flex;
    align-items: baseline;
    gap: 8px;
    min-width: 165px;
    padding: 16px 19px 13px;
  }

  .metric + .metric::before {
    position: absolute;
    top: 17px;
    bottom: 17px;
    left: 0;
    width: 1px;
    content: "";
    background: #e5e4de;
  }

  .metric-label {
    position: absolute;
    top: 10px;
    left: 19px;
    color: #89918d;
    font-size: 8.5px;
    font-weight: 550;
  }

  .metric strong {
    align-self: flex-end;
    color: #26322c;
    font-size: 21px;
    font-weight: 650;
    font-variant-numeric: tabular-nums;
    letter-spacing: -0.035em;
  }

  .metric strong small {
    color: #98a09c;
    font-size: 9px;
    font-weight: 500;
    letter-spacing: 0;
  }

  .metric-trend {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    align-self: flex-end;
    padding-bottom: 3px;
    font-size: 8.5px;
    font-weight: 600;
  }

  .metric-trend.positive {
    color: #3c8a5f;
  }

  .metric-trend.warning {
    color: #a87545;
  }

  .metric-spacer {
    flex: 1;
  }

  .view-health {
    display: flex;
    align-items: center;
    gap: 9px;
    min-width: 226px;
    padding: 0 18px;
    border-left: 1px solid #e4e3dd;
  }

  .health-icon {
    display: grid;
    place-items: center;
    width: 30px;
    height: 30px;
    color: #3f8a5f;
    border-radius: 8px;
    background: #e9f6ee;
  }

  .health-icon.warning {
    color: #a36b34;
    background: #fbf0e2;
  }

  .view-health > span:last-child {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .view-health strong {
    color: #47534c;
    font-size: 9.5px;
    font-weight: 600;
  }

  .view-health small {
    color: #8c9590;
    font-size: 8.5px;
  }

  .repair-banner {
    display: flex;
    flex: 0 0 auto;
    align-items: center;
    gap: 11px;
    min-height: 50px;
    padding: 8px 12px;
    border: 1px solid #efd7bb;
    border-radius: 10px;
    background:
      linear-gradient(90deg, rgba(252, 243, 229, 0.9), rgba(255, 251, 245, 0.7)),
      #fdf8f0;
  }

  .repair-icon {
    display: grid;
    flex: 0 0 auto;
    place-items: center;
    width: 32px;
    height: 32px;
    color: #9d642f;
    border: 1px solid #efd8ba;
    border-radius: 8px;
    background: #fff8ed;
  }

  .repair-copy {
    flex: 1;
  }

  .repair-copy strong {
    display: block;
    color: #68492b;
    font-size: 10.5px;
    font-weight: 620;
  }

  .repair-copy p {
    margin: 2px 0 0;
    color: #9b7d60;
    font-size: 9px;
  }

  .repair-count {
    color: #9c7245;
    font-size: 8.5px;
    font-weight: 600;
    white-space: nowrap;
  }

  .repair-button {
    height: 29px;
    padding: 0 10px;
    color: #754a21;
    font-size: 9.5px;
    font-weight: 620;
    border: 1px solid #e5c59e;
    border-radius: 7px;
    background: #fffaf2;
    cursor: pointer;
  }

  .repair-button:hover {
    border-color: #d6ae7d;
    background: #fff;
  }

  .table-card {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
    overflow: hidden;
    border: 1px solid #deded7;
    border-radius: 13px;
    background: var(--paper);
    box-shadow: 0 3px 18px rgba(31, 44, 39, 0.045), 0 1px 3px rgba(31, 44, 39, 0.035);
  }

  .view-toolbar {
    display: flex;
    flex: 0 0 auto;
    align-items: center;
    justify-content: space-between;
    min-height: 54px;
    padding: 7px 12px 7px 14px;
    border-bottom: 1px solid #ebebe5;
    background:
      linear-gradient(90deg, rgba(249, 250, 246, 0.8), transparent 45%),
      #fffefb;
  }

  .active-view-pill {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
    color: #78837d;
  }

  .view-pill-icon {
    display: grid;
    place-items: center;
    width: 27px;
    height: 27px;
    color: #397052;
    border: 1px solid #d9e8dd;
    border-radius: 7px;
    background: #f1f9f4;
  }

  .active-view-pill > span:nth-child(2) {
    display: flex;
    flex-direction: column;
    gap: 1px;
  }

  .active-view-pill small {
    color: #9ba29e;
    font-size: 7.5px;
  }

  .active-view-pill strong {
    color: #3a4640;
    font-size: 10.5px;
    font-weight: 620;
  }

  .active-view-pill > :global(svg) {
    color: #a5ada8;
  }

  .toolbar-actions {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .density-control {
    display: flex;
    align-items: center;
    gap: 2px;
    height: 31px;
    padding: 0 4px 0 8px;
    margin-right: 3px;
    border: 1px solid #e4e5df;
    border-radius: 8px;
    background: #f9f9f5;
  }

  .density-label {
    display: flex;
    align-items: center;
    gap: 4px;
    margin-right: 3px;
    color: #89928d;
    font-size: 8px;
  }

  .density-control button {
    display: grid;
    place-items: center;
    width: 24px;
    height: 23px;
    padding: 0;
    color: #a2aaa5;
    border: 0;
    border-radius: 5px;
    background: transparent;
    cursor: pointer;
  }

  .density-control button:hover {
    color: #526058;
  }

  .density-control button.active {
    color: #2c6043;
    background: #fff;
    box-shadow: 0 1px 3px rgba(30, 43, 37, 0.09);
  }

  .density-bars {
    display: flex;
    flex-direction: column;
    gap: 1.5px;
    width: 12px;
  }

  .density-bars i {
    display: block;
    width: 100%;
    height: 1.5px;
    border-radius: 2px;
    background: currentColor;
  }

  .density-compact {
    gap: 1px;
  }

  .density-spacious {
    gap: 2.5px;
  }

  .toolbar-button {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    height: 31px;
    padding: 0 9px;
    color: #59645e;
    font-size: 9px;
    font-weight: 550;
    border: 1px solid #e3e4de;
    border-radius: 8px;
    background: #fff;
    cursor: pointer;
  }

  .toolbar-button:hover {
    color: #2f3c36;
    border-color: #cfd3cc;
    background: #fbfcf8;
  }

  .toolbar-count {
    display: grid;
    place-items: center;
    min-width: 16px;
    height: 16px;
    padding: 0 4px;
    color: #7e8982;
    font-size: 7.5px;
    border-radius: 99px;
    background: #eff0eb;
  }

  .toolbar-count.accent {
    color: #2f6648;
    background: #e7f5ec;
  }

  .more-wrap {
    position: relative;
  }

  .toolbar-more {
    display: grid;
    place-items: center;
    width: 31px;
    height: 31px;
    padding: 0;
    color: #7a8580;
    border: 1px solid #e3e4de;
    border-radius: 8px;
    background: #fff;
    cursor: pointer;
  }

  .toolbar-more:hover {
    color: #36423c;
    border-color: #cfd3cc;
  }

  .view-menu {
    position: absolute;
    top: 37px;
    right: 0;
    z-index: 20;
    width: 198px;
    padding: 6px;
    border: 1px solid #dedfd8;
    border-radius: 10px;
    background: #fffefb;
    box-shadow: var(--shadow-md);
    animation: menu-in 130ms ease both;
  }

  .view-menu > p {
    padding: 4px 7px 6px;
    margin: 0;
    color: #9aa19d;
    font-size: 7.5px;
    font-weight: 600;
    letter-spacing: 0.06em;
    text-transform: uppercase;
  }

  .view-menu button {
    display: flex;
    align-items: center;
    gap: 7px;
    width: 100%;
    height: 30px;
    padding: 0 7px;
    color: #56615b;
    font-size: 9.5px;
    border: 0;
    border-radius: 6px;
    background: transparent;
    cursor: pointer;
  }

  .view-menu button:hover {
    color: #27342e;
    background: #f4f5f0;
  }

  .view-menu kbd {
    margin-left: auto;
    color: #a4aba7;
    font-family: inherit;
    font-size: 7.5px;
  }

  .menu-separator {
    display: block;
    height: 1px;
    margin: 5px 3px;
    background: #ebece6;
  }

  @keyframes menu-in {
    from {
      opacity: 0;
      transform: translateY(-4px) scale(0.98);
    }
  }

  .query-bar {
    display: flex;
    flex: 0 0 auto;
    align-items: center;
    gap: 10px;
    min-height: 46px;
    padding: 6px 14px;
    border-bottom: 1px solid #ebebe5;
    background: #fffefb;
  }

  .search-box {
    display: flex;
    flex: 0 0 auto;
    align-items: center;
    gap: 6px;
    width: 218px;
    height: 30px;
    padding: 0 8px;
    color: #9ca49f;
    border: 1px solid #e5e6e0;
    border-radius: 7px;
    background: #f9f9f5;
  }

  .search-box:focus-within {
    color: #597266;
    border-color: #bcd9c8;
    background: #fff;
    box-shadow: 0 0 0 3px rgba(69, 212, 138, 0.07);
  }

  .search-box input {
    flex: 1;
    min-width: 0;
    padding: 0;
    color: #3c4742;
    font-size: 9.5px;
    border: 0;
    outline: 0;
    background: transparent;
  }

  .search-box input::placeholder {
    color: #a6ada9;
  }

  .search-box button {
    display: grid;
    place-items: center;
    width: 18px;
    height: 18px;
    padding: 0;
    color: #98a19c;
    border: 0;
    border-radius: 4px;
    background: #eceee9;
    cursor: pointer;
  }

  .query-chips {
    display: flex;
    flex: 1;
    align-items: center;
    gap: 5px;
    min-width: 0;
    overflow: hidden;
  }

  .query-chip {
    display: inline-flex;
    flex: 0 0 auto;
    align-items: center;
    gap: 4px;
    height: 25px;
    max-width: 240px;
    padding: 0 7px;
    overflow: hidden;
    color: #41534a;
    font-size: 8.5px;
    font-weight: 550;
    white-space: nowrap;
    border: 1px solid #d9e8dd;
    border-radius: 6px;
    background: #f2faf5;
    cursor: pointer;
  }

  .query-chip:hover {
    border-color: #bad8c5;
  }

  .query-chip :global(svg:first-child) {
    color: #52916d;
  }

  .query-chip :global(svg:last-child) {
    flex: 0 0 auto;
    margin-left: 1px;
    color: #91a49a;
  }

  .sort-chip {
    color: #455565;
    border-color: #d9e2ea;
    background: #f4f8fa;
  }

  .sort-chip :global(svg:first-child) {
    color: #5d82a0;
  }

  .chip-value {
    overflow: hidden;
    color: #819088;
    font-weight: 450;
    text-overflow: ellipsis;
  }

  .query-chip.missing-chip {
    color: #8e5b2d;
    border-color: #eed3b7;
    background: #fdf5ea;
  }

  .clear-all {
    flex: 0 0 auto;
    padding: 3px 4px;
    color: #969f9a;
    font-size: 8px;
    border: 0;
    background: transparent;
    cursor: pointer;
  }

  .clear-all:hover {
    color: #626f68;
  }

  .query-hint {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    color: #96a09a;
    font-size: 8.5px;
  }

  .query-hint :global(svg) {
    color: #c1a96a;
  }

  .result-count {
    display: inline-flex;
    flex: 0 0 auto;
    align-items: center;
    gap: 5px;
    color: #7e8882;
    font-size: 8.5px;
    font-variant-numeric: tabular-nums;
  }

  .live-dot {
    width: 5px;
    height: 5px;
    border-radius: 99px;
    background: #4fc383;
    box-shadow: 0 0 0 3px #edf9f1;
  }

  .table-footer {
    display: flex;
    flex: 0 0 auto;
    align-items: center;
    justify-content: space-between;
    min-height: 36px;
    padding: 0 14px;
    color: #8f9793;
    font-size: 8.5px;
    border-top: 1px solid #ebebe5;
    background: #fafaf6;
  }

  .footer-left,
  .footer-right {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .footer-divider {
    width: 1px;
    height: 11px;
    background: #dedfd9;
  }

  .dirty-note,
  .saved-note {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    color: #9a6a3d;
    font-weight: 550;
  }

  .dirty-note > span {
    width: 5px;
    height: 5px;
    border-radius: 99px;
    background: #e5a35f;
  }

  .saved-note {
    color: #5e836e;
  }

  .footer-version {
    color: #707b75;
    font-family: "SFMono-Regular", Consolas, monospace;
    font-size: 8px;
  }

  .switch-summary {
    padding: 12px;
    border: 1px solid #e6e7e1;
    border-radius: 9px;
    background: #fafbf7;
  }

  .switch-direction {
    display: flex;
    align-items: center;
    gap: 9px;
    color: #4e5c55;
    font-size: 10px;
  }

  .switch-direction > span:not(.switch-arrow) {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
    font-weight: 600;
  }

  .switch-direction small {
    color: #9ba29e;
    font-size: 7.5px;
    font-weight: 500;
  }

  .switch-arrow {
    color: #a1aaa5;
    font-size: 14px;
  }

  .change-tags {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
    margin-top: 9px;
  }

  .change-tags span {
    padding: 2px 6px;
    color: #8c663d;
    font-size: 8px;
    border-radius: 99px;
    background: #f8eedf;
  }

  .modal-warning {
    display: flex;
    align-items: center;
    gap: 5px;
    padding: 7px 8px;
    margin: 9px 0 0;
    color: #9b612e;
    font-size: 8.5px;
    border: 1px solid #eed7bc;
    border-radius: 7px;
    background: #fdf5ea;
  }

  .modal-secondary,
  .modal-primary,
  .modal-danger-quiet,
  .modal-warning-button,
  .modal-delete-button {
    height: 34px;
    padding: 0 12px;
    font-size: 10px;
    font-weight: 600;
    border-radius: 8px;
    cursor: pointer;
  }

  .modal-secondary {
    color: #626d67;
    border: 1px solid #dedfd9;
    background: #fff;
  }

  .modal-secondary:hover {
    background: #f5f5f0;
  }

  .modal-primary {
    color: #f5fff9;
    border: 1px solid #1c2b26;
    background: #1f302a;
  }

  .modal-primary:hover:not(:disabled) {
    background: #2b4037;
  }

  .modal-primary:disabled {
    color: #a6aea9;
    border-color: #e1e2dc;
    background: #edeee9;
  }

  .modal-danger-quiet {
    color: #a25a36;
    border: 1px solid #eed8c8;
    background: #fff9f4;
  }

  .modal-danger-quiet:hover {
    background: #fdf0e6;
  }

  .modal-warning-button {
    color: #69431f;
    border: 1px solid #d9b384;
    background: #f6e5cf;
  }

  .modal-warning-button:hover {
    background: #f1d9ba;
  }

  .modal-delete-button {
    color: #fff;
    border: 1px solid #9e3f3f;
    background: #b44d4d;
  }

  .modal-delete-button:hover {
    background: #a44141;
  }

  .modal-field {
    display: block;
  }

  .modal-field > span {
    display: block;
    margin-bottom: 6px;
    color: #727d77;
    font-size: 9px;
    font-weight: 600;
  }

  .modal-input {
    width: 100%;
    height: 37px;
    padding: 0 10px;
    color: #2f3b35;
    font-size: 11px;
    border: 1px solid #daddd6;
    border-radius: 8px;
    outline: 0;
    background: #fff;
  }

  .modal-input:focus {
    border-color: #8ac9a4;
    box-shadow: 0 0 0 3px rgba(69, 212, 138, 0.09);
  }

  .field-error {
    margin: 6px 0 0;
    color: #b34c4c;
    font-size: 8.5px;
  }

  .reset-preview {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 7px;
  }

  .reset-preview span {
    display: flex;
    align-items: center;
    gap: 6px;
    height: 32px;
    padding: 0 9px;
    color: #626f68;
    font-size: 9px;
    border: 1px solid #e7e7e1;
    border-radius: 7px;
    background: #fafaf6;
  }

  .reset-preview :global(svg) {
    color: #87938c;
  }

  .reset-note {
    margin: 11px 0 0;
    color: #8e7d68;
    font-size: 8.5px;
    line-height: 1.5;
  }

  .missing-list {
    overflow: hidden;
    border: 1px solid #e8dfd3;
    border-radius: 9px;
    background: #fffdf9;
  }

  .missing-item {
    display: flex;
    align-items: center;
    gap: 9px;
    padding: 9px;
    border-bottom: 1px solid #f0e9df;
  }

  .missing-item:last-child {
    border-bottom: 0;
  }

  .missing-type {
    flex: 0 0 53px;
    color: #9a7c5e;
    font-size: 7.5px;
    font-weight: 600;
  }

  .missing-copy {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }

  .missing-copy strong {
    color: #594936;
    font-size: 9.5px;
    font-weight: 600;
  }

  .missing-copy small {
    overflow: hidden;
    color: #a28e78;
    font-size: 8px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .missing-state {
    flex: 0 0 auto;
    padding: 2px 5px;
    color: #a35f2c;
    font-size: 7.5px;
    border: 1px solid #efd3b6;
    border-radius: 99px;
    background: #fdf3e7;
  }

  .repair-explainer {
    margin: 11px 0 0;
    color: #8a7b69;
    font-size: 8.5px;
    line-height: 1.55;
  }

  .delete-impact {
    padding: 12px;
    border: 1px solid #efd8c8;
    border-radius: 9px;
    background: #fff9f5;
  }

  .delete-impact strong {
    color: #774f3b;
    font-size: 10px;
    font-weight: 620;
  }

  .delete-impact p {
    margin: 5px 0 0;
    color: #9c806f;
    font-size: 8.5px;
    line-height: 1.55;
  }

  .toast {
    position: fixed;
    right: 24px;
    bottom: 22px;
    z-index: 100;
    display: flex;
    align-items: center;
    gap: 9px;
    min-height: 42px;
    max-width: 360px;
    padding: 8px 9px 8px 10px;
    color: #eaf5ef;
    font-size: 10px;
    font-weight: 520;
    border: 1px solid rgba(255, 255, 255, 0.1);
    border-radius: 10px;
    background: #1d2d27;
    box-shadow: 0 16px 34px rgba(19, 31, 26, 0.24);
    animation: toast-in 190ms cubic-bezier(0.2, 0.8, 0.2, 1) both;
  }

  .toast-icon {
    display: grid;
    flex: 0 0 auto;
    place-items: center;
    width: 25px;
    height: 25px;
    color: #1c3b2b;
    border-radius: 7px;
    background: #aee8c7;
  }

  .toast.tone-warning .toast-icon {
    color: #5e3a1e;
    background: #f2c491;
  }

  .toast.tone-info .toast-icon {
    color: #294d63;
    background: #b9dceb;
  }

  .toast > span:nth-child(2) {
    flex: 1;
  }

  .toast > button {
    display: grid;
    place-items: center;
    width: 22px;
    height: 22px;
    padding: 0;
    color: #91a39a;
    border: 0;
    border-radius: 5px;
    background: transparent;
    cursor: pointer;
  }

  .toast > button:hover {
    color: #d8e5de;
    background: rgba(255, 255, 255, 0.06);
  }

  @keyframes toast-in {
    from {
      opacity: 0;
      transform: translateY(7px) scale(0.98);
    }
  }
</style>
