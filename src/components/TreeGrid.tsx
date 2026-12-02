import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { GRID_HEADER_HEIGHT, highlightSegments, OVERSCAN, ROW_HEIGHT } from '../tree/logic';
import { KIND_LABEL, type FlatRow, type SecurityLevel } from '../tree/types';
import type { ScrollApi } from '../tree/useArchiveExplorer';

const GRID_TEMPLATE =
  'minmax(240px, 1.8fr) 210px minmax(140px, 1fr) 100px 84px 104px 68px';

const SECURITY_CLASS: Record<SecurityLevel, string> = {
  公开: 'sec-open',
  内部: 'sec-internal',
  秘密: 'sec-secret',
  机密: 'sec-confidential',
};

interface TreeGridProps {
  rows: FlatRow[];
  focusedId: string | null;
  selectedId: string | null;
  terms: string[];
  isFiltering: boolean;
  viewportHeight: number;
  scrollApiRef: React.MutableRefObject<ScrollApi>;
  onKeyDown: (event: React.KeyboardEvent<HTMLDivElement>) => void;
  onRowClick: (row: FlatRow) => void;
  onChevronClick: (row: FlatRow) => void;
  onViewportResize: (height: number) => void;
  onVirtualStats?: (stats: { first: number; last: number; rendered: number; total: number }) => void;
}

interface GridRowProps {
  row: FlatRow;
  focused: boolean;
  selected: boolean;
  terms: string[];
  isFiltering: boolean;
  registerRef: (id: string, element: HTMLDivElement | null) => void;
  onClick: (row: FlatRow) => void;
  onChevronClick: (row: FlatRow) => void;
}

const GridRow = memo(function GridRow({
  row,
  focused,
  selected,
  terms,
  isFiltering,
  registerRef,
  onClick,
  onChevronClick,
}: GridRowProps) {
  const segments = isFiltering ? highlightSegments(row.node.title, terms) : null;
  const className = [
    'tg-row',
    `tg-kind-${row.kind}`,
    focused ? 'is-focused' : '',
    selected ? 'is-selected' : '',
    isFiltering && row.selfMatch ? 'is-self-match' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div
      ref={(element) => registerRef(row.id, element)}
      role="row"
      id={`archive-row-${row.id}`}
      aria-rowindex={row.index + 2}
      aria-level={row.depth + 1}
      aria-selected={selected}
      aria-expanded={row.hasChildren ? row.expanded : undefined}
      tabIndex={focused ? 0 : -1}
      className={className}
      style={{ top: row.index * ROW_HEIGHT, height: ROW_HEIGHT, gridTemplateColumns: GRID_TEMPLATE }}
      onClick={() => onClick(row)}
    >
      <div
        role="gridcell"
        className="tg-cell tg-cell-title"
        style={{ paddingLeft: 10 + row.depth * 20 }}
      >
        {row.hasChildren ? (
          <span
            className={`tg-chevron ${row.expanded ? 'is-open' : ''}`}
            aria-hidden="true"
            onClick={(event) => {
              event.stopPropagation();
              onChevronClick(row);
            }}
          >
            <svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path d="M5 3.5L9.5 8L5 12.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
        ) : (
          <span className="tg-chevron-placeholder" aria-hidden="true" />
        )}
        <span className={`tg-kind-badge kind-badge-${row.kind}`}>{KIND_LABEL[row.kind]}</span>
        <span className="tg-title-text" title={row.node.title}>
          {segments
            ? segments.map((segment, index) =>
                segment.hit ? (
                  <mark key={index} className="tg-hit">
                    {segment.text}
                  </mark>
                ) : (
                  <span key={index}>{segment.text}</span>
                ),
              )
            : row.node.title}
        </span>
        {isFiltering && row.selfMatch && (
          <span className="tg-match-flag" title="节点自身命中关键字" aria-hidden="true">
            命中
          </span>
        )}
      </div>
      <div role="gridcell" className="tg-cell tg-cell-code">
        <span className="tg-code-text" title={row.node.code}>{row.node.code}</span>
      </div>
      <div role="gridcell" className="tg-cell tg-cell-origin" title={row.node.origin}>
        {row.node.origin}
      </div>
      <div role="gridcell" className="tg-cell tg-cell-date">{row.node.date}</div>
      <div role="gridcell" className="tg-cell tg-cell-security">
        <span className={`tg-sec-badge ${SECURITY_CLASS[row.node.security]}`}>
          {row.node.security}
        </span>
      </div>
      <div role="gridcell" className="tg-cell tg-cell-retention">{row.node.retention}</div>
      <div role="gridcell" className="tg-cell tg-cell-pages tg-cell-num">
        {row.kind === 'document' && typeof row.node.pages === 'number' ? `${row.node.pages} 页` : '—'}
      </div>
    </div>
  );
});

export function TreeGrid({
  rows,
  focusedId,
  selectedId,
  terms,
  isFiltering,
  viewportHeight: reportedHeight,
  scrollApiRef,
  onKeyDown,
  onRowClick,
  onChevronClick,
  onViewportResize,
  onVirtualStats,
}: TreeGridProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const rowRefs = useRef(new Map<string, HTMLDivElement>());
  const gridFocusedRef = useRef(false);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewportH, setViewportH] = useState(reportedHeight);

  useEffect(() => {
    const element = scrollRef.current;
    if (!element) return;
    const update = () => {
      const height = element.clientHeight;
      setViewportH(height);
      onViewportResize(height);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, [onViewportResize]);

  const scrollToIndex = useCallback(
    (index: number) => {
      const element = scrollRef.current;
      if (!element || rows.length === 0) return;
      const target = Math.max(0, Math.min(rows.length - 1, index));
      const contentTop = GRID_HEADER_HEIGHT + target * ROW_HEIGHT;
      const contentBottom = contentTop + ROW_HEIGHT;
      const viewHeight = element.clientHeight || viewportH;
      let next = element.scrollTop;
      if (target * ROW_HEIGHT - 2 < next) {
        next = Math.max(0, target * ROW_HEIGHT - 2);
      } else if (contentBottom > next + viewHeight - 2) {
        next = contentBottom - viewHeight + 2;
      }
      if (Math.abs(next - element.scrollTop) > 0.5) element.scrollTop = next;
      setScrollTop(next);
    },
    [rows.length, viewportH],
  );

  useEffect(() => {
    scrollApiRef.current = { scrollToIndex };
    return () => {
      scrollApiRef.current = { scrollToIndex: () => {} };
    };
  }, [scrollApiRef, scrollToIndex]);

  const handleScroll = useCallback(() => {
    const element = scrollRef.current;
    if (element) setScrollTop(element.scrollTop);
  }, []);

  const handleGridFocus = useCallback(() => {
    gridFocusedRef.current = true;
  }, []);

  const handleGridBlur = useCallback((event: React.FocusEvent<HTMLDivElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      gridFocusedRef.current = false;
    }
  }, []);

  const registerRef = useCallback((id: string, element: HTMLDivElement | null) => {
    if (element) rowRefs.current.set(id, element);
    else rowRefs.current.delete(id);
  }, []);

  const focusedIndex = focusedId ? rows.findIndex((row) => row.id === focusedId) : -1;

  // 焦点变化后保证目标行在可视区，并在网格持有 DOM 焦点时把焦点落到行上
  useLayoutEffect(() => {
    if (focusedIndex >= 0) scrollToIndex(focusedIndex);
    const element = focusedId ? rowRefs.current.get(focusedId) : undefined;
    if (element && gridFocusedRef.current) {
      element.focus({ preventScroll: true });
    }
  }, [focusedId, focusedIndex, rows, scrollToIndex]);

  const maxScrollTop = Math.max(
    0,
    GRID_HEADER_HEIGHT + rows.length * ROW_HEIGHT - viewportH,
  );
  const effectiveScrollTop = Math.min(scrollTop, maxScrollTop);
  const rangeStart = Math.max(
    0,
    Math.floor((effectiveScrollTop - GRID_HEADER_HEIGHT) / ROW_HEIGHT) - OVERSCAN,
  );
  const rangeEnd = Math.min(
    rows.length,
    Math.ceil((effectiveScrollTop + viewportH - GRID_HEADER_HEIGHT) / ROW_HEIGHT) + OVERSCAN,
  );
  const visibleSlice = rows.slice(rangeStart, rangeEnd);
  const pinnedRow =
    focusedIndex >= 0 && (focusedIndex < rangeStart || focusedIndex >= rangeEnd)
      ? rows[focusedIndex]
      : null;
  const renderRows = pinnedRow && !visibleSlice.some((row) => row.id === pinnedRow.id)
    ? [...visibleSlice, pinnedRow]
    : visibleSlice;

  useEffect(() => {
    onVirtualStats?.({
      first: rangeStart,
      last: rangeEnd,
      rendered: renderRows.length,
      total: rows.length,
    });
  }, [rangeStart, rangeEnd, renderRows.length, rows.length, onVirtualStats]);

  return (
    <div
      ref={scrollRef}
      className="tg-viewport"
      role="treegrid"
      aria-label="档案层级检索 TreeGrid：卷宗、案卷、文件三级"
      aria-rowcount={rows.length + 1}
      onScroll={handleScroll}
      onKeyDown={onKeyDown}
      onFocus={handleGridFocus}
      onBlur={handleGridBlur}
    >
      <div
        className="tg-header"
        role="row"
        aria-rowindex={1}
        style={{ height: GRID_HEADER_HEIGHT, gridTemplateColumns: GRID_TEMPLATE }}
      >
        <div role="columnheader" className="tg-cell tg-cell-title">档案题名</div>
        <div role="columnheader" className="tg-cell tg-cell-code">档号</div>
        <div role="columnheader" className="tg-cell tg-cell-origin">形成单位</div>
        <div role="columnheader" className="tg-cell tg-cell-date">形成日期</div>
        <div role="columnheader" className="tg-cell tg-cell-security">密级</div>
        <div role="columnheader" className="tg-cell tg-cell-retention">保管期限</div>
        <div role="columnheader" className="tg-cell tg-cell-pages tg-cell-num">页数</div>
      </div>

      <div className="tg-spacer" style={{ height: rows.length * ROW_HEIGHT }}>
        {renderRows.map((row) => (
          <GridRow
            key={row.id}
            row={row}
            focused={row.id === focusedId}
            selected={row.id === selectedId}
            terms={terms}
            isFiltering={isFiltering}
            registerRef={registerRef}
            onClick={onRowClick}
            onChevronClick={onChevronClick}
          />
        ))}
      </div>

      {rows.length === 0 && (
        <div className="tg-empty" role="presentation">
          <div className="tg-empty-icon" aria-hidden="true">🗂️</div>
          <p>没有符合关键字的档案节点</p>
          <span>请更换关键词，或按 Esc 清除筛选</span>
        </div>
      )}
    </div>
  );
}
