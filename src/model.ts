export interface Domain {
  min: number;
  max: number;
}

/**
 * A range selection. `null` means "unset" (open-ended); note that a real
 * value of 0 is a valid bound and must never be confused with `null`.
 */
export interface Selection {
  lo: number | null;
  hi: number | null;
}

export const INVALID: unique symbol = Symbol('invalid-input');
export type ParsedBound = number | null | typeof INVALID;

/**
 * Parse a raw text input into a bound.
 *  - empty / whitespace-only -> null (cleared, open-ended)
 *  - "0" -> 0 (a real value, NOT a default)
 *  - non-numeric -> INVALID (caller should recover the previous value)
 */
export function parseBound(raw: string): ParsedBound {
  const trimmed = raw.trim();
  if (trimmed === '') return null;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : INVALID;
}

export interface NormalizeOptions {
  integer?: boolean;
}

export function snap(value: number, opts: NormalizeOptions): number {
  return opts.integer ? Math.round(value) : value;
}

export function clampToDomain(value: number, domain: Domain): number {
  return Math.min(domain.max, Math.max(domain.min, value));
}

/**
 * The single canonical normalization pipeline. Dragging, text input and
 * URL restore all funnel through this so every entry point yields the
 * same interval:
 *  1. null stays null (open side)
 *  2. clamp into the domain
 *  3. snap (integer filters round to whole numbers)
 *  4. recover inverted ranges by swapping lo/hi
 */
export function normalizeSelection(
  sel: Selection,
  domain: Domain,
  opts: NormalizeOptions = {},
): Selection {
  let lo = sel.lo === null ? null : snap(clampToDomain(sel.lo, domain), opts);
  let hi = sel.hi === null ? null : snap(clampToDomain(sel.hi, domain), opts);
  if (lo !== null && hi !== null && lo > hi) {
    [lo, hi] = [hi, lo];
  }
  return { lo, hi };
}

/** Resolve a selection against the domain for display/filtering. */
export function effectiveRange(sel: Selection, domain: Domain): { lo: number; hi: number } {
  return {
    lo: sel.lo ?? domain.min,
    hi: sel.hi ?? domain.max,
  };
}

export function selectionEquals(a: Selection, b: Selection): boolean {
  return a.lo === b.lo && a.hi === b.hi;
}
