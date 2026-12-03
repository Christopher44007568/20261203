import { useCallback, useMemo, useRef, useState } from 'react';
import MappingBoard, { type LocateSignal } from './MappingBoard';
import FilterBar from './components/FilterBar';
import MappingDrawer from './components/MappingDrawer';
import ToastStack from './components/ToastStack';
import { SOURCE_FIELDS, TARGET_FIELDS, categoryOptions } from './mapping/dataset';
import { assessConversion, computeStats, filterFields } from './mapping/engine';
import { useMappingStore } from './mapping/store';
import {
  EMPTY_FILTER,
  type FieldFilter,
  type MergeStrategy,
  type ToastItem,
  type TransformId,
} from './mapping/types';

export default function App() {
  const { state, dispatch, createMapping } = useMappingStore();
  const [filter, setFilter] = useState<FieldFilter>(EMPTY_FILTER);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [locateSignal, setLocateSignal] = useState<LocateSignal | null>(null);
  const toastSeq = useRef(0);

  const sourcesById = useMemo(() => new Map(SOURCE_FIELDS.map((field) => [field.id, field])), []);
  const targetsById = useMemo(() => new Map(TARGET_FIELDS.map((field) => [field.id, field])), []);
  const sourceCategories = useMemo(() => categoryOptions(SOURCE_FIELDS), []);
  const targetCategories = useMemo(() => categoryOptions(TARGET_FIELDS), []);

  const pushToast = useCallback((kind: ToastItem['kind'], title: string, message?: string) => {
    toastSeq.current += 1;
    const id = toastSeq.current;
    setToasts((prev) => [...prev.slice(-3), { id, kind, title, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((toast) => toast.id !== id));
    }, 5200);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((toast) => toast.id !== id));
  }, []);

  // 筛选只派生可见集合；state.mappings 始终是完整映射表
  const visible = useMemo(
    () => filterFields(SOURCE_FIELDS, TARGET_FIELDS, state.mappings, filter),
    [state.mappings, filter],
  );

  const stats = useMemo(
    () =>
      computeStats(
        state.mappings,
        SOURCE_FIELDS,
        TARGET_FIELDS,
        visible.sourceIds,
        visible.targetIds,
      ),
    [state.mappings, visible],
  );

  const evaluatedById = useMemo(
    () => new Map(stats.evaluated.map((item) => [item.mapping.id, item])),
    [stats],
  );
  const conflictSourceIds = useMemo(
    () => new Set(stats.conflictMappings.map((item) => item.mapping.sourceId)),
    [stats],
  );
  const conflictTargetIds = useMemo(
    () => new Set(stats.conflictMappings.map((item) => item.mapping.targetId)),
    [stats],
  );
  const visibleSourceFields = useMemo(
    () => SOURCE_FIELDS.filter((field) => visible.sourceIds.has(field.id)),
    [visible],
  );
  const visibleTargetFields = useMemo(
    () => TARGET_FIELDS.filter((field) => visible.targetIds.has(field.id)),
    [visible],
  );

  const patchFilter = useCallback((patch: Partial<FieldFilter>) => {
    setFilter((prev) => ({ ...prev, ...patch }));
  }, []);
  const resetFilter = useCallback(() => setFilter(EMPTY_FILTER), []);

  const handleCreateMapping = useCallback(
    (sourceId: string, targetId: string) => {
      const source = sourcesById.get(sourceId);
      const target = targetsById.get(targetId);
      const duplicate = state.mappings.find(
        (mapping) => mapping.sourceId === sourceId && mapping.targetId === targetId,
      );
      if (duplicate) {
        dispatch({ type: 'select', mappingId: duplicate.id });
        pushToast(
          'info',
          '映射已存在',
          `「${source?.label ?? sourceId}」→「${target?.label ?? targetId}」无需重复建立，已在清单中选中。`,
        );
        return;
      }

      const priorTargetSources = state.mappings.filter((mapping) => mapping.targetId === targetId).length;
      createMapping(sourceId, targetId);
      const assessment = assessConversion(source, target, 'auto');

      if (assessment.level !== 'ok') {
        pushToast(
          assessment.level === 'error' ? 'error' : 'warn',
          '映射已建立，但提示转换冲突',
          `「${source?.label ?? sourceId}」→「${target?.label ?? targetId}」：${assessment.message}。打开映射清单可选择转换规则解除冲突。`,
        );
      } else {
        const multiNote =
          priorTargetSources > 0
            ? `目标「${target?.label ?? targetId}」现有 ${priorTargetSources + 1} 个来源汇聚，可在清单中设置合并策略。`
            : undefined;
        pushToast('success', '映射已建立', `「${source?.label ?? sourceId}」→「${target?.label ?? targetId}」${assessment.title}。${multiNote ?? ''}`);
      }
    },
    [state.mappings, sourcesById, targetsById, createMapping, dispatch, pushToast],
  );

  const handleActivateMapping = useCallback(
    (mappingId: string) => {
      dispatch({ type: 'select', mappingId });
      setDrawerOpen(true);
    },
    [dispatch],
  );

  const handleTransform = useCallback(
    (mappingId: string, transform: TransformId) => {
      dispatch({ type: 'setTransform', mappingId, transform });
    },
    [dispatch],
  );

  const handleMerge = useCallback(
    (targetId: string, strategy: MergeStrategy) => {
      dispatch({ type: 'setMerge', targetId, strategy });
      pushToast('success', '合并策略已更新', `目标字段的多源汇聚将按新策略执行。`);
    },
    [dispatch, pushToast],
  );

  const handleRemove = useCallback(
    (mappingId: string) => {
      const item = evaluatedById.get(mappingId);
      dispatch({ type: 'remove', mappingId });
      pushToast(
        'info',
        '映射已删除',
        item ? `「${item.source?.label ?? item.mapping.sourceId}」→「${item.target?.label ?? item.mapping.targetId}」` : undefined,
      );
    },
    [dispatch, evaluatedById, pushToast],
  );

  const handleLocate = useCallback(
    (item: { mapping: { sourceId: string } }) => {
      setFilter(EMPTY_FILTER);
      setDrawerOpen(false);
      setLocateSignal({ side: 'source', fieldId: item.mapping.sourceId, nonce: Date.now() });
    },
    [],
  );

  const handleResetData = useCallback(() => {
    dispatch({ type: 'reset' });
    setFilter(EMPTY_FILTER);
    setLocateSignal(null);
    pushToast('info', '数据已重置', '已恢复 58 条预置映射与 3 处示例冲突。');
  }, [dispatch, pushToast]);

  return (
    <div className="app-shell" data-testid="app">
      <header className="app-header">
        <div className="brand">
          <div className="brand-mark" aria-hidden="true">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
              <rect x="2.5" y="4" width="6" height="16" rx="1.6" />
              <rect x="15.5" y="4" width="6" height="16" rx="1.6" />
              <path d="M8.5 9h7M8.5 15h7" />
              <circle cx="8.5" cy="9" r="1.4" fill="currentColor" stroke="none" />
              <circle cx="15.5" cy="9" r="1.4" fill="currentColor" stroke="none" />
              <circle cx="8.5" cy="15" r="1.4" fill="currentColor" stroke="none" />
              <circle cx="15.5" cy="15" r="1.4" fill="currentColor" stroke="none" />
            </svg>
          </div>
          <div className="brand-text">
            <h1>字段映射矩阵</h1>
            <p>Large Field Mapping Matrix · React + TypeScript</p>
          </div>
        </div>

        <div className="header-stats">
          <div className="stat-chip" data-testid="stat-total">
            <span className="stat-value">{stats.totalMappings}</span>
            <span className="stat-label">映射总数</span>
          </div>
          <button
            type="button"
            className={`stat-chip stat-chip-button stat-conflict ${stats.conflictCount > 0 ? 'is-alert' : ''}`}
            data-testid="stat-conflict"
            onClick={() => setDrawerOpen(true)}
            title="查看全部转换冲突"
          >
            <span className="stat-value">{stats.conflictCount}</span>
            <span className="stat-label">转换冲突</span>
          </button>
          <div className="stat-chip" data-testid="stat-fanout">
            <span className="stat-value">{stats.multiSourceTargetCount}</span>
            <span className="stat-label">多源目标</span>
          </div>
          <div className="stat-chip stat-hidden" data-testid="stat-hidden" title="切换筛选后暂不可见、但仍保留并统计的映射">
            <span className="stat-value">{stats.hiddenMappingCount}</span>
            <span className="stat-label">筛选外保留</span>
          </div>
          <div className="stat-chip" data-testid="stat-visible">
            <span className="stat-value">{stats.visibleMappingCount}</span>
            <span className="stat-label">当前可见</span>
          </div>
        </div>

        <div className="header-actions">
          <button type="button" className="btn btn-primary" data-testid="open-drawer" onClick={() => setDrawerOpen(true)}>
            映射清单
            <span className="btn-badge" data-testid="drawer-entry-badge">{stats.totalMappings}</span>
          </button>
          <button type="button" className="btn btn-ghost" data-testid="reset-data" onClick={handleResetData}>
            重置数据
          </button>
        </div>
      </header>

      <FilterBar
        filter={filter}
        sourceCategories={sourceCategories}
        targetCategories={targetCategories}
        onPatch={patchFilter}
        onReset={resetFilter}
      />

      <MappingBoard
        sourceFields={visibleSourceFields}
        targetFields={visibleTargetFields}
        totalSourceCount={SOURCE_FIELDS.length}
        totalTargetCount={TARGET_FIELDS.length}
        mappings={state.mappings}
        evaluatedById={evaluatedById}
        stats={stats}
        conflictSourceIds={conflictSourceIds}
        conflictTargetIds={conflictTargetIds}
        selectedMappingId={state.selectedMappingId}
        locateSignal={locateSignal}
        onCreateMapping={handleCreateMapping}
        onActivateMapping={handleActivateMapping}
        onClearFilter={resetFilter}
      />

      <MappingDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        evaluated={stats.evaluated}
        targetsById={targetsById}
        visibleSourceIds={visible.sourceIds}
        visibleTargetIds={visible.targetIds}
        mergeStrategies={state.mergeStrategies}
        fanOut={stats.fanOut}
        onTransform={handleTransform}
        onMerge={handleMerge}
        onRemove={handleRemove}
        onLocate={handleLocate}
      />

      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
