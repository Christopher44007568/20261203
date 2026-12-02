export const INVALID = Symbol('invalid-input');
/**
 * Parse a raw text input into a bound.
 *  - empty / whitespace-only -> null (cleared, open-ended)
 *  - "0" -> 0 (a real value, NOT a default)
 *  - non-numeric -> INVALID (caller should recover the previous value)
 */
export function parseBound(raw) {
    const trimmed = raw.trim();
    if (trimmed === '')
        return null;
    const n = Number(trimmed);
    return Number.isFinite(n) ? n : INVALID;
}
export function snap(value, opts) {
    return opts.integer ? Math.round(value) : value;
}
export function clampToDomain(value, domain) {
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
export function normalizeSelection(sel, domain, opts = {}) {
    let lo = sel.lo === null ? null : snap(clampToDomain(sel.lo, domain), opts);
    let hi = sel.hi === null ? null : snap(clampToDomain(sel.hi, domain), opts);
    if (lo !== null && hi !== null && lo > hi) {
        [lo, hi] = [hi, lo];
    }
    return { lo, hi };
}
/** Resolve a selection against the domain for display/filtering. */
export function effectiveRange(sel, domain) {
    return {
        lo: sel.lo ?? domain.min,
        hi: sel.hi ?? domain.max,
    };
}
export function selectionEquals(a, b) {
    return a.lo === b.lo && a.hi === b.hi;
}
