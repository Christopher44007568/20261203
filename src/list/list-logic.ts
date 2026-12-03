import type { ListItem, NeighborResult, VisibleResult } from "./types.js";

/** Case-insensitive substring match across label and category. */
export function matchesFilter(item: ListItem, filter: string): boolean {
  const needle = filter.trim().toLowerCase();
  if (needle === "") return true;
  return (
    item.label.toLowerCase().includes(needle) ||
    item.category.toLowerCase().includes(needle)
  );
}

/** Apply the filter and report which selected rows remain visible. */
export function getVisible(
  items: ListItem[],
  filter: string,
  selectedIds: Set<string>,
): VisibleResult {
  const visible = items.filter((item) => matchesFilter(item, filter));
  const visibleSelectedIds = visible
    .map((item) => item.id)
    .filter((id) => selectedIds.has(id));
  return { visible, visibleSelectedIds };
}

/**
 * Decide which id should own focus after the visible list changes.
 *
 * - The previous active id is kept whenever it is still visible.
 * - When it disappeared, the closest surviving neighbor wins. Distance is
 *   measured by rendered position; on a tie the item that shifted into the
 *   vacated slot (the later one) is preferred.
 * - Null is only returned when no accessible item remains.
 */
export function resolveActiveId(
  previousId: string | null,
  prevVisible: ListItem[],
  nextVisible: ListItem[],
): NeighborResult {
  if (nextVisible.length === 0) {
    return { activeId: null, reason: "empty" };
  }
  if (previousId === null) {
    return { activeId: nextVisible[0].id, reason: "kept" };
  }
  if (nextVisible.some((item) => item.id === previousId)) {
    return { activeId: previousId, reason: "kept" };
  }

  const prevIndex = prevVisible.findIndex((item) => item.id === previousId);
  const nextPositions = new Map(nextVisible.map((item, index) => [item.id, index]));

  // No positional history (e.g. focus was on a previously filtered-out id):
  // fall back to the first accessible row.
  if (prevIndex === -1) {
    return { activeId: nextVisible[0].id, reason: "gone" };
  }

  let predecessor: string | null = null;
  let successor: string | null = null;
  for (let index = prevIndex - 1; index >= 0; index -= 1) {
    if (nextPositions.has(prevVisible[index].id)) {
      predecessor = prevVisible[index].id;
      break;
    }
  }
  for (let index = prevIndex + 1; index < prevVisible.length; index += 1) {
    if (nextPositions.has(prevVisible[index].id)) {
      successor = prevVisible[index].id;
      break;
    }
  }

  // Prefer the successor so deleting the focused row lands on the row that
  // shifted into its slot; fall back to the predecessor, then the nearest row.
  return { activeId: successor ?? predecessor ?? nextVisible[0].id, reason: "gone" };
}

/** Distinguish "filtered out" from "deleted by the data source". */
export function explainMissing(
  id: string,
  nextItems: ListItem[],
  nextVisible: ListItem[],
): NeighborResult["reason"] {
  if (nextVisible.some((item) => item.id === id)) return "kept";
  if (nextItems.some((item) => item.id === id)) return "filtered";
  return "gone";
}

/** Drop selections for ids that no longer exist in the data source. */
export function reconcileSelection(
  selectedIds: Set<string>,
  items: ListItem[],
): { selected: Set<string>; removed: string[] } {
  const alive = new Set(items.map((item) => item.id));
  const selected = new Set<string>();
  const removed: string[] = [];
  for (const id of selectedIds) {
    if (alive.has(id)) selected.add(id);
    else removed.push(id);
  }
  return { selected, removed };
}
