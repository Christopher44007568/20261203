import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getDefaultDataset } from './generateData';
import {
  buildFilterSummaryAnnouncement,
  buildMigrationAnnouncement,
  computeView,
  getDefaultExpanded,
  getAllBranchIds,
  moveCursor,
  pageCursor,
  resolveArrowLeft,
  resolveArrowRight,
  resolveFocusMigration,
  ROW_HEIGHT,
} from './logic';
import type { FlatRow } from './types';

export interface LiveMessage {
  seq: number;
  text: string;
}

const EMPTY_EXPANDED: ReadonlySet<string> = new Set();

export interface ScrollApi {
  scrollToIndex: (index: number) => void;
}

/** 档案 TreeGrid 的全部状态、派生视图、焦点对账与键盘动作 */
export function useArchiveExplorer() {
  const dataset = useMemo(() => getDefaultDataset(), []);

  const [query, setQuery] = useState('');
  const [expanded, setExpanded] = useState<Set<string>>(() => getDefaultExpanded(dataset));
  const [filterCollapsed, setFilterCollapsed] = useState<Set<string>>(() => new Set());
  const [focusedId, setFocusedId] = useState<string | null>(() => dataset.roots[0]?.id ?? null);
  const [selectedId, setSelectedId] = useState<string | null>(() => dataset.roots[0]?.id ?? null);
  const [viewportHeight, setViewportHeight] = useState(640);
  const [live, setLive] = useState<LiveMessage>({ seq: 0, text: '' });
  const [migrationNotice, setMigrationNotice] = useState<string | null>(null);

  const scrollApiRef = useRef<ScrollApi>({ scrollToIndex: () => {} });
  const prevQueryRef = useRef(query);

  const view = useMemo(
    () => computeView(dataset, query, expanded, filterCollapsed),
    [dataset, query, expanded, filterCollapsed],
  );

  const announce = useCallback((text: string) => {
    setLive((previous) => ({ seq: previous.seq + 1, text }));
  }, []);

  // 焦点对账：视图行变化后确保焦点可见；被筛选/折叠隐藏时迁移到最近可见祖先并播报
  useEffect(() => {
    const queryChanged = prevQueryRef.current !== query;
    prevQueryRef.current = query;

    if (focusedId && view.visibleIds.has(focusedId)) {
      if (queryChanged) {
        announce(buildFilterSummaryAnnouncement(query, view));
        setMigrationNotice(null);
      }
      return;
    }

    const migration = resolveFocusMigration(focusedId, view, dataset);
    if (!migration || migration.reason === 'none') {
      setFocusedId(null);
      const text = buildMigrationAnnouncement(
        { reason: 'none', index: -1, id: '' },
        view.rows,
        query,
        view.matchCount,
        view.keptCount,
      );
      announce(text);
      setMigrationNotice(text);
      return;
    }

    setFocusedId(migration.id);
    scrollApiRef.current.scrollToIndex(migration.index);
    const text = buildMigrationAnnouncement(
      migration,
      view.rows,
      query,
      view.matchCount,
      view.keptCount,
    );
    announce(text);
    setMigrationNotice(text);
  }, [view, query, focusedId, dataset, announce]);

  const updateQuery = useCallback((value: string) => {
    setQuery(value);
    // 新关键字下重置过滤态的手动折叠，保证祖先路径全部展开
    setFilterCollapsed(new Set());
  }, []);

  const navigateToIndex = useCallback(
    (index: number) => {
      const rows = view.rows;
      if (rows.length === 0) return;
      const clamped = Math.max(0, Math.min(rows.length - 1, index));
      const row = rows[clamped];
      setFocusedId(row.id);
      scrollApiRef.current.scrollToIndex(clamped);
    },
    [view.rows],
  );

  const handleRowClick = useCallback((row: FlatRow) => {
    setFocusedId(row.id);
    setSelectedId(row.id);
  }, []);

  const handleSelect = useCallback((id: string) => {
    setSelectedId(id);
  }, []);

  /** 展开/折叠分支：过滤态写入 filterCollapsed，浏览态写入 expanded */
  const toggleBranch = useCallback(
    (row: FlatRow) => {
      setFocusedId(row.id);
      if (view.isFiltering) {
        setFilterCollapsed((previous) => {
          const next = new Set(previous);
          if (row.expanded) next.add(row.id);
          else next.delete(row.id);
          return next;
        });
      } else {
        setExpanded((previous) => {
          const next = new Set(previous);
          if (row.expanded) next.delete(row.id);
          else next.add(row.id);
          return next;
        });
      }
    },
    [view.isFiltering],
  );

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      const rows = view.rows;
      if (rows.length === 0) {
        if (event.key === 'Escape' && query) updateQuery('');
        return;
      }
      const focusedRow = rows.find((row) => row.id === focusedId) ?? null;
      const pageSize = Math.max(1, Math.floor(viewportHeight / ROW_HEIGHT) - 1);

      switch (event.key) {
        case 'ArrowDown':
          event.preventDefault();
          navigateToIndex(moveCursor(rows, focusedId, 1));
          break;
        case 'ArrowUp':
          event.preventDefault();
          navigateToIndex(moveCursor(rows, focusedId, -1));
          break;
        case 'Home':
          event.preventDefault();
          navigateToIndex(0);
          break;
        case 'End':
          event.preventDefault();
          navigateToIndex(rows.length - 1);
          break;
        case 'PageDown':
          event.preventDefault();
          navigateToIndex(pageCursor(rows, focusedId, 1, pageSize));
          break;
        case 'PageUp':
          event.preventDefault();
          navigateToIndex(pageCursor(rows, focusedId, -1, pageSize));
          break;
        case 'ArrowRight': {
          event.preventDefault();
          if (!focusedRow) {
            navigateToIndex(0);
            break;
          }
          const result = resolveArrowRight(focusedRow, rows);
          if (result.expandId) {
            toggleBranch({ ...focusedRow, expanded: false });
          } else if (result.focusId) {
            const targetIndex = rows.findIndex((row) => row.id === result.focusId);
            if (targetIndex >= 0) navigateToIndex(targetIndex);
          }
          break;
        }
        case 'ArrowLeft': {
          event.preventDefault();
          if (!focusedRow) {
            navigateToIndex(0);
            break;
          }
          const result = resolveArrowLeft(focusedRow, rows);
          if (result.collapseId) {
            toggleBranch({ ...focusedRow, expanded: true });
          } else if (result.focusId) {
            const targetIndex = rows.findIndex((row) => row.id === result.focusId);
            if (targetIndex >= 0) navigateToIndex(targetIndex);
          }
          break;
        }
        case 'Enter':
        case ' ':
        case 'Spacebar':
          event.preventDefault();
          if (focusedId) setSelectedId(focusedId);
          break;
        case 'Escape':
          if (query) {
            event.preventDefault();
            updateQuery('');
          }
          break;
        default:
          break;
      }
    },
    [view.rows, focusedId, view.isFiltering, viewportHeight, query, navigateToIndex, toggleBranch, updateQuery],
  );

  const expandAll = useCallback(() => {
    updateQuery('');
    setFilterCollapsed(new Set());
    setExpanded(getAllBranchIds(dataset));
    announce(`已展开全部层级，十万级节点全部进入可滚动视图（共 ${dataset.totalNodes.toLocaleString('zh-CN')} 行）。`);
  }, [dataset, updateQuery, announce]);

  const collapseAll = useCallback(() => {
    updateQuery('');
    setFilterCollapsed(new Set());
    setExpanded(new Set(EMPTY_EXPANDED));
  }, [updateQuery]);

  const resetView = useCallback(() => {
    updateQuery('');
    setFilterCollapsed(new Set());
    setExpanded(getDefaultExpanded(dataset));
  }, [dataset, updateQuery]);

  const handleViewportResize = useCallback((height: number) => {
    setViewportHeight((previous) => (Math.abs(previous - height) > 1 ? height : previous));
  }, []);

  const selectedRecord = selectedId ? dataset.index.get(selectedId) ?? null : null;

  return {
    dataset,
    query,
    updateQuery,
    view,
    focusedId,
    selectedId,
    selectedRecord,
    live,
    migrationNotice,
    viewportHeight,
    scrollApiRef,
    handleKeyDown,
    handleRowClick,
    handleSelect,
    toggleBranch,
    expandAll,
    collapseAll,
    resetView,
    handleViewportResize,
  };
}
