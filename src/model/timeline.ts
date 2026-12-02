export const EVENT_TYPES = [
  { id: "error", label: "错误", color: "#fb7185", soft: "#ffe4e6" },
  { id: "warning", label: "警告", color: "#f59e0b", soft: "#fef3c7" },
  { id: "performance", label: "性能", color: "#8b5cf6", soft: "#ede9fe" },
  { id: "security", label: "安全", color: "#38bdf8", soft: "#e0f2fe" },
  { id: "resolved", label: "恢复", color: "#34d399", soft: "#dcfce7" },
] as const;

export type EventType = (typeof EVENT_TYPES)[number]["id"];
export type Priority = "P0" | "P1" | "P2" | "P3";

export interface TimelineEvent {
  id: string;
  title: string;
  description: string;
  type: EventType;
  timestamp: string;
  dateKey: string;
  issueKey: string;
  service: string;
  owner: string;
  durationMinutes: number;
  priority: Priority;
  tags: string[];
}

export interface DateRange {
  start: string | null;
  end: string | null;
}

export interface TimelineFilters {
  types: EventType[];
  query: string;
  range: DateRange;
}

export interface EventGroup {
  dateKey: string;
  events: TimelineEvent[];
}

export interface SelectionSummary {
  selected: TimelineEvent[];
  total: number;
  groupCounts: Record<string, number>;
  selectedGroupCount: number;
}

export const ALL_EVENT_TYPES = EVENT_TYPES.map((type) => type.id);

export function typeMeta(type: EventType) {
  return EVENT_TYPES.find((item) => item.id === type) ?? EVENT_TYPES[0];
}

export function filterTimelineEvents(
  events: TimelineEvent[],
  filters: TimelineFilters,
): TimelineEvent[] {
  const selectedTypes = new Set(filters.types);
  const query = filters.query.trim().toLocaleLowerCase("zh-CN");
  const { start, end } = normalizeDateRange(filters.range);

  return events.filter((event) => {
    if (!selectedTypes.has(event.type)) return false;
    if (start && event.dateKey < start) return false;
    if (end && event.dateKey > end) return false;
    if (!query) return true;

    return [
      event.title,
      event.description,
      event.issueKey,
      event.service,
      event.owner,
      ...event.tags,
    ]
      .join(" ")
      .toLocaleLowerCase("zh-CN")
      .includes(query);
  });
}

export function groupEventsByDate(events: TimelineEvent[]): EventGroup[] {
  const byDate = new Map<string, TimelineEvent[]>();

  for (const event of events) {
    const bucket = byDate.get(event.dateKey);
    if (bucket) {
      bucket.push(event);
    } else {
      byDate.set(event.dateKey, [event]);
    }
  }

  return [...byDate.entries()]
    .sort(([dateA], [dateB]) => dateB.localeCompare(dateA))
    .map(([dateKey, dayEvents]) => ({
      dateKey,
      events: [...dayEvents].sort(
        (eventA, eventB) =>
          new Date(eventB.timestamp).getTime() -
          new Date(eventA.timestamp).getTime(),
      ),
    }));
}

export function selectionSummary(
  groups: EventGroup[],
  selectedIds: ReadonlySet<string>,
): SelectionSummary {
  const selected: TimelineEvent[] = [];
  const groupCounts: Record<string, number> = {};

  for (const group of groups) {
    let count = 0;
    for (const event of group.events) {
      if (selectedIds.has(event.id)) {
        selected.push(event);
        count += 1;
      }
    }
    if (count > 0) groupCounts[group.dateKey] = count;
  }

  return {
    selected,
    total: selected.length,
    groupCounts,
    selectedGroupCount: Object.keys(groupCounts).length,
  };
}

export function normalizeDateRange(range: DateRange): DateRange {
  if (range.start && range.end && range.start > range.end) {
    return { start: range.end, end: range.start };
  }
  return range;
}

export function rangeForDateKeys(
  dateKeys: string[],
  range: DateRange,
): { start: string; end: string } | null {
  if (dateKeys.length === 0) return null;
  const normalized = normalizeDateRange(range);
  if (!normalized.start && !normalized.end) {
    return { start: dateKeys[0], end: dateKeys[dateKeys.length - 1] };
  }

  const selectedIndexes = dateKeys
    .map((key, index) => ({ key, index }))
    .filter(({ key }) => {
      if (normalized.start && key < normalized.start) return false;
      if (normalized.end && key > normalized.end) return false;
      return true;
    })
    .map(({ index }) => index);

  if (selectedIndexes.length === 0) return null;
  return {
    start: dateKeys[selectedIndexes[0]],
    end: dateKeys[selectedIndexes[selectedIndexes.length - 1]],
  };
}

export function formatDateKey(dateKey: string): string {
  const [, month, day] = dateKey.split("-");
  return `${Number(month)}月${Number(day)}日`;
}

export function formatFullDate(dateKey: string): string {
  const date = new Date(`${dateKey}T12:00:00`);
  return new Intl.DateTimeFormat("zh-CN", {
    month: "long",
    day: "numeric",
    weekday: "short",
  }).format(date);
}

export function formatTime(timestamp: string): string {
  return new Intl.DateTimeFormat("zh-CN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(timestamp));
}

export function eventIdsBetween(
  groups: EventGroup[],
  anchorId: string,
  targetId: string,
): Set<string> {
  const events = groups.flatMap((group) => group.events);
  const anchorIndex = events.findIndex((event) => event.id === anchorId);
  const targetIndex = events.findIndex((event) => event.id === targetId);
  if (targetIndex === -1) return new Set();
  if (anchorIndex === -1) return new Set([targetId]);

  const from = Math.min(anchorIndex, targetIndex);
  const to = Math.max(anchorIndex, targetIndex);
  return new Set(events.slice(from, to + 1).map((event) => event.id));
}
