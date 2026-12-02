import { beforeEach, describe, expect, it } from 'vitest';
import { orderDataset } from './data';
import {
  computeDiff,
  diffIdForRow,
  indexOfDiff,
  reconcileCurrent,
  selectNavItems,
  stepDiff,
  valuesEqual,
} from './diff';
import { moveColumn, reorderColumns, resetColumnOrder } from './columns';
import { DiffStore } from './diff-store.svelte';

const model = computeDiff(orderDataset);

const ALL_ORDER = [
  'SO-2026-001',
  'SO-2026-002',
  'SO-2026-003',
  'SO-2026-004',
  'SO-2026-005',
  'SO-2026-007',
  'SO-2026-008',
  'SO-2026-010',
  'SO-2026-011',
  'SO-2026-012',
  'SO-2026-013',
  'SO-2026-014',
  'SO-2026-015',
];

describe('diff engine', () => {
  it('classifies rows by stable id column', () => {
    expect(model.stats).toMatchObject({ added: 3, removed: 2, modified: 8, same: 2 });
    expect(model.rowDiffs).toHaveLength(15);
    expect(model.byId.get('SO-2026-013')?.kind).toBe('added');
    expect(model.byId.get('SO-2026-011')?.kind).toBe('removed');
    expect(model.byId.get('SO-2026-006')?.kind).toBe('same');
    expect(model.byId.get('SO-2026-001')?.kind).toBe('modified');
  });

  it('records column-level old/new values for modified rows', () => {
    const first = model.byId.get('SO-2026-001')!;
    expect(first.changedColumns).toEqual(['amount', 'updatedAt']);
    const amount = first.cells.find((cell) => cell.columnKey === 'amount')!;
    expect(amount.state).toBe('changed');
    expect(amount.oldValue).toBe(128000);
    expect(amount.newValue).toBe(138000);
  });

  it('counts cell changes and per-column diffs', () => {
    expect(model.stats.cellChanges).toBe(18);
    expect(model.stats.columnDiffCounts.id).toBe(5);
    expect(model.stats.columnDiffCounts.updatedAt).toBe(13);
    expect(model.stats.columnDiffCounts.amount).toBe(8);
  });

  it('compares numeric-looking values across serialization forms', () => {
    expect(valuesEqual(1200, '1,200')).toBe(true);
    expect(valuesEqual('24000', 24000)).toBe(true);
    expect(valuesEqual('a', 'a')).toBe(true);
    expect(valuesEqual(null, '')).toBe(false);
    expect(valuesEqual(1, 2)).toBe(false);
  });

  it('builds the navigation list in deterministic stable order', () => {
    const items = selectNavItems(model, { status: 'all', query: '' });
    expect(items.map((item) => item.rowId)).toEqual(ALL_ORDER);
    expect(items.every((item) => item.diffId === diffIdForRow(item.rowId))).toBe(true);
  });

  it('filters by status and keyword without losing identity', () => {
    expect(selectNavItems(model, { status: 'conflict', query: '' }).map((i) => i.rowId)).toEqual([
      'SO-2026-001', 'SO-2026-002', 'SO-2026-003', 'SO-2026-004',
      'SO-2026-005', 'SO-2026-007', 'SO-2026-008', 'SO-2026-010',
    ]);
    expect(selectNavItems(model, { status: 'added', query: '' }).map((i) => i.rowId)).toEqual([
      'SO-2026-013', 'SO-2026-014', 'SO-2026-015',
    ]);
    expect(selectNavItems(model, { status: 'removed', query: '' }).map((i) => i.rowId)).toEqual([
      'SO-2026-011', 'SO-2026-012',
    ]);
    const searched = selectNavItems(model, { status: 'all', query: '深圳' });
    expect(searched.map((i) => i.rowId)).toEqual(['SO-2026-003']);
    expect(selectNavItems(model, { status: 'all', query: '不存在' })).toEqual([]);
  });

  it('reconciles current identity when the filter changes', () => {
    const all = selectNavItems(model, { status: 'all', query: '' });
    const conflict = selectNavItems(model, { status: 'conflict', query: '' });
    const target = diffIdForRow('SO-2026-005');
    expect(indexOfDiff(all, target)).toBe(4);
    // 同一差异在冲突列表中仍存在：身份保留，下标按新列表重算
    expect(reconcileCurrent(conflict, target)).toBe(target);
    expect(indexOfDiff(conflict, target)).toBe(4);
    // 不在新列表中：落到第一项
    const added = selectNavItems(model, { status: 'added', query: '' });
    expect(reconcileCurrent(added, target)).toBe(diffIdForRow('SO-2026-013'));
    expect(reconcileCurrent([], target)).toBeNull();
    expect(reconcileCurrent(conflict, null)).toBe(conflict[0].diffId);
  });

  it('steps through the list with wrap-around and stable index math', () => {
    const items = selectNavItems(model, { status: 'removed', query: '' });
    const first = items[0].diffId;
    const second = items[1].diffId;
    expect(stepDiff(items, first, 1)).toBe(second);
    expect(stepDiff(items, second, -1)).toBe(first);
    expect(stepDiff(items, first, -1)).toBe(second); // 首尾相接
    expect(stepDiff(items, null, 1)).toBe(first);
    expect(stepDiff([], first, 1)).toBeNull();
  });
});

describe('column order helpers', () => {
  const canonical = ['id', 'customer', 'region', 'amount'];

  it('moves a column by one slot with boundary clamping', () => {
    expect(moveColumn(canonical, 'id', 1)).toEqual(['customer', 'id', 'region', 'amount']);
    expect(moveColumn(canonical, 'id', -1)).toEqual(canonical);
    expect(moveColumn(canonical, 'amount', 1)).toEqual(canonical);
    expect(moveColumn(canonical, 'amount', -1)).toEqual(['id', 'customer', 'amount', 'region']);
  });

  it('reorders around a target before/after', () => {
    expect(reorderColumns(canonical, 'amount', 'id', 'before')).toEqual([
      'amount', 'id', 'customer', 'region',
    ]);
    expect(reorderColumns(canonical, 'id', 'amount', 'after')).toEqual([
      'customer', 'region', 'amount', 'id',
    ]);
    expect(reorderColumns(canonical, 'id', 'id')).toEqual(canonical);
  });

  it('resets to canonical order', () => {
    const shuffled = ['region', 'id', 'customer', 'amount', 'extra'];
    expect(resetColumnOrder(shuffled, canonical)).toEqual([
      'id', 'customer', 'region', 'amount', 'extra',
    ]);
  });
});

describe('DiffStore invariants', () => {
  beforeEach(() => localStorage.clear());

  it('initializes the first diff as current with matching index', () => {
    const store = new DiffStore();
    expect(store.navItems).toHaveLength(13);
    expect(store.currentDiffId).toBe(diffIdForRow('SO-2026-001'));
    expect(store.currentIndex).toBe(0);
    expect(store.currentRow?.rowId).toBe('SO-2026-001');
  });

  it('keeps diff identity and index consistent across filter switches', () => {
    const store = new DiffStore();
    store.goToIndex(4); // SO-2026-005，全部列表下标 4
    expect(store.currentRow?.rowId).toBe('SO-2026-005');

    store.setStatus('conflict');
    expect(store.navItems).toHaveLength(8);
    expect(store.currentDiffId).toBe(diffIdForRow('SO-2026-005'));
    expect(store.currentIndex).toBe(4);
    expect(store.currentNav?.diffId).toBe(store.navItems[store.currentIndex].diffId);

    store.setStatus('added');
    expect(store.navItems.map((i) => i.rowId)).toEqual(['SO-2026-013', 'SO-2026-014', 'SO-2026-015']);
    expect(store.currentDiffId).toBe(diffIdForRow('SO-2026-013'));
    expect(store.currentIndex).toBe(0);

    store.step(1);
    expect(store.currentRow?.rowId).toBe('SO-2026-014');
    expect(store.currentIndex).toBe(1);
  });

  it('column reorder never changes diff identity or navigation index', () => {
    const store = new DiffStore();
    store.setStatus('added');
    store.step(1); // SO-2026-014，下标 1
    const identityBefore = store.currentDiffId;
    const indexBefore = store.currentIndex;
    const navOrderBefore = store.navItems.map((i) => i.rowId);

    store.moveColumnBy('id', 1);
    expect(store.columnOrder[0]).toBe('customer');
    expect(store.currentDiffId).toBe(identityBefore);
    expect(store.currentIndex).toBe(indexBefore);

    store.dropColumn('amount', 'status', 'before');
    expect(store.currentDiffId).toBe(identityBefore);
    expect(store.currentIndex).toBe(indexBefore);
    expect(store.navItems.map((i) => i.rowId)).toEqual(navOrderBefore);

    store.step(1);
    expect(store.currentRow?.rowId).toBe('SO-2026-015');
    expect(store.currentIndex).toBe(2);

    store.resetColumns();
    expect(store.columnOrder).toEqual(store.canonicalColumnOrder);
    expect(store.currentDiffId).toBe(diffIdForRow('SO-2026-015'));
  });

  it('conflict toggle and status filter stay in sync', () => {
    const store = new DiffStore();
    expect(store.isConflictOnly).toBe(false);
    store.toggleConflictOnly();
    expect(store.status).toBe('conflict');
    expect(store.isConflictOnly).toBe(true);
    expect(store.navItems).toHaveLength(8);
    store.toggleConflictOnly();
    expect(store.status).toBe('all');
    expect(store.navItems).toHaveLength(13);
  });

  it('search reconciles the current selection and empty results disable navigation', () => {
    const store = new DiffStore();
    store.setQuery('深圳');
    expect(store.navItems.map((i) => i.rowId)).toEqual(['SO-2026-003']);
    expect(store.currentRow?.rowId).toBe('SO-2026-003');
    store.setQuery('无匹配关键字');
    expect(store.navItems).toEqual([]);
    expect(store.currentDiffId).toBeNull();
    expect(store.step(1)).toBeUndefined();
  });
});
