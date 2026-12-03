import { categories, type CategoryFilter } from './data/stories'

const PREFERENCES_KEY = 'fieldnotes:list-preferences:v1'
const READ_KEY = 'fieldnotes:read-stories:v1'

export interface ListPreferences {
  filter: CategoryFilter
  query: string
}

const defaultPreferences: ListPreferences = {
  filter: '全部',
  query: '',
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = sessionStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

export function readListPreferences(): ListPreferences {
  const stored = readJson<Partial<ListPreferences>>(PREFERENCES_KEY, {})
  return {
    filter: categories.includes(stored.filter as CategoryFilter)
      ? (stored.filter as CategoryFilter)
      : defaultPreferences.filter,
    query: typeof stored.query === 'string' ? stored.query : '',
  }
}

export function saveListPreferences(preferences: ListPreferences): void {
  try {
    sessionStorage.setItem(PREFERENCES_KEY, JSON.stringify(preferences))
  } catch {
    // Storage can be unavailable in private or restricted contexts.
  }
}

export function readReadStoryIds(): Set<string> {
  const ids = readJson<string[]>(READ_KEY, [])
  return new Set(Array.isArray(ids) ? ids : [])
}

export function markStoryRead(id: string): void {
  try {
    const ids = readReadStoryIds()
    ids.add(id)
    sessionStorage.setItem(READ_KEY, JSON.stringify([...ids]))
  } catch {
    // Storage is an enhancement; the page still works without it.
  }
}
