export interface ListItem {
  id: string;
  label: string;
  category: string;
}

export interface ListSnapshot {
  /** All items currently known to the data source. */
  items: ListItem[];
  /** Filter text applied on top of the data source snapshot. */
  filter: string;
  /** Ids the user has checked. */
  selectedIds: Set<string>;
  /** Id that owns the roving tabindex / focus. */
  activeId: string | null;
  /** Pixel scroll offset captured before the last refresh. */
  scrollTop: number;
}

export interface VisibleResult {
  /** Items rendered after filtering, in display order. */
  visible: ListItem[];
  /** Ids that are both selected and currently visible. */
  visibleSelectedIds: string[];
}

export interface NeighborResult {
  /** Resolved active id, or null when no accessible item remains. */
  activeId: string | null;
  /** Why the previous active id could not be kept. */
  reason: "kept" | "gone" | "filtered" | "empty";
}
