import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Mapping } from '../mapping/types';
import type { EvaluatedMapping } from '../mapping/engine';
import { anchorKey, type AnchorRegistry } from '../mapping/anchors';

export interface DragState {
  sourceId: string;
  pointerX: number;
  pointerY: number;
  hoverTargetId: string | null;
  moved: boolean;
}

interface Point {
  x: number;
  y: number;
}

interface LinkLayerProps {
  anchorRegistry: AnchorRegistry;
  mappings: Mapping[];
  evaluatedById: Map<string, EvaluatedMapping>;
  selectedMappingId: string | null;
  hoverKey: string | null;
  drag: DragState | null;
  onActivateMapping: (mappingId: string) => void;
}

/** 水平贝塞尔曲线：控制点沿 x 方向展开，保证左右锚点连线平滑 */
export function curvePath(start: Point, end: Point): string {
  const direction = end.x >= start.x ? 1 : -1;
  const distance = Math.abs(end.x - start.x);
  const dx = Math.max(42, Math.min(170, distance * 0.45));
  const c1x = start.x + direction * dx;
  const c2x = end.x - direction * dx;
  return [
    `M ${start.x.toFixed(1)} ${start.y.toFixed(1)}`,
    `C ${c1x.toFixed(1)} ${start.y.toFixed(1)}, ${c2x.toFixed(1)} ${end.y.toFixed(1)}, ${end.x.toFixed(1)} ${end.y.toFixed(1)}`,
  ].join(' ');
}

function bezierMid(start: Point, end: Point): Point {
  const direction = end.x >= start.x ? 1 : -1;
  const dx = Math.max(42, Math.min(170, Math.abs(end.x - start.x) * 0.45));
  const c1 = { x: start.x + direction * dx, y: start.y };
  const c2 = { x: end.x - direction * dx, y: end.y };
  return {
    x: (start.x + 3 * c1.x + 3 * c2.x + end.x) / 8,
    y: (start.y + 3 * c1.y + 3 * c2.y + end.y) / 8,
  };
}

export default function LinkLayer({
  anchorRegistry,
  mappings,
  evaluatedById,
  selectedMappingId,
  hoverKey,
  drag,
  onActivateMapping,
}: LinkLayerProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const rafRef = useRef(0);
  const [positions, setPositions] = useState<Record<string, Point>>({});

  /** 以 SVG 自身矩形为原点测量所有锚点中心，得到与路径同一坐标系的坐标 */
  const measure = useCallback(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const svgRect = svg.getBoundingClientRect();
    const next: Record<string, Point> = {};
    anchorRegistry.current.forEach((el, key) => {
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) return;
      next[key] = {
        x: rect.left + rect.width / 2 - svgRect.left,
        y: rect.top + rect.height / 2 - svgRect.top,
      };
    });
    setPositions((prev) => {
      const prevKeys = Object.keys(prev);
      const nextKeys = Object.keys(next);
      const same =
        prevKeys.length === nextKeys.length &&
        prevKeys.every((key) => {
          const p = prev[key];
          const n = next[key];
          return Boolean(p && n) && Math.abs(p.x - n.x) < 0.4 && Math.abs(p.y - n.y) < 0.4;
        });
      return same ? prev : next;
    });
  }, [anchorRegistry]);

  const scheduleMeasure = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = 0;
      measure();
    });
  }, [measure]);

  // 映射变化（新增 / 删除 / 转换）后同步测量，覆盖锚点挂载时序
  useLayoutEffect(() => {
    measure();
  }, [measure, mappings]);

  // 任意滚动容器（外层横向 / 两个字段面板纵向）、窗口尺寸、画布尺寸变化都重测
  useEffect(() => {
    const onScroll = () => scheduleMeasure();
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onScroll);
    const svg = svgRef.current;
    let observer: ResizeObserver | undefined;
    if (svg && typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => scheduleMeasure());
      observer.observe(svg);
      if (svg.parentElement) observer.observe(svg.parentElement);
    }
    return () => {
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onScroll);
      observer?.disconnect();
      cancelAnimationFrame(rafRef.current);
    };
  }, [scheduleMeasure]);

  const dragPreview = (() => {
    if (!drag) return null;
    const start = positions[anchorKey('source', drag.sourceId)];
    if (!start) return null;
    const svgRect = svgRef.current?.getBoundingClientRect();
    let end: Point;
    if (drag.hoverTargetId) {
      end =
        positions[anchorKey('target', drag.hoverTargetId)] ?? {
          x: drag.pointerX - (svgRect?.left ?? 0),
          y: drag.pointerY - (svgRect?.top ?? 0),
        };
    } else {
      end = {
        x: drag.pointerX - (svgRect?.left ?? 0),
        y: drag.pointerY - (svgRect?.top ?? 0),
      };
    }
    return { start, end, d: curvePath(start, end), mid: bezierMid(start, end) };
  })();

  return (
    <svg
      ref={svgRef}
      className="link-layer"
      data-testid="link-layer"
      aria-hidden="true"
      focusable="false"
    >
      {mappings.map((mapping) => {
        const start = positions[anchorKey('source', mapping.sourceId)];
        const end = positions[anchorKey('target', mapping.targetId)];
        if (!start || !end) return null;
        const assessment = evaluatedById.get(mapping.id)?.assessment;
        const level = assessment?.level ?? 'ok';
        const related =
          hoverKey === anchorKey('source', mapping.sourceId) ||
          hoverKey === anchorKey('target', mapping.targetId);
        const selected = selectedMappingId === mapping.id;
        const d = curvePath(start, end);
        const mid = bezierMid(start, end);

        const stroke =
          level === 'error' ? '#dc2626' : level === 'warn' ? '#d97706' : selected ? '#4338ca' : '#6366f1';
        const width = selected ? 3.6 : level !== 'ok' ? 2.6 : related ? 3 : 1.8;
        const opacity = selected ? 1 : level !== 'ok' ? 0.95 : related ? 1 : 0.55;
        const lineClass =
          level === 'error'
            ? 'link-visible link-error'
            : level === 'warn'
              ? 'link-visible link-warn'
              : selected
                ? 'link-visible link-selected'
                : 'link-visible link-ok';

        return (
          <g key={mapping.id} className={`link-group ${selected ? 'is-selected' : ''} ${related ? 'is-related' : ''}`}>
            <path
              d={d}
              className="link-hit"
              data-mapping-id={mapping.id}
              data-source-id={mapping.sourceId}
              data-target-id={mapping.targetId}
              onClick={() => onActivateMapping(mapping.id)}
            />
            <path
              d={d}
              className={lineClass}
              fill="none"
              stroke={stroke}
              strokeWidth={width}
              strokeOpacity={opacity}
              strokeLinecap="round"
              data-mapping-id={mapping.id}
              data-source-id={mapping.sourceId}
              data-target-id={mapping.targetId}
              data-conflict-level={level}
            />
            {level !== 'ok' ? (
              <g
                className="conflict-marker"
                transform={`translate(${mid.x.toFixed(1)} ${mid.y.toFixed(1)})`}
                data-conflict-mapping={mapping.id}
              >
                <circle r={9} className="conflict-marker-bg" />
                <text className="conflict-marker-text" y={3.2} textAnchor="middle">
                  !
                </text>
                <title>{assessment?.message ?? '存在转换冲突'}</title>
              </g>
            ) : null}
          </g>
        );
      })}

      {dragPreview ? (
        <g className="drag-preview-group" data-testid="drag-preview">
          <path d={dragPreview.d} className="drag-preview-path" fill="none" />
          <circle cx={dragPreview.end.x} cy={dragPreview.end.y} r={5.5} className="drag-preview-tip" />
        </g>
      ) : null}
    </svg>
  );
}
