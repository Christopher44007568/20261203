import { describe, expect, it } from "vitest";
import {
  explainMissing,
  getVisible,
  matchesFilter,
  reconcileSelection,
  resolveActiveId,
} from "../src/list/list-logic.js";
import type { ListItem } from "../src/list/types.js";

function makeItems(ids: string[]): ListItem[] {
  return ids.map((id) => ({ id, label: id.toUpperCase(), category: "Cat" }));
}

describe("matchesFilter / getVisible", () => {
  const items: ListItem[] = [
    { id: "a1", label: "Apple", category: "Fruit" },
    { id: "b2", label: "Beet", category: "Root" },
    { id: "a3", label: "Apricot", category: "Fruit" },
  ];

  it("matches case-insensitive substrings of label and category", () => {
    expect(matchesFilter(items[0], "app")).toBe(true);
    expect(matchesFilter(items[1], "app")).toBe(false);
    expect(matchesFilter(items[2], "fruit")).toBe(true);
    expect(matchesFilter(items[0], "  ")).toBe(true);
  });

  it("reports visible selections", () => {
    const result = getVisible(items, "fruit", new Set(["a1", "b2"]));
    expect(result.visible.map((item) => item.id)).toEqual(["a1", "a3"]);
    expect(result.visibleSelectedIds).toEqual(["a1"]);
  });
});

describe("resolveActiveId", () => {
  const prev = makeItems(["p1", "p2", "p3", "p4", "p5"]);

  it("keeps the previous id when it survives", () => {
    const next = makeItems(["p1", "p2", "p3", "p4", "p5"]);
    expect(resolveActiveId("p3", prev, next)).toEqual({
      activeId: "p3",
      reason: "kept",
    });
  });

  it("prefers the successor when the focused item disappears", () => {
    const next = makeItems(["p1", "p2", "p4", "p5"]);
    expect(resolveActiveId("p3", prev, next)).toEqual({
      activeId: "p4",
      reason: "gone",
    });
  });

  it("falls back to the predecessor when no successor exists", () => {
    const next = makeItems(["p1", "p2", "p3"]);
    expect(resolveActiveId("p5", prev, next)).toEqual({
      activeId: "p3",
      reason: "gone",
    });
  });

  it("skips removed rows to find the nearest surviving neighbor", () => {
    const next = makeItems(["p1", "p5"]);
    expect(resolveActiveId("p3", prev, next)).toEqual({
      activeId: "p5",
      reason: "gone",
    });
  });

  it("returns null only when the new list is empty", () => {
    expect(resolveActiveId("p3", prev, [])).toEqual({
      activeId: null,
      reason: "empty",
    });
  });

  it("starts at the first row when there was no prior focus", () => {
    const next = makeItems(["p2", "p4"]);
    expect(resolveActiveId(null, prev, next)).toEqual({
      activeId: "p2",
      reason: "kept",
    });
  });

  it("falls back to the first row without positional history", () => {
    const next = makeItems(["x9"]);
    expect(resolveActiveId("ghost", prev, next)).toEqual({
      activeId: "x9",
      reason: "gone",
    });
  });
});

describe("explainMissing", () => {
  const items = makeItems(["a", "b"]);
  it("distinguishes filtered, gone and kept", () => {
    expect(explainMissing("a", items, items)).toBe("kept");
    expect(explainMissing("a", items, [items[1]])).toBe("filtered");
    expect(explainMissing("z", items, items)).toBe("gone");
  });
});

describe("reconcileSelection", () => {
  it("drops selections for deleted ids and keeps the rest", () => {
    const { selected, removed } = reconcileSelection(
      new Set(["a", "b", "c"]),
      makeItems(["a", "c"]),
    );
    expect([...selected]).toEqual(["a", "c"]);
    expect(removed).toEqual(["b"]);
  });
});
