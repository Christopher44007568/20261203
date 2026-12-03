export interface LayoutInputItem {
  id: string;
  estimateHeight: number;
  measuredHeight?: number;
}

export interface MasonryOptions {
  columns: number;
  width: number;
  gap?: number;
  padding?: number;
}

export interface LayoutEntry {
  id: string;
  column: number;
  top: number;
  left: number;
  width: number;
  height: number;
}

export interface MasonryLayout {
  columns: number;
  columnWidth: number;
  columnHeights: number[];
  columnItemCounts: number[];
  entries: LayoutEntry[];
  entriesById: Map<string, LayoutEntry>;
  contentHeight: number;
  scrollHeight: number;
  checksum: string;
}

export interface ViewportAnchor {
  itemId: string;
  offset: number;
}

const EPSILON = 0.5;

export function computeMasonryLayout(
  items: LayoutInputItem[],
  options: MasonryOptions,
): MasonryLayout {
  const columns = Math.max(1, Math.floor(options.columns));
  const gap = Math.max(0, options.gap ?? 16);
  const padding = Math.max(0, options.padding ?? 16);
  const usableWidth = Math.max(0, options.width - padding * 2);
  const columnWidth = Math.max(
    0,
    (usableWidth - gap * (columns - 1)) / columns,
  );

  const columnHeights = Array.from({ length: columns }, () => 0);
  const columnCursors = Array.from({ length: columns }, () => padding);
  const columnItemCounts = Array.from({ length: columns }, () => 0);
  const entries: LayoutEntry[] = [];
  const entriesById = new Map<string, LayoutEntry>();

  for (const item of items) {
    let column = 0;
    for (let index = 1; index < columnCursors.length; index += 1) {
      if (columnCursors[index] < columnCursors[column] - EPSILON) {
        column = index;
      }
    }

    const height = Math.max(
      1,
      item.measuredHeight ?? item.estimateHeight,
    );
    const left = padding + column * (columnWidth + gap);
    const top = columnCursors[column];
    const entry: LayoutEntry = {
      id: item.id,
      column,
      top,
      left,
      width: columnWidth,
      height,
    };

    entries.push(entry);
    entriesById.set(item.id, entry);
    columnItemCounts[column] += 1;
    columnHeights[column] = top + height;
    columnCursors[column] = top + height + gap;
  }

  const contentHeight = columnHeights.length
    ? Math.max(...columnHeights)
    : 0;
  const scrollHeight = contentHeight + (contentHeight > 0 ? padding : 0);
  const checksum = columnHeights
    .map((height) => Math.round(height))
    .join(':');

  return {
    columns,
    columnWidth,
    columnHeights,
    columnItemCounts,
    entries,
    entriesById,
    contentHeight,
    scrollHeight,
    checksum,
  };
}

export function captureViewportAnchor(
  layout: MasonryLayout,
  scrollTop: number,
  viewportHeight: number,
): ViewportAnchor | null {
  const visible = layout.entries.reduce<LayoutEntry | null>((topmost, entry) => {
    if (
      entry.top + entry.height <= scrollTop + EPSILON ||
      entry.top >= scrollTop + viewportHeight - EPSILON
    ) {
      return topmost;
    }
    return topmost === null || entry.top < topmost.top ? entry : topmost;
  }, null);

  if (!visible) {
    return null;
  }

  return {
    itemId: visible.id,
    offset: visible.top - scrollTop,
  };
}

export function resolveAnchoredScroll(
  anchor: ViewportAnchor,
  nextLayout: MasonryLayout,
  maxScrollTop: number,
): number | null {
  const entry = nextLayout.entriesById.get(anchor.itemId);
  if (!entry) {
    return null;
  }

  const target = entry.top - anchor.offset;
  return Math.max(0, Math.min(maxScrollTop, target));
}

export function getVirtualEntries(
  layout: MasonryLayout,
  scrollTop: number,
  viewportHeight: number,
  overscan = 240,
): LayoutEntry[] {
  const start = Math.max(0, scrollTop - overscan);
  const end = scrollTop + viewportHeight + overscan;

  return layout.entries.filter(
    (entry) => entry.top + entry.height >= start && entry.top <= end,
  );
}
