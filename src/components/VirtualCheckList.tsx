import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { selectionStore, useSelectionVersion } from '../lib/selectionStore';
import {
  clampScrollTopForRow,
  getVirtualRange,
  type VisibleModel,
} from '../lib/visibleModel';
import { VIRTUAL_OVERSCAN, type ItemRow } from '../types';
import { TOTAL_ITEM_COUNT } from '../data/checkItems';
import { CheckRow } from './CheckRow';
import { GroupHeader } from './GroupHeader';

interface VirtualCheckListProps {
  model: VisibleModel;
  collapsedGroupIds: ReadonlySet<string>;
  onToggleCollapse: (groupId: string) => void;
}

export function VirtualCheckList({
  model,
  collapsedGroupIds,
  onToggleCollapse,
}: VirtualCheckListProps) {
  // 任何勾选变化都触发本组件重渲染，使窗口内行的 checked 与仓库一致。
  useSelectionVersion();

  const scrollRef = useRef<HTMLDivElement>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(720);
  const scrollFrameRef = useRef<number | null>(null);

  const [cursorId, setCursorId] = useState<string | null>(
    () => model.itemRows[0]?.item.id ?? null,
  );
  const cursorIdRef = useRef<string | null>(cursorId);
  cursorIdRef.current = cursorId;
  const modelRef = useRef(model);
  modelRef.current = model;

  // 监听视口尺寸（布局变化、窗口缩放）。
  useLayoutEffect(() => {
    const element = scrollRef.current;
    if (!element) return;
    const update = () => setViewportHeight(element.clientHeight);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // 滚动事件用 rAF 节流，避免高频 setState。
  const handleScroll = useCallback(() => {
    if (scrollFrameRef.current !== null) return;
    scrollFrameRef.current = requestAnimationFrame(() => {
      scrollFrameRef.current = null;
      const element = scrollRef.current;
      if (element) setScrollTop(element.scrollTop);
    });
  }, []);

  useEffect(() => {
    return () => {
      if (scrollFrameRef.current !== null) cancelAnimationFrame(scrollFrameRef.current);
    };
  }, []);

  // 筛选或折叠导致模型变化后，光标若已不在模型中则回到第一项。
  useEffect(() => {
    if (cursorId && model.itemRowById.has(cursorId)) return;
    setCursorId(model.itemRows[0]?.item.id ?? null);
  }, [model, cursorId]);

  /**
   * 命令式把目标行滚入视口。scrollTop 状态只由 scroll 事件的 rAF 回调回写，
   * 避免“效应里 setState → 重渲染 → 效应再 setState”的连锁更新。
   */
  const scrollRowIntoView = useCallback((row: ItemRow) => {
    const element = scrollRef.current;
    if (!element) return;
    const nextTop = clampScrollTopForRow(
      row.top,
      row.height,
      element.scrollTop,
      element.clientHeight,
      modelRef.current.totalHeight,
    );
    if (nextTop !== element.scrollTop) element.scrollTop = nextTop;
  }, []);

  /** 直接聚焦已挂载的检查行（分组控件跳转且光标未变化时的兜底）。 */
  const focusItemElement = useCallback((id: string) => {
    const element = scrollRef.current;
    if (!element) return;
    const target = element.querySelector<HTMLElement>(
      `[data-testid="check-item"][data-item-id="${id}"]`,
    );
    target?.focus({ preventScroll: true });
  }, []);

  // 模型总高度变小时夹取滚动位置；滚动事件会把新位置回写到 scrollTop 状态。
  useEffect(() => {
    const element = scrollRef.current;
    if (!element) return;
    const maxScroll = Math.max(0, model.totalHeight - element.clientHeight);
    if (element.scrollTop > maxScroll) element.scrollTop = maxScroll;
  }, [model.totalHeight]);

  // 筛选/折叠导致光标重置后，兜底把新光标行滚入视口（键盘移动已在事件内同步滚动）。
  useEffect(() => {
    if (!cursorId) return;
    const row = model.itemRowById.get(cursorId);
    if (row) scrollRowIntoView(row);
  }, [cursorId, model, scrollRowIntoView]);

  const moveCursor = useCallback(
    (delta: number) => {
      const currentModel = modelRef.current;
      const currentId = cursorIdRef.current;
      const currentIndex = currentId ? currentModel.itemIndexById.get(currentId) ?? -1 : -1;
      const startIndex = currentIndex < 0 ? 0 : currentIndex;
      const nextIndex = Math.min(
        currentModel.itemRows.length - 1,
        Math.max(0, startIndex + delta),
      );
      const nextRow = currentModel.itemRows[nextIndex];
      if (!nextRow) return;
      setCursorId(nextRow.item.id);
      scrollRowIntoView(nextRow);
    },
    [scrollRowIntoView],
  );

  const jumpCursor = useCallback(
    (target: 'first' | 'last') => {
      const currentModel = modelRef.current;
      const row =
        target === 'first'
          ? currentModel.itemRows[0]
          : currentModel.itemRows[currentModel.itemRows.length - 1];
      if (!row) return;
      setCursorId(row.item.id);
      scrollRowIntoView(row);
    },
    [scrollRowIntoView],
  );

  const handleRowClick = useCallback((id: string) => {
    setCursorId(id);
    selectionStore.toggle(id);
  }, []);

  const handleKeyToggle = useCallback((id: string) => {
    selectionStore.toggle(id);
  }, []);

  const handleGroupSelection = useCallback((groupId: string) => {
    const ids = modelRef.current.groupItemIds.get(groupId) ?? [];
    selectionStore.toggleMany(ids);
  }, []);

  // 从分组头控件按 ↑/↓ 时，把键盘光标带到本组首项或上一分组末项。
  const navigateGroupItems = useCallback(
    (groupId: string, direction: 1 | -1) => {
      const currentModel = modelRef.current;
      const groupIndex = currentModel.groupRows.findIndex((groupRow) => groupRow.group.id === groupId);
      let ids: readonly string[] | undefined;
      if (direction === 1) {
        ids = currentModel.groupItemIds.get(groupId);
      } else {
        const previousGroup = groupIndex > 0 ? currentModel.groupRows[groupIndex - 1] : undefined;
        ids = previousGroup
          ? currentModel.groupItemIds.get(previousGroup.group.id)
          : currentModel.groupItemIds.get(groupId);
      }
      const targetId = direction === 1 ? ids?.[0] : ids?.[ids.length - 1];
      const targetRow = targetId ? currentModel.itemRowById.get(targetId) : undefined;
      if (!targetRow) return;
      setCursorId(targetRow.item.id);
      scrollRowIntoView(targetRow);
      focusItemElement(targetRow.item.id);
      requestAnimationFrame(() => focusItemElement(targetRow.item.id));
    },
    [scrollRowIntoView, focusItemElement],
  );

  const range = getVirtualRange(model.rows, scrollTop, viewportHeight, VIRTUAL_OVERSCAN);
  const visibleRows = model.rows.slice(range.start, range.end);
  const renderedItemCount = visibleRows.filter((row) => row.kind === 'item').length;

  return (
    <section className="virtual-list" data-testid="checklist" aria-label="检查项虚拟清单">
      <div
        ref={scrollRef}
        className="virtual-viewport"
        data-testid="virtual-viewport"
        onScroll={handleScroll}
      >
        <div
          className="virtual-spacer"
          style={{ height: model.totalHeight }}
          data-testid="virtual-spacer"
          data-total-height={model.totalHeight}
        >
          {visibleRows.map((row) => {
            if (row.kind === 'group') {
              const groupIds = model.groupItemIds.get(row.group.id) ?? [];
              let selectedCount = 0;
              for (const id of groupIds) {
                if (selectionStore.has(id)) selectedCount += 1;
              }
              return (
                <GroupHeader
                  key={row.key}
                  row={row}
                  expanded={!collapsedGroupIds.has(row.group.id)}
                  selectedCount={selectedCount}
                  totalInModel={groupIds.length}
                  onToggleCollapse={onToggleCollapse}
                  onToggleGroupSelection={handleGroupSelection}
                  onNavigateGroupItems={navigateGroupItems}
                />
              );
            }
            return (
              <CheckRow
                key={row.key}
                item={row.item}
                groupCode={row.groupCode}
                top={row.top}
                height={row.height}
                checked={selectionStore.has(row.item.id)}
                isCursor={row.item.id === cursorId}
                onRowClick={handleRowClick}
                onToggle={handleKeyToggle}
                onMove={moveCursor}
                onJump={jumpCursor}
              />
            );
          })}
        </div>
      </div>
      <div className="statusbar" data-testid="status-bar">
        <span className="statusbar-info">
          共 <strong>{TOTAL_ITEM_COUNT.toLocaleString('zh-CN')}</strong> 项检查
          · 筛选命中 <strong>{model.filteredItemCount.toLocaleString('zh-CN')}</strong>
          {' '}· 当前列表 <strong>{model.visibleItemCount.toLocaleString('zh-CN')}</strong> 项 /{' '}
          {model.groupRows.length} 个分组
        </span>
        <span className="statusbar-window" title="虚拟滚动实际挂载的行数">
          挂载 {renderedItemCount} 行 · 窗口 {range.start + 1}–{range.end}
        </span>
        <span className="statusbar-hints">
          <kbd>↑</kbd>
          <kbd>↓</kbd> 逐项移动
          <kbd>Space</kbd> 勾选
          <kbd>Home</kbd>
          <kbd>End</kbd> 首尾
        </span>
      </div>
    </section>
  );
}
