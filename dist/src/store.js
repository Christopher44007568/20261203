import { effectiveRange } from './model.js';
/**
 * Coordinates multiple <range-filter> elements over a shared row set.
 * When one filter changes, every *other* filter's histogram is recomputed
 * from the rows passing all remaining filters (crossfilter semantics:
 * a filter never filters its own histogram).
 */
export class FilterStore {
    constructor() {
        this.rows = [];
        this.filters = new Map();
        this.listeners = new Set();
    }
    setRows(rows) {
        this.rows = rows;
        this.refresh();
    }
    register(id, key, el) {
        this.filters.set(id, { key, el });
        el.addEventListener('range-change', () => this.refresh());
    }
    selections() {
        const out = new Map();
        for (const [id, f] of this.filters)
            out.set(id, f.el.selection);
        return out;
    }
    /** Rows passing every active filter. */
    filteredRows() {
        return this.applyExcept(null);
    }
    onChange(listener) {
        this.listeners.add(listener);
    }
    passes(row, f) {
        const sel = f.el.selection;
        if (sel.lo === null && sel.hi === null)
            return true;
        const v = row[f.key];
        if (v === undefined)
            return false;
        const eff = effectiveRange(sel, { min: -Infinity, max: Infinity });
        return v >= eff.lo && v <= eff.hi;
    }
    applyExcept(exceptId) {
        const active = [...this.filters.entries()].filter(([id]) => id !== exceptId);
        return this.rows.filter((row) => active.every(([, f]) => this.passes(row, f)));
    }
    refresh() {
        for (const [id, f] of this.filters) {
            const rows = this.applyExcept(id);
            f.el.setFilteredValues(rows.map((r) => r[f.key]).filter(Number.isFinite));
        }
        for (const listener of this.listeners)
            listener();
    }
}
