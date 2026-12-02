import {
  Activity,
  Bell,
  CalendarDays,
  CheckCircle2,
  CircleAlert,
  Command,
  Radio,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { FilterBar } from "./components/FilterBar";
import { RangeOverview } from "./components/RangeOverview";
import { Timeline } from "./components/Timeline";
import { initialEvents } from "./data/events";
import {
  ALL_EVENT_TYPES,
  EVENT_TYPES,
  eventIdsBetween,
  filterTimelineEvents,
  formatDateKey,
  groupEventsByDate,
  selectionSummary,
  type DateRange,
  type EventType,
} from "./model/timeline";

const EMPTY_RANGE: DateRange = { start: null, end: null };

function MetricCard({
  label,
  value,
  detail,
  tone,
  icon: Icon,
}: {
  label: string;
  value: string | number;
  detail: string;
  tone: "coral" | "blue" | "green" | "amber";
  icon: typeof Activity;
}) {
  return (
    <div className={`metric-card ${tone}`}>
      <span className="metric-icon">
        <Icon size={17} />
      </span>
      <div className="metric-copy">
        <span>{label}</span>
        <strong>{value}</strong>
      </div>
      <span className="metric-detail">{detail}</span>
    </div>
  );
}

export default function App() {
  const [query, setQuery] = useState("");
  const [selectedTypes, setSelectedTypes] = useState<EventType[]>([
    ...ALL_EVENT_TYPES,
  ]);
  const [range, setRange] = useState<DateRange>(EMPTY_RANGE);
  const [zoom, setZoom] = useState(1);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const anchorRef = useRef<string | null>(null);

  const availableEvents = useMemo(
    () =>
      filterTimelineEvents(initialEvents, {
        types: selectedTypes,
        query,
        range: EMPTY_RANGE,
      }),
    [query, selectedTypes],
  );
  const availableGroups = useMemo(
    () => groupEventsByDate(availableEvents),
    [availableEvents],
  );
  const availableGroupsAscending = useMemo(
    () => [...availableGroups].reverse(),
    [availableGroups],
  );
  const filteredEvents = useMemo(
    () =>
      filterTimelineEvents(initialEvents, {
        types: selectedTypes,
        query,
        range,
      }),
    [query, range, selectedTypes],
  );
  const groups = useMemo(
    () => groupEventsByDate(filteredEvents),
    [filteredEvents],
  );
  const filteredIds = useMemo(
    () => new Set(filteredEvents.map((event) => event.id)),
    [filteredEvents],
  );
  const selection = useMemo(
    () => selectionSummary(groups, selectedIds),
    [groups, selectedIds],
  );
  const typeCounts = useMemo(() => {
    const counts = Object.fromEntries(
      EVENT_TYPES.map((type) => [type.id, 0]),
    ) as Record<EventType, number>;
    const matchingQuery = filterTimelineEvents(initialEvents, {
      types: [...ALL_EVENT_TYPES],
      query,
      range,
    });
    matchingQuery.forEach((event) => {
      counts[event.type] += 1;
    });
    return counts;
  }, [query, range]);

  const totalEvents = filteredEvents.length;
  const highPriority = filteredEvents.filter(
    (event) => event.priority === "P0" || event.priority === "P1",
  ).length;
  const rangeLabel =
    range.start && range.end
      ? `${formatDateKey(range.start)} – ${formatDateKey(range.end)}`
      : "全部日期";

  useEffect(() => {
    setSelectedIds((current) => {
      const next = new Set<string>();
      for (const id of current) {
        if (filteredIds.has(id)) next.add(id);
      }
      return next.size === current.size ? current : next;
    });
    if (anchorRef.current && !filteredIds.has(anchorRef.current)) {
      anchorRef.current = null;
    }
  }, [filteredIds]);

  useEffect(() => {
    const onShortcut = (keyboardEvent: globalThis.KeyboardEvent) => {
      if (
        (keyboardEvent.metaKey || keyboardEvent.ctrlKey) &&
        keyboardEvent.key.toLowerCase() === "k"
      ) {
        keyboardEvent.preventDefault();
        document.querySelector<HTMLInputElement>(".search-field input")?.focus();
      }
    };
    window.addEventListener("keydown", onShortcut);
    return () => window.removeEventListener("keydown", onShortcut);
  }, []);

  const toggleType = (type: EventType) => {
    setSelectedTypes((current) =>
      EVENT_TYPES.map((item) => item.id).filter((item) =>
        item === type ? !current.includes(item) : current.includes(item),
      ),
    );
  };

  const toggleEvent = (eventId: string) => {
    anchorRef.current = eventId;
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(eventId)) {
        next.delete(eventId);
      } else {
        next.add(eventId);
      }
      return next;
    });
  };

  const selectRange = (eventId: string) => {
    const anchor = anchorRef.current ?? eventId;
    anchorRef.current = anchor;
    setSelectedIds(eventIdsBetween(groups, anchor, eventId));
  };

  const selectAll = () => {
    setSelectedIds(new Set(filteredEvents.map((event) => event.id)));
  };

  const clearSelection = () => {
    anchorRef.current = null;
    setSelectedIds(new Set());
  };

  const resetFilters = () => {
    setSelectedTypes([...ALL_EVENT_TYPES]);
    setQuery("");
    setRange(EMPTY_RANGE);
  };

  const changeZoom = (value: number) => {
    setZoom(Math.round(Math.min(1.5, Math.max(0.75, value)) * 100) / 100);
  };

  return (
    <div className="app-shell">
      <div className="ambient ambient-one" />
      <div className="ambient ambient-two" />

      <header className="topbar">
        <div className="brand">
          <span className="brand-mark">
            <Activity size={20} strokeWidth={2.4} />
          </span>
          <span className="brand-copy">
            <strong>IssuePulse</strong>
            <span>工程问题时间线</span>
          </span>
        </div>
        <div className="topbar-center">
          <span className="workspace-chip">
            <span className="workspace-avatar">S</span>
            生产环境
            <span className="chevron">⌄</span>
          </span>
          <span className="live-badge">
            <Radio size={13} />
            实时同步
          </span>
        </div>
        <div className="topbar-actions">
          <button className="icon-button" type="button" aria-label="通知">
            <Bell size={18} />
            <span className="notification-dot" />
          </button>
          <div className="user-chip" title="值班工程师 · 林墨">
            LM
          </div>
        </div>
      </header>

      <main className="page">
        <section className="hero">
          <div className="hero-copy">
            <span className="eyebrow hero-eyebrow">
              <Sparkles size={14} />
              INCIDENT INTELLIGENCE
            </span>
            <h1>
              掌握每一次
              <span>问题波动</span>
            </h1>
            <p>
              聚合 60 天内的生产事件，按真实发生日期压缩时间刻度。
              筛选、选择与跳转，始终围绕同一份事件视图。
            </p>
            <div className="hero-meta">
              <span>
                <ShieldCheck size={14} />
                数据已校验
              </span>
              <span>
                <Command size={14} />
                全键盘可操作
              </span>
              <span className="hero-range">
                <CalendarDays size={14} />
                {rangeLabel}
              </span>
            </div>
          </div>

          <div className="metric-grid">
            <MetricCard
              label="匹配事件"
              value={totalEvents}
              detail={`共 ${initialEvents.length} 条`}
              tone="coral"
              icon={CircleAlert}
            />
            <MetricCard
              label="有效日期"
              value={groups.length}
              detail={`无空洞刻度`}
              tone="blue"
              icon={CalendarDays}
            />
            <MetricCard
              label="高优事件"
              value={highPriority}
              detail="P0 / P1"
              tone="amber"
              icon={Activity}
            />
            <MetricCard
              label="已选事件"
              value={selection.total}
              detail={`跨 ${selection.selectedGroupCount} 天`}
              tone="green"
              icon={CheckCircle2}
            />
          </div>
        </section>

        <FilterBar
          query={query}
          selectedTypes={selectedTypes}
          typeCounts={typeCounts}
          zoom={zoom}
          onQueryChange={setQuery}
          onToggleType={toggleType}
          onSelectAllTypes={() => setSelectedTypes([...ALL_EVENT_TYPES])}
          onZoomChange={changeZoom}
          onResetFilters={resetFilters}
        />

        <RangeOverview
          groups={availableGroupsAscending}
          range={range}
          onRangeChange={setRange}
        />

        <Timeline
          groups={groups}
          selectedIds={selectedIds}
          selection={selection}
          zoom={zoom}
          onToggleEvent={toggleEvent}
          onRangeSelect={selectRange}
          onSelectAll={selectAll}
          onClearSelection={clearSelection}
        />

        <footer className="page-footer">
          <span>
            <span className="live-dot" />
            时间刻度已压缩：仅渲染有匹配事件的日期
          </span>
          <span>选择总数 = 各日期组已选数之和</span>
        </footer>
      </main>
    </div>
  );
}
