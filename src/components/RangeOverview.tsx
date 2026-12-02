import { CalendarRange, RotateCcw } from "lucide-react";
import {
  formatDateKey,
  normalizeDateRange,
  type DateRange,
  type EventGroup,
} from "../model/timeline";
import { useRef } from "react";

interface RangeOverviewProps {
  groups: EventGroup[];
  range: DateRange;
  onRangeChange: (range: DateRange) => void;
}

export function RangeOverview({
  groups,
  range,
  onRangeChange,
}: RangeOverviewProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const dragAnchor = useRef<number | null>(null);
  const normalized = normalizeDateRange(range);
  const customRange = Boolean(normalized.start || normalized.end);
  const startKey = normalized.start ?? groups[0]?.dateKey ?? "";
  const endKey = normalized.end ?? groups[groups.length - 1]?.dateKey ?? "";
  const visibleGroups = groups.filter(
    (group) =>
      (!customRange ||
        (group.dateKey >= startKey && group.dateKey <= endKey)),
  );
  const visibleEvents = visibleGroups.reduce(
    (total, group) => total + group.events.length,
    0,
  );
  const maxCount = Math.max(...groups.map((group) => group.events.length), 1);

  const indexAt = (clientX: number) => {
    const bounds = trackRef.current?.getBoundingClientRect();
    if (!bounds || groups.length === 0) return 0;
    const ratio = (clientX - bounds.left) / bounds.width;
    return Math.max(0, Math.min(groups.length - 1, Math.floor(ratio * groups.length)));
  };

  const selectIndexes = (anchor: number, current: number) => {
    const from = Math.min(anchor, current);
    const to = Math.max(anchor, current);
    onRangeChange({
      start: groups[from].dateKey,
      end: groups[to].dateKey,
    });
  };

  return (
    <section className="range-overview" aria-label="日期范围选择">
      <div className="range-heading">
        <div>
          <span className="eyebrow">
            <CalendarRange size={14} />
            时间刻度
          </span>
          <h2>压缩日期轴</h2>
        </div>
        <div className="range-heading-side">
          <span className="compressed-badge">
            <span className="live-dot" />
            仅显示有事件的日期
          </span>
          {customRange ? (
            <button
              className="text-button"
              type="button"
              onClick={() => onRangeChange({ start: null, end: null })}
            >
              <RotateCcw size={13} />
              全部日期
            </button>
          ) : (
            <span className="range-tip">拖动选择日期范围</span>
          )}
        </div>
      </div>

      <div
        ref={trackRef}
        className="range-track"
        onPointerDown={(event) => {
          event.preventDefault();
          event.currentTarget.setPointerCapture(event.pointerId);
          const index = indexAt(event.clientX);
          dragAnchor.current = index;
          selectIndexes(index, index);
        }}
        onPointerMove={(event) => {
          if (dragAnchor.current === null) return;
          selectIndexes(dragAnchor.current, indexAt(event.clientX));
        }}
        onPointerUp={(event) => {
          if (event.currentTarget.hasPointerCapture(event.pointerId)) {
            event.currentTarget.releasePointerCapture(event.pointerId);
          }
          dragAnchor.current = null;
        }}
        onPointerCancel={() => {
          dragAnchor.current = null;
        }}
      >
        <div className="range-grid" aria-hidden="true" />
        <div className="range-bars">
          {groups.map((group) => {
            const selected =
              !customRange ||
              (group.dateKey >= startKey && group.dateKey <= endKey);
            const height = Math.round(
              28 + (group.events.length / maxCount) * 72,
            );
            return (
              <div
                className={`range-day ${selected ? "selected" : ""}`}
                key={group.dateKey}
                title={`${formatDateKey(group.dateKey)} · ${group.events.length} 个事件`}
              >
                <span style={{ height: `${height}%` }} />
              </div>
            );
          })}
        </div>
      </div>

      <div className="range-caption">
        <span>{groups[0] ? formatDateKey(groups[0].dateKey) : "—"}</span>
        <span className="range-selection">
          {visibleGroups.length > 0
            ? `${visibleGroups.length} 天 · ${visibleEvents} 个事件`
            : "范围内没有事件"}
        </span>
        <span>
          {groups.length > 0
            ? formatDateKey(groups[groups.length - 1].dateKey)
            : "—"}
        </span>
      </div>
    </section>
  );
}
