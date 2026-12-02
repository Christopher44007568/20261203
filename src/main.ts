import './range-filter.js';
import type { RangeFilter } from './range-filter.js';
import { FilterStore, type Row } from './store.js';
import { parseSelectionsFromUrl, serializeSelections } from './url.js';

interface FieldSpec {
  id: string;
  key: string;
  domain: { min: number; max: number };
}

const FIELDS: FieldSpec[] = [
  { id: 'price', key: 'price', domain: { min: 0.5, max: 5000 } },
  { id: 'rating', key: 'rating', domain: { min: 0, max: 5 } },
  { id: 'stock', key: 'stock', domain: { min: 0, max: 500 } },
];

function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeRows(count: number): Row[] {
  const rand = mulberry32(20261203);
  const rows: Row[] = [];
  for (let i = 0; i < count; i++) {
    rows.push({
      // Log-distributed price with decimals, includes exact zeros in stock.
      price: Math.round(Math.pow(10, -0.3 + rand() * 4) * 100) / 100,
      rating: Math.round(rand() * 50) / 10,
      stock: Math.floor(Math.pow(rand(), 1.6) * 500),
    });
  }
  return rows;
}

const store = new FilterStore();
const elements = new Map<string, RangeFilter>();

for (const spec of FIELDS) {
  const el = document.getElementById(spec.id) as RangeFilter;
  elements.set(spec.id, el);
  store.register(spec.id, spec.key, el);
}

const rows = makeRows(4000);
for (const spec of FIELDS) {
  elements.get(spec.id)!.setData(
    spec.domain,
    rows.map((r) => r[spec.key]!),
  );
}
store.setRows(rows);

// --- URL restore: goes through the same commit() pipeline as drag/input.
const restored = parseSelectionsFromUrl(location.search);
for (const [id, sel] of restored) {
  const el = elements.get(id);
  if (el) el.commit(sel, 'url');
}

// --- URL sync: keep the address bar a restorable source of truth.
function syncUrl(): void {
  const query = serializeSelections(store.selections());
  history.replaceState(null, '', query ? `?${query}` : location.pathname);
}
document.addEventListener('range-change', syncUrl);

// --- Result count readout.
const countEl = document.getElementById('count')!;
function renderCount(): void {
  countEl.textContent = `${store.filteredRows().length} / ${rows.length} 条记录`;
}
store.onChange(renderCount);
renderCount();
syncUrl();
