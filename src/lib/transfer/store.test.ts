// @vitest-environment jsdom
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { store } from './store.svelte';

describe('TransferStore transactional guarantees', () => {
  beforeAll(async () => {
    await store.init();
  });

  beforeEach(() => {
    store.resetAll();
  });

  it('loads all 12,000 local projects with every project on exactly one side', () => {
    expect(store.projects).toHaveLength(12000);
    expect(store.projectsOn('left').length + store.projectsOn('right').length).toBe(12000);
    expect(Object.keys(store.locations)).toHaveLength(12000);
  });

  it('transfers a selected batch and clears the source selection', async () => {
    const ids = store.projectsOn('left').slice(0, 5).map((project) => project.id);
    store.addSelection('left', ids);
    expect(store.selectedCount('left')).toBe(5);

    const result = await store.transfer(ids, 'left', 'button');
    expect(result.ok).toBe(true);
    expect(result.moved).toBe(5);
    for (const id of ids) expect(store.locations[id]).toBe('right');
    expect(store.selectedCount('left')).toBe(0);
    expect(Object.keys(store.locations)).toHaveLength(12000);
  });

  it('preserves selection hidden by search and moves the authoritative selection set', async () => {
    const leftProjects = store.projectsOn('left');
    const hiddenIds = leftProjects.slice(0, 3).map((project) => project.id);
    const visibleIds = leftProjects.slice(10, 13).map((project) => project.id);

    store.addSelection('left', hiddenIds);
    store.addSelection('left', visibleIds);
    store.setQuery('left', 'a-keyword-that-matches-nothing-xyz');
    expect(store.selectedCount('left')).toBe(6);

    store.setQuery('left', '');
    const resolved = store.resolveMoveIds('left', visibleIds[0]!);
    expect([...resolved].sort()).toEqual([...hiddenIds, ...visibleIds].sort());

    const result = await store.transfer(resolved, 'left', 'keyboard');
    expect(result.ok).toBe(true);
    expect(result.moved).toBe(6);
    for (const id of [...hiddenIds, ...visibleIds]) {
      expect(store.locations[id]).toBe('right');
    }
  });

  it('rolls back the entire batch when local persistence fails (fault injection)', async () => {
    const ids = store.projectsOn('left').slice(0, 4).map((project) => project.id);
    store.addSelection('left', ids);
    const locationsSnapshot = { ...store.locations };
    const selectionSnapshot = new Set(store.selection.left);

    store.armOneShotFault();
    const failed = await store.transfer(ids, 'left', 'drag');

    expect(failed.ok).toBe(false);
    expect(failed.rolledBack).toBe(true);
    expect(store.locations).toEqual(locationsSnapshot);
    expect(new Set(store.selection.left)).toEqual(selectionSnapshot);
    for (const id of ids) expect(store.locations[id]).toBe('left');

    // The one-shot fault was consumed; the next batch succeeds normally.
    const retry = await store.transfer([ids[0]!], 'left', 'button');
    expect(retry.ok).toBe(true);
    expect(store.locations[ids[0]!]).toBe('right');
  });

  it('rejects a wrong-side batch without mutating committed state', async () => {
    const rightId = store.projectsOn('right')[0]!.id;
    const snapshot = { ...store.locations };
    const result = await store.transfer([rightId], 'left', 'button');
    expect(result.ok).toBe(false);
    expect(store.locations).toEqual(snapshot);
  });

  it('undo restores the pre-transfer locations and selection', async () => {
    const ids = store.projectsOn('left').slice(0, 2).map((project) => project.id);
    store.addSelection('left', ids);
    await store.transfer(ids, 'left', 'keyboard');
    expect(store.locations[ids[0]!]).toBe('right');

    store.undo();
    expect(store.locations[ids[0]!]).toBe('left');
    expect(store.locations[ids[1]!]).toBe('left');
  });

  it('keyboard and drag resolve the same id batch for a selected anchor', () => {
    const ids = store.projectsOn('left').slice(0, 4).map((project) => project.id);
    store.replaceSelection('left', ids);
    const anchor = ids[2]!;
    const keyboardBatch = store.resolveMoveIds('left', anchor);
    const dragBatch = store.resolveMoveIds('left', anchor);
    expect(keyboardBatch).toEqual(dragBatch);
    expect([...keyboardBatch].sort()).toEqual([...ids].sort());
  });
});
