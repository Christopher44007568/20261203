import { computed, ref, watch } from 'vue'
import {
  activeHistoryEntry,
  clearHistory,
  cloneFilters,
  createSeedHistory,
  DEFAULT_FILTERS,
  moveHistory,
  navigateHistory,
  recordFilters,
  removeHistoryEntries,
  updateEntryScroll,
  type HistoryState,
} from '@/lib/filterHistory'
import type { FilterState, HistoryEntry } from '@/types'

const STORAGE_KEY = 'shiji.filter-history.v1'

interface PersistedHistory {
  entries: HistoryEntry[]
  activeId: string | null
}

function readStorage(): HistoryState {
  if (typeof window === 'undefined') return createSeedHistory()

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (raw === null) return createSeedHistory()
    const parsed = JSON.parse(raw) as PersistedHistory
    if (!Array.isArray(parsed.entries)) return createSeedHistory()

    const entries = parsed.entries.filter(
      (entry): entry is HistoryEntry =>
        typeof entry?.id === 'string' &&
        typeof entry?.createdAt === 'number' &&
        typeof entry?.filters === 'object' &&
        entry.filters !== null,
    )
    const activeIndex = parsed.activeId
      ? entries.findIndex((entry) => entry.id === parsed.activeId)
      : -1
    return {
      entries,
      currentId: activeIndex >= 0 ? parsed.activeId : entries[0]?.id ?? null,
      cursor: Math.max(0, activeIndex),
    }
  } catch {
    return createSeedHistory()
  }
}

function persist(state: HistoryState): void {
  if (typeof window === 'undefined') return
  try {
    const data: PersistedHistory = {
      entries: state.entries,
      activeId: state.currentId,
    }
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
  } catch {
    // Storage can be unavailable in private mode; history still works in memory.
  }
}

export function useFilterHistory() {
  const state = ref<HistoryState>(readStorage())
  const initialEntry = activeHistoryEntry(state.value)
  const filters = ref<FilterState>(
    cloneFilters(initialEntry?.filters ?? DEFAULT_FILTERS),
  )

  const entries = computed(() => state.value.entries)
  const currentId = computed(() => state.value.currentId)
  const currentEntry = computed(() => activeHistoryEntry(state.value))
  const total = computed(() => entries.value.length)

  const currentIndex = computed(() => {
    if (!state.value.currentId) return -1
    return entries.value.findIndex((entry) => entry.id === state.value.currentId)
  })

  const canGoBack = computed(() => {
    if (entries.value.length === 0) return false
    if (currentIndex.value < 0) return true
    return currentIndex.value < entries.value.length - 1
  })

  const canGoForward = computed(
    () => currentIndex.value > 0 && entries.value.length > 0,
  )

  const isCurrentFilterDirty = computed(() => {
    const entry = currentEntry.value
    if (!entry) return true
    return (
      entry.filters.query !== filters.value.query ||
      entry.filters.category !== filters.value.category ||
      entry.filters.style !== filters.value.style ||
      entry.filters.onlyFavorites !== filters.value.onlyFavorites ||
      entry.filters.sort !== filters.value.sort
    )
  })

  watch(
    state,
    (next) => {
      persist(next)
    },
    { deep: true },
  )

  function record(
    nextFilters: FilterState,
    resultCount: number,
    scrollY: number,
    mergeWindow?: number,
  ) {
    const result = recordFilters(state.value, nextFilters, {
      resultCount,
      scrollY,
      now: Date.now(),
      mergeWindow,
    })
    state.value = result.state
    return result
  }

  function setFilters(nextFilters: FilterState): void {
    filters.value = cloneFilters(nextFilters)
  }

  function saveScroll(scrollY: number): void {
    state.value = updateEntryScroll(state.value, scrollY)
  }

  function goBack(): HistoryEntry | null {
    const result = moveHistory(state.value, 'back')
    if (!result.target) return null
    state.value = result.state
    filters.value = cloneFilters(result.target.filters)
    return result.target
  }

  function goForward(): HistoryEntry | null {
    const result = moveHistory(state.value, 'forward')
    if (!result.target) return null
    state.value = result.state
    filters.value = cloneFilters(result.target.filters)
    return result.target
  }

  function openEntry(id: string): HistoryEntry | null {
    const result = navigateHistory(state.value, id)
    if (!result.target) return null
    state.value = result.state
    filters.value = cloneFilters(result.target.filters)
    return result.target
  }

  function removeEntries(ids: string[]): void {
    state.value = removeHistoryEntries(state.value, ids)
  }

  function clearAll(): void {
    state.value = clearHistory()
  }

  return {
    state,
    filters,
    entries,
    currentId,
    currentEntry,
    currentIndex,
    total,
    canGoBack,
    canGoForward,
    isCurrentFilterDirty,
    record,
    setFilters,
    saveScroll,
    goBack,
    goForward,
    openEntry,
    removeEntries,
    clearAll,
  }
}
