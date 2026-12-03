import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent, KeyboardEvent as ReactKeyboardEvent } from 'react';
import type { FieldDef, FieldSide, Mapping } from './mapping/types';
import type { EvaluatedMapping, MappingStats } from './mapping/engine';
import { type AnchorRegistry } from './mapping/anchors';
import FieldPanel from './components/FieldPanel';
import LinkLayer, { type DragState } from './components/LinkLayer';

export interface LocateSignal {
  side: FieldSide;
  fieldId: string;
  nonce: number;
}

interface MappingBoardProps {
  sourceFields: FieldDef[];
  targetFields: FieldDef[];
  totalSourceCount: number;
  totalTargetCount: number;
  mappings: Mapping[];
  evaluatedById: Map<string, EvaluatedMapping>;
  stats: MappingStats;
  conflictSourceIds: Set<string>;
  conflictTargetIds: Set<string>;
  selectedMappingId: string | null;
  locateSignal: LocateSignal | null;
  onCreateMapping: (sourceId: string, targetId: string) => void;
  onActivateMapping: (mappingId: string) => void;
  onClearFilter: () => void;
}

const DRAG_THRESHOLD = 6;

export default function MappingBoard(props: MappingBoardProps) {
  const {
    sourceFields,
    targetFields,
    totalSourceCount,
    totalTargetCount,
    mappings,
    evaluatedById,
    stats,
    conflictSourceIds,
    conflictTargetIds,
    selectedMappingId,
    locateSignal,
    onCreateMapping,
    onActivateMapping,
    onClearFilter,
  } = props;

  const anchorRegistry = useRef<Map<string, HTMLElement>>(new Map()) as AnchorRegistry;
  const [hoverKey, setHoverKey] = useState<string | null>(null);
  const [drag, setDrag] = useState<DragState | null>(null);
  const dragRef = useRef<DragState | null>(null);
  const dragCleanupRef = useRef<(() => void) | null>(null);
  const [armedSourceId, setArmedSourceId] = useState<string | null>(null);
  const [flashFieldId, setFlashFieldId] = useState<string | null>(null);
  const flashTimerRef = useRef<number>(0);

  const registerAnchor = useCallback((key: string, el: HTMLElement | null) => {
    if (el) anchorRegistry.current.set(key, el);
    else anchorRegistry.current.delete(key);
  }, [anchorRegistry]);

  const mappingByField = useMemo(() => {
    const map = new Map<string, Mapping[]>();
    for (const mapping of mappings) {
      for (const fieldId of [mapping.sourceId, mapping.targetId]) {
        const list = map.get(fieldId);
        if (list) list.push(mapping);
        else map.set(fieldId, [mapping]);
      }
    }
    return map;
  }, [mappings]);

  const fieldLabelById = useMemo(() => {
    const map = new Map<string, string>();
    for (const field of [...sourceFields, ...targetFields]) map.set(field.id, field.label);
    return map;
  }, [sourceFields, targetFields]);

  /** 命中测试：优先用 elementFromPoint 找目标行 */
  const hitTarget = useCallback((x: number, y: number): string | null => {
    const element = document.elementFromPoint(x, y);
    const row = element?.closest?.('[data-side="target"][data-field-row]') as HTMLElement | null;
    return row?.dataset.fieldId ?? null;
  }, []);

  const startSourceDrag = useCallback(
    (event: ReactPointerEvent<HTMLButtonElement>, sourceId: string) => {
      if (event.button !== 0) return;
      event.preventDefault();
      setArmedSourceId(null);

      const startX = event.clientX;
      const startY = event.clientY;
      const initial: DragState = {
        sourceId,
        pointerX: startX,
        pointerY: startY,
        hoverTargetId: null,
        moved: false,
      };
      dragRef.current = initial;
      setDrag(initial);

      let rafId = 0;
      let latestX = startX;
      let latestY = startY;

      const cleanup = () => {
        window.removeEventListener('pointermove', handleMove);
        window.removeEventListener('pointerup', handleUp);
        window.removeEventListener('pointercancel', handleCancel);
        if (rafId) cancelAnimationFrame(rafId);
        dragCleanupRef.current = null;
      };

      const handleMove = (native: PointerEvent) => {
        latestX = native.clientX;
        latestY = native.clientY;
        if (rafId) return;
        rafId = requestAnimationFrame(() => {
          rafId = 0;
          const current = dragRef.current;
          if (!current) return;
          const moved =
            current.moved || Math.hypot(latestX - startX, latestY - startY) > DRAG_THRESHOLD;
          const next: DragState = {
            ...current,
            pointerX: latestX,
            pointerY: latestY,
            hoverTargetId: hitTarget(latestX, latestY),
            moved,
          };
          dragRef.current = next;
          setDrag(next);
        });
      };

      const finish = (native: PointerEvent | null) => {
        const current = dragRef.current;
        const x = native?.clientX ?? latestX;
        const y = native?.clientY ?? latestY;
        const hover = hitTarget(x, y);
        cleanup();
        dragRef.current = null;
        setDrag(null);
        if (!current) return;
        if (hover) {
          onCreateMapping(current.sourceId, hover);
        } else if (!current.moved) {
          // 按下后几乎没移动：视为单击，切换“点击连线”模式
          setArmedSourceId((prev) => (prev === current.sourceId ? null : current.sourceId));
        }
      };
      const handleUp = (native: PointerEvent) => finish(native);
      const handleCancel = () => finish(null);

      window.addEventListener('pointermove', handleMove, { passive: true });
      window.addEventListener('pointerup', handleUp);
      window.addEventListener('pointercancel', handleCancel);
      dragCleanupRef.current = cleanup;
    },
    [hitTarget, onCreateMapping],
  );

  const handleSourceKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLButtonElement>, fieldId: string) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        setArmedSourceId((prev) => (prev === fieldId ? null : fieldId));
      }
    },
    [],
  );

  const handleTargetAnchorClick = useCallback(
    (targetId: string) => {
      if (armedSourceId) {
        onCreateMapping(armedSourceId, targetId);
        setArmedSourceId(null);
      }
    },
    [armedSourceId, onCreateMapping],
  );

  // Esc 退出点击连线模式
  useEffect(() => {
    if (!armedSourceId) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setArmedSourceId(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [armedSourceId]);

  // 拖拽到边缘时自动滚动（外层横向画布 + 两个面板纵向列表）
  const dragActive = drag !== null;
  useEffect(() => {
    if (!dragActive) return;
    const timer = window.setInterval(() => {
      const current = dragRef.current;
      if (!current) return;
      const { pointerX: x, pointerY: y } = current;
      const board = document.querySelector<HTMLElement>('[data-board-viewport]');
      if (board) {
        const rect = board.getBoundingClientRect();
        if (x < rect.left + 56) board.scrollLeft -= 18;
        else if (x > rect.right - 56) board.scrollLeft += 18;
      }
      (['source', 'target'] as FieldSide[]).forEach((side) => {
        const scroller = document.querySelector<HTMLElement>(`[data-panel-scroll="${side}"]`);
        if (!scroller) return;
        const rect = scroller.getBoundingClientRect();
        if (x < rect.left || x > rect.right) return;
        if (y < rect.top + 48) scroller.scrollTop -= 14;
        else if (y > rect.bottom - 48) scroller.scrollTop += 14;
      });
    }, 24);
    return () => window.clearInterval(timer);
  }, [dragActive]);

  // 卸载时清理拖拽监听
  useEffect(() => () => dragCleanupRef.current?.(), []);

  // 抽屉“定位”：滚动到目标行并闪烁
  useEffect(() => {
    if (!locateSignal) return;
    const row = document.querySelector<HTMLElement>(
      `[data-side="${locateSignal.side}"][data-field-row][data-field-id="${locateSignal.fieldId}"]`,
    );
    if (row) {
      row.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
      setFlashFieldId(locateSignal.fieldId);
      window.clearTimeout(flashTimerRef.current);
      flashTimerRef.current = window.setTimeout(() => setFlashFieldId(null), 1800);
    }
  }, [locateSignal]);

  const handleRowActivate = useCallback(
    (field: FieldDef) => {
      const related = mappingByField.get(field.id) ?? [];
      const first = related[0];
      if (first) onActivateMapping(first.id);
    },
    [mappingByField, onActivateMapping],
  );

  const armedLabel = armedSourceId ? fieldLabelById.get(armedSourceId) ?? armedSourceId : null;
  const dragSourceLabel = drag ? fieldLabelById.get(drag.sourceId) ?? drag.sourceId : null;
  const dragTargetLabel = drag?.hoverTargetId
    ? fieldLabelById.get(drag.hoverTargetId) ?? drag.hoverTargetId
    : null;

  return (
    <main className={`board-viewport ${dragActive ? 'is-dragging' : ''}`} data-board-viewport>
      <div className="board-canvas" data-testid="board-canvas">
        <div className="board-cols">
          <FieldPanel
            side="source"
            title="来源字段"
            caption="业务库 · ODS（可纵向滚动）"
            fields={sourceFields}
            totalCount={totalSourceCount}
            mappings={mappings}
            conflictFieldIds={conflictSourceIds}
            fanOut={stats.fanOut}
            anchorRegistry={anchorRegistry}
            registerAnchor={registerAnchor}
            hoverKey={hoverKey}
            onHoverKey={setHoverKey}
            armedSourceId={armedSourceId}
            flashFieldId={flashFieldId}
            selectedMappingId={selectedMappingId}
            mappingByField={mappingByField}
            onSourcePointerDown={startSourceDrag}
            onSourceKeyDown={handleSourceKeyDown}
            onTargetAnchorClick={handleTargetAnchorClick}
            onRowActivate={handleRowActivate}
            onClearFilter={onClearFilter}
          />

          <div className="lane" data-lane>
            <div className="lane-grid" aria-hidden="true" />
            <div className="lane-center-hint">
              <div className="lane-hint-icon" aria-hidden="true">⇄</div>
              <p>拖拽锚点建立映射</p>
              <span>连线锚点随滚动实时重算</span>
            </div>
            <div className="lane-legend" data-testid="lane-legend">
              <span className="legend-item"><i className="legend-line legend-ok" />可直接映射</span>
              <span className="legend-item"><i className="legend-line legend-warn" />转换冲突（警告）</span>
              <span className="legend-item"><i className="legend-line legend-error" />硬冲突</span>
              <span className="legend-item"><i className="legend-dot" />多源汇聚目标</span>
            </div>
          </div>

          <FieldPanel
            side="target"
            title="目标字段"
            caption="数仓 · DWD / DWS（可纵向滚动）"
            fields={targetFields}
            totalCount={totalTargetCount}
            mappings={mappings}
            conflictFieldIds={conflictTargetIds}
            fanOut={stats.fanOut}
            anchorRegistry={anchorRegistry}
            registerAnchor={registerAnchor}
            hoverKey={hoverKey}
            onHoverKey={setHoverKey}
            armedSourceId={armedSourceId}
            flashFieldId={flashFieldId}
            selectedMappingId={selectedMappingId}
            mappingByField={mappingByField}
            onSourcePointerDown={startSourceDrag}
            onSourceKeyDown={handleSourceKeyDown}
            onTargetAnchorClick={handleTargetAnchorClick}
            onRowActivate={handleRowActivate}
            onClearFilter={onClearFilter}
          />
        </div>

        <LinkLayer
          anchorRegistry={anchorRegistry}
          mappings={mappings}
          evaluatedById={evaluatedById}
          selectedMappingId={selectedMappingId}
          hoverKey={hoverKey}
          drag={drag}
          onActivateMapping={onActivateMapping}
        />

        {armedLabel ? (
          <div className="armed-banner" data-testid="armed-banner" role="status">
            已选择来源「<strong>{armedLabel}</strong>」，请点击右侧目标字段的圆点锚点（Esc 取消）
            <button type="button" onClick={() => setArmedSourceId(null)}>取消</button>
          </div>
        ) : null}

        {drag && drag.moved ? (
          <div
            className="drag-cursor-chip"
            data-testid="drag-cursor-chip"
            style={{ left: drag.pointerX + 16, top: drag.pointerY + 16 }}
          >
            <span className="drag-chip-source">{dragSourceLabel}</span>
            <span className="drag-chip-arrow">→</span>
            <span className={drag.hoverTargetId ? 'drag-chip-target is-hot' : 'drag-chip-target'}>
              {dragTargetLabel ?? '拖到目标锚点'}
            </span>
          </div>
        ) : null}
      </div>
    </main>
  );
}
