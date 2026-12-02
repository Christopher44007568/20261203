import {
  ArrowDown,
  ArrowUp,
  CalendarDays,
  Check,
  CircleAlert,
  CircleCheck,
  Clock,
  Command,
  CornerDownLeft,
  Gauge,
  Layers,
  Shield,
  Timer,
  TriangleAlert,
  UserRound,
} from "lucide-react";
import {
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  layoutItems,
  virtualize,
  type SizedItem,
} from "../hooks/useVirtualRows";
import {
  formatFullDate,
  formatTime,
  typeMeta,
  type EventGroup,
  type SelectionSummary,
  type TimelineEvent,
} from "../model/timeline";

const TYPE_ICONS = {
  error: CircleAlert,
  warning: TriangleAlert,
  performance: Gauge,
  security: Shield,
  resolved: CircleCheck,
};

type TimelineRow =
  | {
      kind: "date";
      key: string;
      group: EventGroup;
      groupIndex: number;
    }
  | {
      kind: "event";
      key: string;
      group: EventGroup;
      groupIndex: number;
      event: TimelineEvent;
    };

export function buildTimelineRows(
  groups: EventGroup[],
  zoom: number,
): SizedItem<TimelineRow>[] {
  const eventHeight = Math.max(60, Math.round(80 * zoom));
  const rows: SizedItem<TimelineRow>[] = [];

  groups.forEach((group, groupIndex) => {
    rows.push({
      size: 58,
      data: {
        kind: "date",
        key: `date-${group.dateKey}`,
        group,
        groupIndex,
      },
    });
    group.events.forEach((event) => {
      rows.push({
        size: eventHeight,
        data: {
          kind: "event",
          key: event.id,
          group,
          groupIndex,
          event,
        },
      });
    });
  });

  return rows;
}

interface DateHeaderProps {
  group: EventGroup;
  selectedCount: number;
}

function DateHeader({ group, selectedCount }: DateHeaderProps) {
  const dayNumber = Number(group.dateKey.slice(8));
  const todayKey = new Date().toLocaleDateString("sv-SE");
  const isToday = group.dateKey === todayKey;

  return (
    <div className="date-row">
      <div className="date-leading">
        <span className={`date-number ${isToday ? "today" : ""}`}>
          {dayNumber}
        </span>
        <span className="date-marker" />
      </div>
      <div className="date-copy">
        <div className="date-title-line">
          <h3>{isToday ? "今天" : formatFullDate(group.dateKey)}</h3>
          {isToday && <span className="today-badge">TODAY</span>}
        </div>
        <span className="date-event-count">{group.events.length} 个事件</span>
      </div>
      <div className="date-summary">
        {selectedCount > 0 && (
          <span className="group-selected">
            <Check size={12} />
            已选 {selectedCount}
          </span>
        )}
        <div className="date-type-dots" aria-hidden="true">
          {[...new Set(group.events.map((event) => event.type))].map((type) => (
            <span
              key={type}
              style={{ background: typeMeta(type).color }}
              title={typeMeta(type).label}
            />
          ))}
        </div>
        <CalendarDays size={15} />
      </div>
    </div>
  );
}

interface EventRowProps {
  event: TimelineEvent;
  active: boolean;
  selected: boolean;
  compact: boolean;
  onClick: (event: MouseEvent<HTMLDivElement>) => void;
  onToggle: () => void;
}

function EventRow({
  event,
  active,
  selected,
  compact,
  onClick,
  onToggle,
}: EventRowProps) {
  const meta = typeMeta(event.type);
  const Icon = TYPE_ICONS[event.type];
  const style = {
    "--event-color": meta.color,
    "--event-soft": meta.soft,
  } as CSSProperties;

  return (
    <div
      id={`event-${event.id}`}
      className={`event-row ${selected ? "selected" : ""} ${active ? "active" : ""}`}
      style={style}
      role="option"
      aria-selected={selected}
      onClick={onClick}
    >
      <div className="event-rail">
        <span className="event-icon">
          <Icon size={16} strokeWidth={2.1} />
        </span>
        <span className="rail-line" />
      </div>

      <button
        type="button"
        className={`selection-check ${selected ? "checked" : ""}`}
        aria-label={`${selected ? "取消选择" : "选择"}${event.title}`}
        aria-pressed={selected}
        onClick={(clickEvent) => {
          clickEvent.stopPropagation();
          onToggle();
        }}
      >
        {selected && <Check size={13} strokeWidth={2.5} />}
      </button>

      <div className="event-content">
        <div className="event-main-line">
          <span className="event-type" title={meta.label}>
            {meta.label}
          </span>
          <h4>{event.title}</h4>
          <span className={`priority ${event.priority}`}>
            {event.priority}
          </span>
          {!compact && (
            <span className="issue-key">#{event.issueKey}</span>
          )}
        </div>
        <div className="event-meta">
          <span className="meta-service">{event.service}</span>
          {!compact && <span>{event.description}</span>}
          {!compact && (
            <span className="event-tags">
              {event.tags.map((tag) => (
                <span key={tag}>{tag}</span>
              ))}
            </span>
          )}
        </div>
      </div>

      <div className="event-facts">
        <span className="event-time">
          <Clock size={13} />
          {formatTime(event.timestamp)}
        </span>
        {!compact && (
          <>
            <span>
              <Timer size={13} />
              {event.durationMinutes} 分钟
            </span>
            <span>
              <UserRound size={13} />
              {event.owner}
            </span>
          </>
        )}
      </div>
    </div>
  );
}

interface TimelineProps {
  groups: EventGroup[];
  selectedIds: ReadonlySet<string>;
  selection: SelectionSummary;
  zoom: number;
  onToggleEvent: (eventId: string) => void;
  onRangeSelect: (eventId: string) => void;
  onSelectAll: () => void;
  onClearSelection: () => void;
}

export function Timeline({
  groups,
  selectedIds,
  selection,
  zoom,
  onToggleEvent,
  onRangeSelect,
  onSelectAll,
  onClearSelection,
}: TimelineProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(560);
  const events = useMemo(
    () => groups.flatMap((group) => group.events),
    [groups],
  );
  const [activeId, setActiveId] = useState(events[0]?.id ?? "");
  const sizedRows = useMemo(
    () => buildTimelineRows(groups, zoom),
    [groups, zoom],
  );
  const positionedRows = useMemo(() => layoutItems(sizedRows), [sizedRows]);
  const virtualWindow = useMemo(
    () => virtualize(positionedRows, scrollTop, viewportHeight),
    [positionedRows, scrollTop, viewportHeight],
  );
  const totalEvents = groups.reduce(
    (total, group) => total + group.events.length,
    0,
  );
  const compact = zoom < 0.9;

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const observer = new ResizeObserver(([entry]) => {
      setViewportHeight(entry.contentRect.height);
    });
    observer.observe(viewport);
    setViewportHeight(viewport.clientHeight);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!events.some((event) => event.id === activeId)) {
      setActiveId(events[0]?.id ?? "");
    }
  }, [activeId, events]);

  const scrollToEvent = (eventId: string) => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const target = positionedRows.find(
      (row) => row.data.kind === "event" && row.data.event.id === eventId,
    );
    if (!target) return;

    const topEdge = viewport.scrollTop + 8;
    const bottomEdge = viewport.scrollTop + viewport.clientHeight - 8;
    if (target.start < topEdge) {
      viewport.scrollTop = Math.max(0, target.start - 8);
    } else if (target.end > bottomEdge) {
      viewport.scrollTop = target.end - viewport.clientHeight + 8;
    }
  };

  const moveTo = (eventId: string, extend = false) => {
    setActiveId(eventId);
    scrollToEvent(eventId);
    if (extend) onRangeSelect(eventId);
  };

  const handleKeyDown = (keyboardEvent: KeyboardEvent<HTMLDivElement>) => {
    if (events.length === 0) return;
    const currentIndex = Math.max(
      0,
      events.findIndex((event) => event.id === activeId),
    );
    let nextIndex = currentIndex;

    switch (keyboardEvent.key) {
      case "ArrowDown":
        nextIndex = Math.min(events.length - 1, currentIndex + 1);
        break;
      case "ArrowUp":
        nextIndex = Math.max(0, currentIndex - 1);
        break;
      case "PageDown":
        nextIndex = Math.min(events.length - 1, currentIndex + 8);
        break;
      case "PageUp":
        nextIndex = Math.max(0, currentIndex - 8);
        break;
      case "Home":
        nextIndex = 0;
        break;
      case "End":
        nextIndex = events.length - 1;
        break;
      case "ArrowLeft":
      case "ArrowRight": {
        const currentGroup = groups.findIndex((group) =>
          group.events.some((event) => event.id === activeId),
        );
        const direction = keyboardEvent.key === "ArrowRight" ? 1 : -1;
        const nextGroupIndex = Math.max(
          0,
          Math.min(groups.length - 1, currentGroup + direction),
        );
        const nextGroup = groups[nextGroupIndex];
        if (nextGroup) {
          nextIndex = events.findIndex(
            (event) => event.id === nextGroup.events[0].id,
          );
        }
        break;
      }
      case "Enter":
      case " ":
        keyboardEvent.preventDefault();
        onToggleEvent(activeId);
        return;
      default:
        return;
    }

    keyboardEvent.preventDefault();
    const nextEvent = events[nextIndex];
    if (nextEvent) moveTo(nextEvent.id, keyboardEvent.shiftKey);
  };

  return (
    <section className="timeline-card" aria-label="问题事件时间线">
      <div className="timeline-toolbar">
        <div>
          <span className="eyebrow">
            <Layers size={14} />
            VIRTUALIZED TIMELINE
          </span>
          <div className="timeline-title-line">
            <h2>事件时间线</h2>
            <span className="timeline-total">
              {groups.length} 天 · {totalEvents} 个事件
            </span>
          </div>
        </div>
        <div
          className={`selection-summary ${selection.total > 0 ? "has-selection" : ""}`}
        >
          <span className="selection-count">
            <span className="selection-icon">
              <Check size={13} />
            </span>
            已选 {selection.total} 个事件
          </span>
          <span className="selection-groups">
            覆盖 {selection.selectedGroupCount} 个日期
          </span>
          <span className="selection-divider" />
          <button
            type="button"
            className="text-button"
            onClick={onSelectAll}
            disabled={groups.length === 0}
          >
            全选范围
          </button>
          <button
            type="button"
            className="text-button"
            onClick={onClearSelection}
            disabled={selection.total === 0}
          >
            清空
          </button>
        </div>
      </div>

      <div className="timeline-column-labels" aria-hidden="true">
        <span>时间 / 日期</span>
        <span>事件</span>
        <span>事件信息</span>
      </div>

      <div
        ref={viewportRef}
        className="timeline-viewport"
        tabIndex={0}
        role="listbox"
        aria-multiselectable="true"
        aria-label="事件列表，使用上下方向键浏览，左右方向键跳转日期组"
        aria-activedescendant={activeId ? `event-${activeId}` : undefined}
        onKeyDown={handleKeyDown}
        onScroll={(scrollEvent) =>
          setScrollTop(scrollEvent.currentTarget.scrollTop)
        }
      >
        {groups.length === 0 ? (
          <div className="timeline-empty">
            <span className="empty-icon">
              <CalendarDays size={26} />
            </span>
            <h3>没有匹配的事件</h3>
            <p>调整类型、关键词或日期范围后再试。</p>
          </div>
        ) : (
          <div
            className="timeline-canvas"
            style={{ height: virtualWindow.totalSize }}
          >
            {virtualWindow.items.map((row) => {
              if (row.data.kind === "date") {
                return (
                  <div
                    className="timeline-virtual-row date"
                    key={row.data.key}
                    style={{
                      top: row.start,
                      height: row.size,
                    }}
                  >
                    <DateHeader
                      group={row.data.group}
                      selectedCount={
                        selection.groupCounts[row.data.group.dateKey] ?? 0
                      }
                    />
                  </div>
                );
              }

              const event = row.data.event;
              return (
                <div
                  className="timeline-virtual-row event"
                  key={row.data.key}
                  style={{
                    top: row.start,
                    height: row.size,
                  }}
                >
                  <EventRow
                    event={event}
                    active={event.id === activeId}
                    selected={selectedIds.has(event.id)}
                    compact={compact}
                    onClick={(mouseEvent) => {
                      viewportRef.current?.focus({ preventScroll: true });
                      setActiveId(event.id);
                      if (mouseEvent.shiftKey) {
                        onRangeSelect(event.id);
                      } else {
                        onToggleEvent(event.id);
                      }
                    }}
                    onToggle={() => {
                      viewportRef.current?.focus({ preventScroll: true });
                      setActiveId(event.id);
                      onToggleEvent(event.id);
                    }}
                  />
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="timeline-footer">
        <div className="keyboard-hints" aria-label="键盘快捷键">
          <span className="keyboard-title">
            <Command size={13} />
            键盘导航
          </span>
          <span>
            <kbd>
              <ArrowUp size={11} />
            </kbd>
            <kbd>
              <ArrowDown size={11} />
            </kbd>
            逐条
          </span>
          <span>
            <kbd>←</kbd>
            <kbd>→</kbd>
            日期组
          </span>
          <span>
            <kbd>Home</kbd>
            <kbd>End</kbd>
            首尾
          </span>
          <span>
            <kbd>
              <CornerDownLeft size={11} />
            </kbd>
            选择
          </span>
        </div>
        <span className="virtual-status">
          虚拟滚动 · 渲染 {virtualWindow.items.length}/{sizedRows.length} 行
        </span>
      </div>
    </section>
  );
}
