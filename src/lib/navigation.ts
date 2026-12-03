import { tick } from 'svelte'
import { get, writable } from 'svelte/store'
import { currentRoute, parseRoute } from './router'
import {
  cancelScrollRestore,
  captureFocus,
  captureScrollAnchor,
  focusPageHeading,
  focusSavedElement,
  restoreScrollPosition,
} from './scroll'
import type {
  AppHistoryState,
  FocusSnapshot,
  Navigation,
  NavigationMode,
  PageSnapshot,
  PopDirection,
  Route,
} from './types'

const APP_ID = 'fieldnotes'
const SCROLL_PERSIST_DELAY = 90

let initialized = false
let currentState: AppHistoryState | null = null
let navigationSequence = 0
let persistTimer = 0
let currentRouteValue = get(currentRoute)
const pageSnapshots = new Map<string, PageSnapshot>()

export const navigation = writable<Navigation>({
  id: 0,
  mode: 'initial',
  direction: 'unknown',
  from: null,
  to: currentRouteValue,
  restored: false,
})

function createKey(): string {
  if (typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
}

function currentUrl(): string {
  return `${window.location.pathname}${window.location.search}${window.location.hash}`
}

function blankPage(url: string): PageSnapshot {
  return {
    key: createKey(),
    url,
    scrollX: 0,
    scrollY: 0,
    anchor: null,
    focus: null,
  }
}

function isAppHistoryState(value: unknown): value is AppHistoryState {
  if (!value || typeof value !== 'object') return false
  const candidate = value as Partial<AppHistoryState>
  return (
    candidate.app === APP_ID &&
    typeof candidate.key === 'string' &&
    typeof candidate.index === 'number' &&
    !!candidate.page &&
    typeof candidate.page.url === 'string'
  )
}

function makeState(page: PageSnapshot, index: number): AppHistoryState {
  return {
    app: APP_ID,
    key: page.key,
    index,
    page,
  }
}

function writeCurrentHistoryState(): void {
  if (!currentState) return
  const stateInHistory = history.state as unknown
  if (!isAppHistoryState(stateInHistory) || stateInHistory.key !== currentState.key) {
    return
  }
  history.replaceState(currentState, '', currentState.page.url)
}

function snapshotCurrentPage(options: {
  focus?: FocusSnapshot | null
  writeHistory?: boolean
} = {}): PageSnapshot | null {
  if (!currentState) return null

  const previous = pageSnapshots.get(currentState.key)
  const previousFocus = options.focus ?? previous?.focus ?? null
  const page: PageSnapshot = {
    key: currentState.key,
    url: currentState.page.url,
    scrollX: window.scrollX,
    scrollY: window.scrollY,
    anchor: captureScrollAnchor(),
    focus: previousFocus ?? captureFocus(),
  }

  currentState = {
    ...currentState,
    page,
  }
  pageSnapshots.set(page.key, page)

  if (options.writeHistory !== false) {
    writeCurrentHistoryState()
  }

  return page
}

function scheduleSnapshotPersist(): void {
  window.clearTimeout(persistTimer)
  persistTimer = window.setTimeout(() => {
    snapshotCurrentPage()
  }, SCROLL_PERSIST_DELAY)
}

function nextPaint(): Promise<void> {
  return new Promise((resolve) => {
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => resolve())
    })
  })
}

function setNavigation(
  mode: NavigationMode,
  from: Route | null,
  to: Route,
  direction: PopDirection,
  restored: boolean,
): void {
  navigationSequence += 1
  navigation.set({
    id: navigationSequence,
    mode,
    direction,
    from,
    to,
    restored,
  })
}

async function applyRoute(
  route: Route,
  mode: NavigationMode,
  direction: PopDirection,
  snapshot: PageSnapshot | null,
  from: Route | null,
): Promise<void> {
  currentRouteValue = route
  currentRoute.set(route)
  document.title = route.title
  setNavigation(mode, from, route, direction, mode === 'pop' && !!snapshot)

  await tick()
  await nextPaint()

  if (mode === 'pop' && snapshot) {
    const focused = focusSavedElement(snapshot.focus)
    if (!focused) focusPageHeading()

    if (snapshot.scrollY > 0 || snapshot.anchor !== null) {
      void restoreScrollPosition(snapshot)
    } else {
      window.scrollTo({ left: 0, top: 0, behavior: 'instant' })
    }
    return
  }

  cancelScrollRestore()
  window.scrollTo({ left: 0, top: 0, behavior: 'instant' })
  focusPageHeading()
}

function navigateTo(
  url: string,
  mode: Extract<NavigationMode, 'push' | 'replace'>,
): void {
  if (!initialized || !currentState) return

  const target = new URL(url, window.location.href)
  if (target.origin !== window.location.origin) {
    window.location.assign(target.href)
    return
  }

  const nextPath = `${target.pathname}${target.search}${target.hash}`
  if (nextPath === currentUrl()) return

  const from = currentRouteValue
  const baseIndex = readCurrentIndexFromLocation()
  snapshotCurrentPage()

  const index = mode === 'replace' ? baseIndex : baseIndex + 1
  const targetPage = blankPage(nextPath)
  const nextState = makeState(targetPage, index)

  if (mode === 'replace') {
    history.replaceState(nextState, '', nextPath)
  } else {
    history.pushState(nextState, '', nextPath)
  }

  currentState = nextState
  pageSnapshots.set(targetPage.key, targetPage)
  void applyRoute(parseRoute(target.pathname), mode, 'unknown', null, from)
}

function readCurrentIndexFromLocation(): number {
  const state = history.state as unknown
  return isAppHistoryState(state) ? state.index : 0
}

export function navigate(url: string): void {
  navigateTo(url, 'push')
}

export function navigateBack(fallback = '/stories'): void {
  const state = history.state as unknown
  if (isAppHistoryState(state) && state.index > 0) {
    history.back()
    return
  }
  navigateTo(fallback, 'push')
}

function handleClick(event: MouseEvent): void {
  if (event.defaultPrevented || event.button !== 0) return
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return

  const target = event.target
  if (!(target instanceof Element)) return

  const anchor = target.closest<HTMLAnchorElement>('a[href]')
  if (!anchor) return
  if (anchor.target && anchor.target !== '_self') return
  if (anchor.hasAttribute('download') || anchor.dataset.external === 'true') return

  const destination = new URL(anchor.href, window.location.href)
  if (destination.origin !== window.location.origin) return

  event.preventDefault()

  if (
    destination.pathname === window.location.pathname &&
    destination.search === window.location.search &&
    destination.hash
  ) {
    const targetElement = document.getElementById(
      decodeURIComponent(destination.hash.slice(1)),
    )
    targetElement?.scrollIntoView()
    targetElement?.focus({ preventScroll: true })
    return
  }

  const focus = anchor.id ? { id: anchor.id } : null
  snapshotCurrentPage({ focus })
  navigateTo(destination.href, 'push')
}

function handlePopState(): void {
  if (!initialized) return

  const from = currentRouteValue
  const priorKey = currentState?.key

  snapshotCurrentPage({ writeHistory: false })

  const stateInHistory = history.state as unknown
  const targetState = isAppHistoryState(stateInHistory) ? stateInHistory : null
  const priorIndex = currentState?.index ?? 0
  let targetIndex = targetState?.index ?? Math.max(0, priorIndex - 1)
  let targetPage: PageSnapshot

  if (targetState) {
    targetPage = pageSnapshots.get(targetState.key) ?? targetState.page
    pageSnapshots.set(targetState.key, targetPage)
  } else {
    targetPage = blankPage(currentUrl())
    targetIndex = Math.max(0, targetIndex)
    history.replaceState(makeState(targetPage, targetIndex), '', currentUrl())
    pageSnapshots.set(targetPage.key, targetPage)
  }

  const direction: PopDirection =
    targetIndex < priorIndex
      ? 'back'
      : targetIndex > priorIndex
        ? 'forward'
        : 'unknown'

  currentState = makeState(targetPage, targetIndex)
  if (priorKey && targetPage.key === priorKey) return

  void applyRoute(parseRoute(), 'pop', direction, targetPage, from)
}

export function startNavigation(): void {
  if (initialized) return
  initialized = true

  if ('scrollRestoration' in history) {
    history.scrollRestoration = 'manual'
  }

  const existing = history.state as unknown
  if (isAppHistoryState(existing)) {
    currentState = existing
    pageSnapshots.set(existing.key, existing.page)
  } else {
    const page = blankPage(currentUrl())
    currentState = makeState(page, 0)
    pageSnapshots.set(page.key, page)
    history.replaceState(currentState, '', currentUrl())
  }

  currentRouteValue = parseRoute()
  currentRoute.set(currentRouteValue)
  document.title = currentRouteValue.title

  document.addEventListener('click', handleClick)
  window.addEventListener('popstate', handlePopState)
  window.addEventListener('scroll', scheduleSnapshotPersist, { passive: true })

  const initialRoute = currentRouteValue
  setNavigation('initial', null, initialRoute, 'unknown', false)
  void (async () => {
    await tick()
    await nextPaint()
    cancelScrollRestore()
    focusPageHeading()
  })()
}
