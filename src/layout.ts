/**
 * Pure layout math for the resizable split workspace.
 *
 * Sizes are stored in pixels. Every panel has a minimum size; the sum of
 * minimum sizes is the smallest size the workspace can render without
 * scrolling.
 */

export type Orientation = 'horizontal' | 'vertical';

export interface PanelState {
  /** Stable panel identifier, also used as the `name` attribute. */
  id: string;
  /** Current size in pixels (width for horizontal, height for vertical). */
  size: number;
  /** Minimum size in pixels; falls back to {@link DEFAULT_MIN_SIZE}. */
  minSize: number;
}

export const DEFAULT_MIN_SIZE = 160;
export const DIVIDER_THICKNESS = 8;
const KEYBOARD_SMALL_STEP = 16;
const KEYBOARD_LARGE_STEP = 48;

/**
 * Clamp a number into the inclusive `[min, max]` range. When `max < min`
 * the minimum wins, which keeps the math safe inside overflowing layouts.
 */
export function clamp(value: number, min: number, max: number): number {
  if (max < min) {
    return min;
  }
  return Math.min(max, Math.max(min, value));
}

export function normalizeMinSize(value: number | null | undefined): number {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return DEFAULT_MIN_SIZE;
  }
  return Math.max(0, Math.round(value));
}

/**
 * Distribute `available` pixels across `count` panels while honouring each
 * minimum. Extra space is shared evenly; when not enough room exists the
 * minima are returned (the caller scrolls instead of overlapping).
 */
export function distributeEvenly(
  available: number,
  mins: readonly number[],
): number[] {
  const count = mins.length;
  if (count === 0) {
    return [];
  }
  const minTotal = mins.reduce((sum, min) => sum + min, 0);
  if (available <= minTotal) {
    return mins.slice();
  }
  const remainder = available - minTotal;
  const extra = remainder / count;
  return mins.map((min) => min + extra);
}

/**
 * Resize the two panels adjacent to a divider.
  *
 * `delta` follows the main axis: positive means the divider moves toward the
 * following panel (growing the leading panel) in left-to-right / top-to-bottom
 * layouts. The caller is responsible for RTL sign flipping.
 *
 * The combined size of the pair is preserved; clamping to both minimums
 * bounds how far the divider can travel.
 */
export function resizePair(
  leading: PanelState,
  trailing: PanelState,
  delta: number,
): { leadingSize: number; trailingSize: number } {
  const total = leading.size + trailing.size;
  const nextLeading = clamp(
    leading.size + delta,
    leading.minSize,
    total - trailing.minSize,
  );
  return {
    leadingSize: nextLeading,
    trailingSize: total - nextLeading,
  };
}

/**
 * Re-apply minimums after a container shrink or a saved layout is restored.
 *
 * The saved proportions are kept for panels that stay above their minimum;
 * panels that would fall below their minimum are pinned to it and the
 * remaining space is redistributed among the others using iterative water
 * filling. When the available space cannot cover every minimum the minimums
 * themselves are returned and the workspace scrolls instead of overlapping.
 */
export function reconcileSizes(
  sizes: readonly number[],
  mins: readonly number[],
  available: number,
): number[] {
  const minTotal = mins.reduce((sum, min) => sum + min, 0);
  if (available <= minTotal) {
    return mins.slice();
  }

  const total = sizes.reduce((sum, size) => sum + size, 0) || available;
  const weights = sizes.map((size) => (total > 0 ? size / total : 1 / sizes.length));
  const result = new Array<number>(sizes.length).fill(0);
  const pinned = new Array<boolean>(sizes.length).fill(false);
  let remaining = available;

  for (;;) {
    const flexibleIndices = pinned
      .map((isPinned, index) => (isPinned ? -1 : index))
      .filter((index) => index >= 0);
    if (flexibleIndices.length === 0) {
      break;
    }
    const weightSum = flexibleIndices.reduce(
      (sum, index) => sum + (weights[index] ?? 0),
      0,
    );
    let newlyPinned = false;
    for (const index of flexibleIndices) {
      const candidate = remaining * ((weights[index] ?? 0) / weightSum);
      if (candidate <= (mins[index] ?? 0)) {
        result[index] = mins[index] ?? 0;
        pinned[index] = true;
        remaining -= result[index];
        newlyPinned = true;
      }
    }
    if (!newlyPinned) {
      for (const index of flexibleIndices) {
        result[index] = remaining * ((weights[index] ?? 0) / weightSum);
      }
      break;
    }
  }

  return result.map((size) => Math.round(size));
}

/** Keyboard step sizes, expressed in pixels along the main axis. */
export function keyboardStep(event: Pick<KeyboardEvent, 'shiftKey'>): number {
  return event.shiftKey ? KEYBOARD_LARGE_STEP : KEYBOARD_SMALL_STEP;
}

/**
 * Convert an arrow key into a signed delta for keyboard resizing, taking
 * orientation and RTL direction into account. Returns `null` when the key is
 * not a resize key so the caller can ignore unrelated keys.
 */
export function deltaFromKey(
  key: string,
  orientation: Orientation,
  direction: 'ltr' | 'rtl',
  shiftKey: boolean,
): number | null {
  const step = shiftKey ? KEYBOARD_LARGE_STEP : KEYBOARD_SMALL_STEP;
  const horizontalSign = direction === 'rtl' ? -1 : 1;

  switch (key) {
    case 'ArrowRight':
      return orientation === 'horizontal' ? step * horizontalSign : null;
    case 'ArrowLeft':
      return orientation === 'horizontal' ? -step * horizontalSign : null;
    case 'ArrowDown':
      return orientation === 'vertical' ? step : null;
    case 'ArrowUp':
      return orientation === 'vertical' ? -step : null;
    case 'Home':
      return Number.NEGATIVE_INFINITY;
    case 'End':
      return Number.POSITIVE_INFINITY;
    default:
      return null;
  }
}
