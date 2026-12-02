export interface SizedItem<T> {
  data: T;
  size: number;
}

export interface PositionedItem<T> extends SizedItem<T> {
  index: number;
  start: number;
  end: number;
}

export interface VirtualWindow<T> {
  items: PositionedItem<T>[];
  totalSize: number;
  startIndex: number;
  endIndex: number;
}

export function layoutItems<T>(items: SizedItem<T>[]): PositionedItem<T>[] {
  let offset = 0;
  return items.map((item, index) => {
    const start = offset;
    offset += item.size;
    return { ...item, index, start, end: offset };
  });
}

function findFirstVisible(
  items: PositionedItem<unknown>[],
  scrollTop: number,
): number {
  let low = 0;
  let high = items.length;

  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (items[middle].end <= scrollTop) {
      low = middle + 1;
    } else {
      high = middle;
    }
  }
  return low;
}

export function virtualize<T>(
  positionedItems: PositionedItem<T>[],
  scrollTop: number,
  viewportHeight: number,
  overscan = 5,
): VirtualWindow<T> {
  if (positionedItems.length === 0) {
    return { items: [], totalSize: 0, startIndex: 0, endIndex: 0 };
  }

  const firstVisible = findFirstVisible(positionedItems, scrollTop);
  const startIndex = Math.max(0, firstVisible - overscan);
  const bottom = scrollTop + viewportHeight;
  let lastVisible = firstVisible;

  while (
    lastVisible < positionedItems.length &&
    positionedItems[lastVisible].start < bottom
  ) {
    lastVisible += 1;
  }

  const endIndex = Math.min(positionedItems.length, lastVisible + overscan);
  return {
    items: positionedItems.slice(startIndex, endIndex),
    totalSize: positionedItems[positionedItems.length - 1].end,
    startIndex,
    endIndex,
  };
}
