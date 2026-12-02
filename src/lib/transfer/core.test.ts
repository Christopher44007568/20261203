import { describe, expect, it, vi } from 'vitest';
import {
  cloneState,
  dedupeIds,
  planTransfer,
  resolveMoveIds,
  runTransferTransaction,
  type TransferState,
} from './core';

function makeState(): TransferState {
  return {
    locations: { a: 'left', b: 'left', c: 'right', d: 'left' },
    selection: {
      left: new Set(['a', 'b']),
      right: new Set(['c']),
    },
  };
}

const known = new Set(['a', 'b', 'c', 'd']);

describe('dedupeIds', () => {
  it('removes duplicates while preserving order', () => {
    expect(dedupeIds(['a', 'b', 'a', 'c', 'b'])).toEqual(['a', 'b', 'c']);
  });
});

describe('planTransfer', () => {
  it('moves a batch atomically and clears moved ids from source selection', () => {
    const state = makeState();
    const outcome = planTransfer(state, ['a', 'b', 'a'], 'left', known);
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) throw new Error('expected success');
    expect(outcome.moved).toBe(2);
    expect(outcome.ids).toEqual(['a', 'b']);
    expect(outcome.state.locations).toMatchObject({ a: 'right', b: 'right', c: 'right', d: 'left' });
    expect([...outcome.state.selection.left]).toEqual([]);
    expect([...outcome.state.selection.right]).toEqual(['c']);
    // Input state is never mutated.
    expect(state.locations.a).toBe('left');
    expect([...state.selection.left]).toEqual(['a', 'b']);
  });

  it('rejects a batch whose ids are not all on the source side with no plan', () => {
    const state = makeState();
    const outcome = planTransfer(state, ['a', 'c'], 'left', known);
    expect(outcome.ok).toBe(false);
    if (outcome.ok) throw new Error('expected failure');
    expect(outcome.error).toBe('wrong-side');
    expect(outcome.invalidIds).toEqual(['c']);
    expect(state.locations.c).toBe('right');
  });

  it('rejects unknown ids', () => {
    const outcome = planTransfer(makeState(), ['a', 'zzz'], 'left', known);
    expect(outcome.ok).toBe(false);
    if (outcome.ok) throw new Error('expected failure');
    expect(outcome.error).toBe('unknown-ids');
    expect(outcome.invalidIds).toEqual(['zzz']);
  });

  it('rejects an empty batch', () => {
    expect(planTransfer(makeState(), [], 'left', known).ok).toBe(false);
  });

  it('can move back and forth without duplicates or orphan ids', () => {
    let state = makeState();
    for (let round = 0; round < 20; round += 1) {
      const ids = Object.keys(state.locations);
      const from = round % 2 === 0 ? 'left' : 'right';
      const batch = ids.filter((id) => state.locations[id] === from);
      const plan = planTransfer(state, batch, from, known);
      expect(plan.ok).toBe(true);
      if (!plan.ok) throw new Error(plan.message);
      state = plan.state;
      expect(Object.keys(state.locations)).toHaveLength(4);
      for (const id of known) {
        expect(['left', 'right']).toContain(state.locations[id]);
      }
    }
  });
});

describe('resolveMoveIds (shared keyboard / drag rule)', () => {
  const sideIds = new Set(['a', 'b', 'c']);
  it('carries the whole selection when the anchor is selected', () => {
    expect(resolveMoveIds(new Set(['a', 'b']), 'b', sideIds).sort()).toEqual(['a', 'b']);
  });

  it('carries the selection even when the anchor is not in it', () => {
    expect(resolveMoveIds(new Set(['a']), 'c', sideIds)).toEqual(['a']);
  });

  it('falls back to the anchor alone when nothing is selected', () => {
    expect(resolveMoveIds(new Set(), 'c', sideIds)).toEqual(['c']);
    expect(resolveMoveIds(new Set(), null, sideIds)).toEqual([]);
  });

  it('filters selection to ids currently on the side', () => {
    expect(resolveMoveIds(new Set(['a', 'ghost']), 'a', sideIds)).toEqual(['a']);
  });
});

describe('runTransferTransaction', () => {
  it('commits the plan and persists on success', async () => {
    const state = makeState();
    const commits: TransferState[] = [];
    const persist = vi.fn(async () => undefined);
    const result = await runTransferTransaction({
      state,
      ids: ['a'],
      from: 'left',
      knownIds: known,
      commit: (next) => commits.push(next),
      persist,
    });
    expect(result.ok).toBe(true);
    expect(result.moved).toBe(1);
    expect(commits).toHaveLength(1);
    expect(persist).toHaveBeenCalledTimes(1);
    expect(commits[0]!.locations.a).toBe('right');
  });

  it('rolls the snapshot back when persistence fails', async () => {
    const state = makeState();
    const commits: TransferState[] = [];
    const result = await runTransferTransaction({
      state,
      ids: ['a', 'b'],
      from: 'left',
      knownIds: known,
      commit: (next) => commits.push(next),
      persist: async () => {
        throw new Error('disk full (injected)');
      },
    });
    expect(result.ok).toBe(false);
    expect(result.rolledBack).toBe(true);
    expect(result.error).toContain('disk full');
    expect(commits).toHaveLength(2);
    const rolledBack = commits[1]!;
    expect(rolledBack.locations).toEqual(state.locations);
    expect([...rolledBack.selection.left]).toEqual(['a', 'b']);
    // The committed-then-rolled-back object never leaks a half batch.
    expect(commits[0]!.locations.a).toBe('right');
    expect(rolledBack.locations.a).toBe('left');
  });

  it('does not commit at all when planning fails', async () => {
    const commit = vi.fn();
    const result = await runTransferTransaction({
      state: makeState(),
      ids: ['a', 'c'],
      from: 'left',
      knownIds: known,
      commit,
    });
    expect(result.ok).toBe(false);
    expect(result.rolledBack).toBe(false);
    expect(commit).not.toHaveBeenCalled();
  });

  it('cloneState produces independent collections', () => {
    const state = makeState();
    const clone = cloneState(state);
    clone.locations.a = 'right';
    clone.selection.left.add('d');
    expect(state.locations.a).toBe('left');
    expect(state.selection.left.has('d')).toBe(false);
  });
});
