import { effectiveRange, type Selection } from './model.js';
import type { RangeFilter } from './range-filter.js';

export type Row = Record<string, number>;

interface Registered {
  key: string;
  el: RangeFilter;
}

/**
 * Coordinates multiple <range-filter> elements over a shared row set.
 * When one filter changes, every *other* filter's histogram is recomputed
 * from the rows passing all remaining filters (crossfilter semantics:
 * a filter never filters its own histogram).
 */
export class FilterStore {
  private rows: readonly Row[] = [];
  private filters = new Map<string, Registered>();
  private listeners = new Set<() => void>();

  setRows(rows: readonly Row[]): void {
    this.rows = rows;
    this.refresh();
  }

  register(id: string, key: string, el: RangeFilter): void {
    this.filters.set(id, { key, el });
    el.addEventListener('range-change', () => this.refresh());
  }

  selections(): Map<string, Selection> {
    const out = new Map<string, Selection>();
    for (const [id, f] of this.filters) out.set(id, f.el.selection);
    return out;
  }

  /** Rows passing every active filter. */
  filteredRows(): readonly Row[] {
    return this.applyExcept(null);
  }

  onChange(listener: () => void): void {
    this.listeners.add(listener);
  }

  private passes(row: Row, f: Registered): boolean {
    const sel = f.el.selection;
    if (sel.lo === null && sel.hi === null) return true;
    const v = row[f.key];
    if (v === undefined) return false;
    const eff = effectiveRange(sel, { min: -Infinity, max: Infinity });
    return v >= eff.lo && v <= eff.hi;
  }

  private applyExcept(exceptId: string | null): readonly Row[] {
    const active = [...this.filters.entries()].filter(
      ([id]) => id !== exceptId,
    );
    return this.rows.filter((row) => active.every(([, f]) => this.passes(row, f)));
  }

  private refresh(): void {
    for (const [id, f] of this.filters) {
      const rows = this.applyExcept(id);
      f.el.setFilteredValues(rows.map((r) => r[f.key]!).filter(Number.isFinite));
    }
    for (const listener of this.listeners) listener();
  }
}
