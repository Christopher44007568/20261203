import { watch } from 'vue'
import {
  CATEGORIES,
  PAGE_SIZE_OPTIONS,
  PRIORITIES,
  STATUSES,
  type Filters,
  type SortKey,
  type UrlState,
} from '../types'

const SORT_KEYS: SortKey[] = ['updated', 'created', 'priority', 'title']

function asPositiveInt(value: string | null, fallback: number): number {
  if (value == null || value.trim() === '') return fallback
  const n = Number(value)
  return Number.isInteger(n) && n >= 1 ? n : fallback
}

function enumValue<T extends string>(
  value: string | null,
  pool: readonly T[],
): T | '' {
  return value != null && pool.includes(value as T) ? (value as T) : ''
}

export function defaultUrlState(): UrlState {
  return {
    p: 1,
    s: PAGE_SIZE_OPTIONS[0],
    q: '',
    cat: '',
    st: '',
    pr: '',
    sort: 'updated',
    m: 'known',
  }
}

export function parseUrl(search: string): UrlState {
  const params = new URLSearchParams(search)
  const base = defaultUrlState()
  const sort = params.get('sort')
  const mode = params.get('m')
  return {
    p: asPositiveInt(params.get('p'), base.p),
    s: asPositiveInt(params.get('s'), base.s),
    q: params.get('q') ?? '',
    cat: enumValue(params.get('cat'), CATEGORIES),
    st: enumValue(params.get('st'), STATUSES),
    pr: enumValue(params.get('pr'), PRIORITIES),
    sort: sort && SORT_KEYS.includes(sort as SortKey) ? (sort as SortKey) : base.sort,
    m: mode === 'unknown' ? 'unknown' : 'known',
  }
}

export function serializeUrl(state: UrlState): string {
  const params = new URLSearchParams()
  if (state.p > 1) params.set('p', String(state.p))
  if (state.s !== PAGE_SIZE_OPTIONS[0]) params.set('s', String(state.s))
  if (state.q) params.set('q', state.q)
  if (state.cat) params.set('cat', state.cat)
  if (state.st) params.set('st', state.st)
  if (state.pr) params.set('pr', state.pr)
  if (state.sort !== 'updated') params.set('sort', state.sort)
  if (state.m !== 'known') params.set('m', state.m)
  const query = params.toString()
  return query ? `?${query}` : window.location.pathname
}

export function stateToFilters(state: UrlState): Filters {
  return {
    q: state.q,
    cat: state.cat,
    st: state.st,
    pr: state.pr,
    sort: state.sort,
  }
}

export function mergeInitialState(cached: Partial<UrlState> | null): UrlState {
  const search = window.location.search
  const fromUrl = parseUrl(search)
  const urlHas = (key: string) => new URLSearchParams(window.location.search).has(key)
  const fallback = defaultUrlState()
  const pick = <T>(key: string, urlValue: T, cachedValue: T | undefined, defaultValue: T): T => {
    if (urlHas(key)) return urlValue
    if (cachedValue !== undefined && cachedValue !== null && cachedValue !== '') return cachedValue
    return defaultValue
  }
  return {
    p: urlHas('p') ? fromUrl.p : fallback.p,
    s: pick('s', fromUrl.s, cached?.s, fallback.s),
    q: pick('q', fromUrl.q, cached?.q, fallback.q),
    cat: pick('cat', fromUrl.cat, cached?.cat, fallback.cat),
    st: pick('st', fromUrl.st, cached?.st, fallback.st),
    pr: pick('pr', fromUrl.pr, cached?.pr, fallback.pr),
    sort: pick('sort', fromUrl.sort, cached?.sort, fallback.sort),
    m: pick('m', fromUrl.m, cached?.m, fallback.m),
  }
}

/**
 * URL <-> 响应式状态双向绑定：
 * - 状态变更推入 history（pushState，可后退）
 * - popstate / hashchange 时从地址栏回读（浏览器前进后退恢复）
 */
export function bindUrlState(state: UrlState): {
  syncFromUrl: () => UrlState
  pushToUrl: (replace?: boolean) => void
} {
  const syncFromUrl = (): UrlState => {
    const parsed = parseUrl(window.location.search)
    Object.assign(state, parsed)
    return parsed
  }

  const pushToUrl = (replace = false) => {
    const target = serializeUrl(state)
    if (target === window.location.search) return
    if (replace) {
      window.history.replaceState({ ts: Date.now() }, '', target)
    } else {
      window.history.pushState({ ts: Date.now() }, '', target)
    }
  }

  window.addEventListener('popstate', syncFromUrl)
  window.addEventListener('hashchange', syncFromUrl)

  watch(state, () => pushToUrl(), { deep: true })

  return { syncFromUrl, pushToUrl }
}
