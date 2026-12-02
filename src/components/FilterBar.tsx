import {
  CircleAlert,
  CircleCheck,
  Gauge,
  Minus,
  Plus,
  RotateCcw,
  Search,
  Shield,
  TriangleAlert,
  X,
} from "lucide-react";
import {
  EVENT_TYPES,
  type EventType,
} from "../model/timeline";

const TYPE_ICONS = {
  error: CircleAlert,
  warning: TriangleAlert,
  performance: Gauge,
  security: Shield,
  resolved: CircleCheck,
};

interface FilterBarProps {
  query: string;
  selectedTypes: EventType[];
  typeCounts: Record<EventType, number>;
  zoom: number;
  onQueryChange: (query: string) => void;
  onToggleType: (type: EventType) => void;
  onSelectAllTypes: () => void;
  onZoomChange: (zoom: number) => void;
  onResetFilters: () => void;
}

export function FilterBar({
  query,
  selectedTypes,
  typeCounts,
  zoom,
  onQueryChange,
  onToggleType,
  onSelectAllTypes,
  onZoomChange,
  onResetFilters,
}: FilterBarProps) {
  const allSelected = selectedTypes.length === EVENT_TYPES.length;
  const hasFilters = Boolean(query) || !allSelected;
  const zoomPercent = Math.round(zoom * 100);

  return (
    <section className="filter-bar" aria-label="时间线筛选">
      <div className="filter-main">
        <label className="search-field">
          <Search size={17} aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            placeholder="搜索事件、服务或负责人…"
            aria-label="搜索事件"
          />
          {query ? (
            <button
              className="icon-button subtle"
              type="button"
              onClick={() => onQueryChange("")}
              aria-label="清除搜索"
            >
              <X size={15} />
            </button>
          ) : (
            <kbd>⌘ K</kbd>
          )}
        </label>

        <div className="filter-divider" />

        <div className="type-filters" role="group" aria-label="事件类型">
          <button
            type="button"
            className={`type-pill all ${allSelected ? "active" : ""}`}
            onClick={onSelectAllTypes}
            aria-pressed={allSelected}
          >
            全部
          </button>
          {EVENT_TYPES.map((type) => {
            const Icon = TYPE_ICONS[type.id];
            const active = selectedTypes.includes(type.id);
            return (
              <button
                type="button"
                key={type.id}
                className={`type-pill ${active ? "active" : ""}`}
                style={
                  {
                    "--type-color": type.color,
                    "--type-soft": type.soft,
                  } as React.CSSProperties
                }
                onClick={() => onToggleType(type.id)}
                aria-pressed={active}
                title={`${active ? "隐藏" : "显示"}${type.label}事件`}
              >
                <Icon size={14} strokeWidth={2.2} />
                <span>{type.label}</span>
                <span className="type-count">{typeCounts[type.id]}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="filter-side">
        {hasFilters ? (
          <button
            type="button"
            className="text-button"
            onClick={onResetFilters}
          >
            <RotateCcw size={14} />
            重置筛选
          </button>
        ) : (
          <span className="filter-hint">
            <span className="live-dot" />
            实时数据
          </span>
        )}

        <div className="zoom-control" aria-label="时间尺度缩放">
          <span className="zoom-label">时间尺度</span>
          <button
            type="button"
            className="zoom-button"
            onClick={() => onZoomChange(zoom - 0.1)}
            disabled={zoom <= 0.75}
            aria-label="缩小时间尺度"
          >
            <Minus size={14} />
          </button>
          <input
            type="range"
            min="0.75"
            max="1.5"
            step="0.05"
            value={zoom}
            onChange={(event) => onZoomChange(Number(event.target.value))}
            aria-label="时间尺度"
          />
          <button
            type="button"
            className="zoom-button"
            onClick={() => onZoomChange(zoom + 0.1)}
            disabled={zoom >= 1.5}
            aria-label="放大时间尺度"
          >
            <Plus size={14} />
          </button>
          <span className="zoom-value">{zoomPercent}%</span>
        </div>
      </div>
    </section>
  );
}
