import { describe, expect, it } from "vitest";
import {
  eventIdsBetween,
  filterTimelineEvents,
  groupEventsByDate,
  rangeForDateKeys,
  selectionSummary,
  type TimelineEvent,
} from "./timeline";

function makeEvent(
  id: string,
  dateKey: string,
  type: TimelineEvent["type"] = "error",
): TimelineEvent {
  return {
    id,
    title: `事件 ${id}`,
    description: "测试事件",
    type,
    timestamp: `${dateKey}T08:00:00.000Z`,
    dateKey,
    issueKey: `ISS-${id}`,
    service: "订单中心",
    owner: "林墨",
    durationMinutes: 12,
    priority: "P2",
    tags: ["线上"],
  };
}

const events = [
  makeEvent("1", "2026-11-28"),
  makeEvent("2", "2026-11-28", "warning"),
  makeEvent("3", "2026-11-30"),
  makeEvent("4", "2026-12-01", "warning"),
  makeEvent("5", "2026-12-03", "resolved"),
];

const defaultRange = { start: null, end: null };

describe("filtered date grouping", () => {
  it("does not create ticks for dates without matching events", () => {
    const groups = groupEventsByDate(
      filterTimelineEvents(events, {
        types: ["error"],
        query: "",
        range: defaultRange,
      }),
    );

    expect(groups.map((group) => group.dateKey)).toEqual([
      "2026-11-30",
      "2026-11-28",
    ]);
    expect(groups.map((group) => group.dateKey)).not.toContain("2026-11-29");
    expect(groups.map((group) => group.dateKey)).not.toContain("2026-12-01");
  });

  it("applies inclusive date ranges before grouping", () => {
    const groups = groupEventsByDate(
      filterTimelineEvents(events, {
        types: ["error", "warning", "resolved"],
        query: "",
        range: { start: "2026-11-28", end: "2026-12-01" },
      }),
    );

    expect(groups.map((group) => group.dateKey)).toEqual([
      "2026-12-01",
      "2026-11-30",
      "2026-11-28",
    ]);
  });
});

describe("selection counts", () => {
  it("keeps the cross-group total equal to the sum of group counts", () => {
    const groups = groupEventsByDate(events);
    const rangeIds = eventIdsBetween(groups, "2", "5");
    const summary = selectionSummary(groups, rangeIds);
    const sumOfGroups = Object.values(summary.groupCounts).reduce(
      (sum, count) => sum + count,
      0,
    );

    expect(summary.total).toBe(5);
    expect(summary.selectedGroupCount).toBe(4);
    expect(sumOfGroups).toBe(summary.total);
    expect(summary.groupCounts).toEqual({
      "2026-12-03": 1,
      "2026-12-01": 1,
      "2026-11-30": 1,
      "2026-11-28": 2,
    });
  });
});

describe("date-range compression", () => {
  it("maps a range containing missing dates to real timeline ticks", () => {
    const groups = groupEventsByDate(events);
    const ascendingKeys = groups.map((group) => group.dateKey).reverse();
    const resolved = rangeForDateKeys(ascendingKeys, {
      start: "2026-11-28",
      end: "2026-12-01",
    });

    expect(resolved).toEqual({
      start: "2026-11-28",
      end: "2026-12-01",
    });
    expect(ascendingKeys).not.toContain("2026-11-29");
  });
});
