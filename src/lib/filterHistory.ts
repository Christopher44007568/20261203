import { categoryLabels, styleLabels } from '@/data/catalog'
import type {
  FilterKey,
  FilterState,
  HistoryEntry,
  SortMode,
  Style,
} from '@/types'

export const DEFAULT_FILTERS: FilterState = {
  query: '',
  category: 'all',
  style: 'all',
  onlyFavorites: false,
  sort: 'recent',
}

export const DEFAULT_MERGE_WINDOW = 2_400
export const HISTORY_LIMIT = 36

const filterKeys: FilterKey[] = [
  'query',
  'category',
  'style',
  'onlyFavorites',
  'sort',
]

const filterFieldLabels: Record<FilterKey, string> = {
  query: '搜索词',
  category: '领域',
  style: '风格',
  onlyFavorites: '收藏',
  sort: '排序',
}

const sortLabels: Record<SortMode, string> = {
  recent: '最近更新',
  title: '名称 A–Z',
}

export interface HistoryState {
  entries: HistoryEntry[]
  currentId: string | null
  cursor: number
}

export interface RecordFiltersOptions {
  now?: number
  resultCount?: number
  scrollY?: number
  mergeWindow?: number
}

export type RecordOutcome = 'added' | 'merged' | 'duplicate' | 'unchanged'

export interface RecordFiltersResult {
  state: HistoryState
  entry: HistoryEntry
  outcome: RecordOutcome
}

export interface HistoryMove {
  state: HistoryState
  target: HistoryEntry | null
}

export interface FilterDifference {
  key: FilterKey
  label: string
  before: string
  after: string
}

let historySequence = 0

export function cloneFilters(filters: FilterState): FilterState {
  return { ...filters }
}

export function filtersEqual(a: FilterState, b: FilterState): boolean {
  return filterKeys.every((key) => a[key] === b[key])
}

export function changedFilterKeys(
  before: FilterState,
  after: FilterState,
): FilterKey[] {
  return filterKeys.filter((key) => before[key] !== after[key])
}

export function filterValueLabel(key: FilterKey, filters: FilterState): string {
  if (key === 'query') {
    return filters.query.trim() ? `“${filters.query.trim()}”` : '未输入'
  }
  if (key === 'category') return categoryLabels[filters.category]
  if (key === 'style') return styleLabels[filters.style]
  if (key === 'onlyFavorites') return filters.onlyFavorites ? '仅看收藏' : '全部作品'
  return sortLabels[filters.sort]
}

export function filterFieldLabel(key: FilterKey): string {
  return filterFieldLabels[key]
}

export function describeFilters(filters: FilterState): string {
  if (filtersEqual(filters, DEFAULT_FILTERS)) return '全部灵感'

  const parts: string[] = []
  if (filters.query.trim()) parts.push(`“${filters.query.trim()}”`)
  if (filters.category !== 'all') parts.push(categoryLabels[filters.category])
  if (filters.style !== 'all') parts.push(styleLabels[filters.style])
  if (filters.onlyFavorites) parts.push('已收藏')
  if (filters.sort !== 'recent') parts.push('名称排序')
  return parts.join(' · ')
}

export function diffFilters(
  before: FilterState,
  after: FilterState,
): FilterDifference[] {
  return changedFilterKeys(before, after).map((key) => ({
    key,
    label: filterFieldLabels[key],
    before: filterValueLabel(key, before),
    after: filterValueLabel(key, after),
  }))
}

export function createHistoryId(now = Date.now()): string {
  historySequence += 1
  return `trail-${now.toString(36)}-${historySequence.toString(36)}`
}

export function createHistoryEntry(
  filters: FilterState,
  options: RecordFiltersOptions & { lastEditedKey?: FilterKey | null } = {},
): HistoryEntry {
  const now = options.now ?? Date.now()
  return {
    id: createHistoryId(now),
    filters: cloneFilters(filters),
    createdAt: now,
    updatedAt: now,
    resultCount: options.resultCount ?? 0,
    scrollY: options.scrollY ?? 0,
    lastEditedKey: options.lastEditedKey ?? null,
  }
}

export function createHistoryState(entries: HistoryEntry[]): HistoryState {
  return {
    entries,
    currentId: entries[0]?.id ?? null,
    cursor: 0,
  }
}

function activeIndex(state: HistoryState): number {
  if (!state.currentId) return Math.min(state.cursor, state.entries.length - 1)
  return state.entries.findIndex((entry) => entry.id === state.currentId)
}

export function activeHistoryEntry(
  state: HistoryState,
): HistoryEntry | null {
  if (!state.currentId) return null
  return state.entries.find((entry) => entry.id === state.currentId) ?? null
}

export function recordFilters(
  state: HistoryState,
  nextFilters: FilterState,
  options: RecordFiltersOptions = {},
): RecordFiltersResult {
  const now = options.now ?? Date.now()
  const currentIndex = activeIndex(state)
  const current = state.entries[currentIndex]
  const next = cloneFilters(nextFilters)

  if (current && filtersEqual(current.filters, next)) {
    const entry = {
      ...current,
      resultCount: options.resultCount ?? current.resultCount,
      scrollY: options.scrollY ?? current.scrollY,
    }
    return {
      state: {
        ...state,
        entries: state.entries.map((item) => (item.id === entry.id ? entry : item)),
        currentId: entry.id,
        cursor: currentIndex,
      },
      entry,
      outcome: 'unchanged',
    }
  }

  const duplicateIndex = state.entries.findIndex((entry) =>
    filtersEqual(entry.filters, next),
  )
  if (duplicateIndex >= 0) {
    const existing = state.entries[duplicateIndex]!
    const entry: HistoryEntry = {
      ...existing,
      updatedAt: now,
      resultCount: options.resultCount ?? existing.resultCount,
      scrollY: options.scrollY ?? 0,
      lastEditedKey: current
        ? changedFilterKeys(current.filters, next)[0] ?? existing.lastEditedKey
        : existing.lastEditedKey,
    }
    const entries = [entry, ...state.entries.filter((item) => item.id !== entry.id)]
    return {
      state: { entries, currentId: entry.id, cursor: 0 },
      entry,
      outcome: 'duplicate',
    }
  }

  const changed = current ? changedFilterKeys(current.filters, next) : []
  const canMerge =
    currentIndex === 0 &&
    current !== undefined &&
    current.lastEditedKey !== null &&
    changed.length === 1 &&
    changed[0] === current.lastEditedKey &&
    now - current.updatedAt <= (options.mergeWindow ?? DEFAULT_MERGE_WINDOW)

  if (canMerge && current) {
    const entry: HistoryEntry = {
      ...current,
      filters: next,
      updatedAt: now,
      resultCount: options.resultCount ?? current.resultCount,
      scrollY: options.scrollY ?? 0,
    }
    return {
      state: {
        entries: [entry, ...state.entries.slice(1)],
        currentId: entry.id,
        cursor: 0,
      },
      entry,
      outcome: 'merged',
    }
  }

  const entry = createHistoryEntry(next, {
    ...options,
    lastEditedKey: changed.length === 1 ? changed[0] : null,
  })
  const entries = [entry, ...state.entries].slice(0, HISTORY_LIMIT)
  return {
    state: { entries, currentId: entry.id, cursor: 0 },
    entry,
    outcome: 'added',
  }
}

export function moveHistory(
  state: HistoryState,
  direction: 'back' | 'forward',
): HistoryMove {
  const index = activeIndex(state)
  const targetIndex =
    direction === 'back'
      ? state.currentId
        ? index + 1
        : Math.max(0, Math.min(index, state.entries.length - 1))
      : state.currentId
        ? index - 1
        : -1
  const target = state.entries[targetIndex]

  if (!target) return { state, target: null }
  return {
    state: {
      ...state,
      currentId: target.id,
      cursor: targetIndex,
    },
    target,
  }
}

export function navigateHistory(
  state: HistoryState,
  id: string,
): HistoryMove {
  const targetIndex = state.entries.findIndex((entry) => entry.id === id)
  const target = state.entries[targetIndex]
  if (!target) return { state, target: null }
  return {
    state: {
      ...state,
      currentId: target.id,
      cursor: targetIndex,
    },
    target,
  }
}

export function removeHistoryEntries(
  state: HistoryState,
  ids: Iterable<string>,
): HistoryState {
  const idSet = new Set(ids)
  if (idSet.size === 0) return state

  const index = activeIndex(state)
  const activeWasRemoved = state.currentId !== null && idSet.has(state.currentId)
  const entries = state.entries.filter((entry) => !idSet.has(entry.id))

  if (!activeWasRemoved) {
    const nextIndex = state.currentId
      ? entries.findIndex((entry) => entry.id === state.currentId)
      : Math.min(index, entries.length - 1)
    return {
      entries,
      currentId: state.currentId,
      cursor: Math.max(0, nextIndex),
    }
  }

  return {
    entries,
    currentId: null,
    cursor: Math.max(0, Math.min(index, entries.length - 1)),
  }
}

export function clearHistory(): HistoryState {
  return { entries: [], currentId: null, cursor: 0 }
}

export function updateEntryScroll(
  state: HistoryState,
  scrollY: number,
): HistoryState {
  if (!state.currentId) return state
  return {
    ...state,
    entries: state.entries.map((entry) =>
      entry.id === state.currentId ? { ...entry, scrollY } : entry,
    ),
  }
}

export function createSeedHistory(now = Date.now()): HistoryState {
  const presets: Array<{
    filters: FilterState
    age: number
    lastEditedKey: FilterKey | null
    resultCount: number
    scrollY: number
  }> = [
    {
      filters: cloneFilters(DEFAULT_FILTERS),
      age: 0,
      lastEditedKey: null,
      resultCount: 12,
      scrollY: 0,
    },
    {
      filters: { ...DEFAULT_FILTERS, style: 'minimal' },
      age: 3 * 60_000,
      lastEditedKey: 'style',
      resultCount: 4,
      scrollY: 180,
    },
    {
      filters: {
        ...DEFAULT_FILTERS,
        category: 'interior',
        style: 'organic',
      },
      age: 11 * 60_000,
      lastEditedKey: 'style',
      resultCount: 1,
      scrollY: 0,
    },
    {
      filters: {
        ...DEFAULT_FILTERS,
        query: 'archive',
        category: 'brand',
        onlyFavorites: true,
      },
      age: 46 * 60_000,
      lastEditedKey: 'query',
      resultCount: 1,
      scrollY: 84,
    },
  ]

  const entries = presets.map((preset) =>
    createHistoryEntry(preset.filters, {
      now: now - preset.age,
      resultCount: preset.resultCount,
      scrollY: preset.scrollY,
      lastEditedKey: preset.lastEditedKey,
    }),
  )
  return createHistoryState(entries)
}

export function filterOptionLabel(style: Style): string {
  return styleLabels[style]
}
