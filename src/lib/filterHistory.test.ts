import { describe, expect, it } from 'vitest'
import {
  activeHistoryEntry,
  clearHistory,
  createHistoryEntry,
  createHistoryState,
  DEFAULT_FILTERS,
  diffFilters,
  filtersEqual,
  moveHistory,
  recordFilters,
  removeHistoryEntries,
  updateEntryScroll,
  type HistoryState,
} from './filterHistory'
import type { FilterState, HistoryEntry } from '@/types'

function entry(
  filters: FilterState,
  now: number,
  lastEditedKey: HistoryEntry['lastEditedKey'] = null,
): HistoryEntry {
  return createHistoryEntry(filters, { now, lastEditedKey })
}

function filters(patch: Partial<FilterState> = {}): FilterState {
  return { ...DEFAULT_FILTERS, ...patch }
}

describe('filter history recording', () => {
  it('does not add the same filter snapshot twice', () => {
    const state = createHistoryState([entry(filters(), 1_000)])
    const first = recordFilters(state, filters({ category: 'brand' }), {
      now: 2_000,
      resultCount: 3,
    })
    const duplicate = recordFilters(first.state, filters({ category: 'brand' }), {
      now: 3_000,
      resultCount: 3,
    })

    expect(duplicate.outcome).toBe('unchanged')
    expect(duplicate.state.entries).toHaveLength(2)
    expect(duplicate.state.currentId).toBe(first.entry.id)
  })

  it('merges consecutive changes of the same filter', () => {
    const state = createHistoryState([entry(filters(), 1_000)])
    const brand = recordFilters(state, filters({ category: 'brand' }), {
      now: 2_000,
    })
    const interior = recordFilters(
      brand.state,
      filters({ category: 'interior' }),
      { now: 2_800 },
    )

    expect(brand.outcome).toBe('added')
    expect(interior.outcome).toBe('merged')
    expect(interior.state.entries).toHaveLength(2)
    expect(interior.state.entries[0]?.filters.category).toBe('interior')
  })

  it('creates a node when more than one condition changes', () => {
    const state = createHistoryState([
      entry(filters({ category: 'brand' }), 1_000, 'category'),
    ])
    const result = recordFilters(
      state,
      filters({ category: 'interior', style: 'organic' }),
      { now: 1_500 },
    )

    expect(result.outcome).toBe('added')
    expect(result.state.entries).toHaveLength(2)
  })

  it('moves a revisited existing entry to the newest position without duplicating', () => {
    const older = entry(filters({ style: 'minimal' }), 1_000)
    const newer = entry(filters({ category: 'brand' }), 2_000)
    const state: HistoryState = {
      entries: [newer, older],
      currentId: newer.id,
      cursor: 0,
    }
    const result = recordFilters(state, filters({ style: 'minimal' }), {
      now: 3_000,
    })

    expect(result.outcome).toBe('duplicate')
    expect(result.state.entries).toHaveLength(2)
    expect(result.state.entries[0]?.id).toBe(older.id)
    expect(result.state.currentId).toBe(older.id)
  })

  it('keeps the current filter snapshot when history is cleared', () => {
    const state = createHistoryState([entry(filters({ style: 'retro' }), 1_000)])
    const current = activeHistoryEntry(state)
    const cleared = clearHistory()

    expect(current?.filters.style).toBe('retro')
    expect(cleared.entries).toEqual([])
    expect(cleared.currentId).toBeNull()
  })
})

describe('history navigation and deletion', () => {
  it('moves backward and forward while returning the target entry', () => {
    const first = entry(filters(), 1_000)
    const second = entry(filters({ category: 'brand' }), 2_000)
    const state: HistoryState = {
      entries: [second, first],
      currentId: second.id,
      cursor: 0,
    }

    const back = moveHistory(state, 'back')
    expect(back.target?.id).toBe(first.id)
    expect(back.state.currentId).toBe(first.id)

    const forward = moveHistory(back.state, 'forward')
    expect(forward.target?.id).toBe(second.id)
  })

  it('does not change the active snapshot when another entry is removed', () => {
    const first = entry(filters(), 1_000)
    const second = entry(filters({ category: 'brand' }), 2_000)
    const third = entry(filters({ style: 'organic' }), 3_000)
    const state: HistoryState = {
      entries: [third, second, first],
      currentId: second.id,
      cursor: 1,
    }
    const next = removeHistoryEntries(state, [third.id])

    expect(next.entries).toHaveLength(2)
    expect(next.currentId).toBe(second.id)
    expect(activeHistoryEntry(next)?.filters.category).toBe('brand')
  })

  it('allows backward navigation after the active entry is deleted', () => {
    const first = entry(filters(), 1_000)
    const second = entry(filters({ category: 'brand' }), 2_000)
    const state: HistoryState = {
      entries: [second, first],
      currentId: second.id,
      cursor: 0,
    }
    const removed = removeHistoryEntries(state, [second.id])
    const back = moveHistory(removed, 'back')

    expect(removed.currentId).toBeNull()
    expect(removed.entries).toHaveLength(1)
    expect(back.target?.id).toBe(first.id)
  })

  it('stores and updates the scroll position of the active entry', () => {
    const only = entry(filters(), 1_000)
    const state = createHistoryState([only])
    const next = updateEntryScroll(state, 412)

    expect(activeHistoryEntry(next)?.scrollY).toBe(412)
  })
})

describe('filter comparison', () => {
  it('reports only the conditions that differ', () => {
    const left = filters({ category: 'brand', style: 'minimal' })
    const right = filters({ category: 'brand', style: 'retro', onlyFavorites: true })
    const differences = diffFilters(left, right)

    expect(differences.map((difference) => difference.key)).toEqual([
      'style',
      'onlyFavorites',
    ])
    expect(filtersEqual(left, left)).toBe(true)
    expect(filtersEqual(left, right)).toBe(false)
  })
})
