import type { AnchorSnapshot, FocusSnapshot, PageSnapshot } from './types'

interface RestoreOptions {
  timeoutMs?: number
}

interface ActiveRestore {
  cancel: () => void
}

let activeRestore: ActiveRestore | null = null

export function captureScrollAnchor(): AnchorSnapshot | null {
  const anchors = Array.from(
    document.querySelectorAll<HTMLElement>('[data-scroll-anchor][id]'),
  )

  const visible = anchors
    .map((element) => ({
      element,
      rect: element.getBoundingClientRect(),
    }))
    .filter(({ rect }) => rect.bottom > 0 && rect.top < window.innerHeight)
    .sort((a, b) => a.rect.top - b.rect.top)

  const chosen = visible[0]
  if (!chosen) return null

  return {
    id: chosen.element.id,
    top: Math.round(chosen.rect.top * 100) / 100,
  }
}

export function captureFocus(): FocusSnapshot | null {
  const active = document.activeElement
  if (!(active instanceof HTMLElement) || !active.id) return null
  if (active === document.body) return null

  return { id: active.id }
}

export function focusPageHeading(): void {
  const heading = document.querySelector<HTMLElement>('[data-page-heading]')
  if (!heading) return

  if (!heading.hasAttribute('tabindex')) {
    heading.setAttribute('tabindex', '-1')
  }
  heading.focus({ preventScroll: true })
}

export function focusSavedElement(focus: FocusSnapshot | null): boolean {
  if (!focus) return false

  const element = document.getElementById(focus.id)
  if (!(element instanceof HTMLElement)) return false

  element.focus({ preventScroll: true })
  return document.activeElement === element
}

function findAnchor(id: string): HTMLElement | null {
  const element = document.getElementById(id)
  return element?.hasAttribute('data-scroll-anchor') ? element : null
}

function waitForAnchor(id: string, timeoutMs: number): Promise<HTMLElement | null> {
  const existing = findAnchor(id)
  if (existing) return Promise.resolve(existing)

  return new Promise((resolve) => {
    let finished = false
    const finish = (element: HTMLElement | null) => {
      if (finished) return
      finished = true
      window.clearTimeout(timer)
      observer.disconnect()
      resolve(element)
    }

    const observer = new MutationObserver(() => {
      const anchor = findAnchor(id)
      if (anchor) finish(anchor)
    })

    const timer = window.setTimeout(() => finish(findAnchor(id)), timeoutMs)

    observer.observe(document.body, {
      childList: true,
      subtree: true,
    })
  })
}

function scrollToAnchor(anchor: AnchorSnapshot): void {
  const element = findAnchor(anchor.id)
  if (!element) return

  const drift = element.getBoundingClientRect().top - anchor.top
  if (Math.abs(drift) >= 0.5) {
    window.scrollBy({ left: 0, top: drift, behavior: 'instant' })
  }
}

export function cancelScrollRestore(): void {
  activeRestore?.cancel()
  activeRestore = null
}

export async function restoreScrollPosition(
  snapshot: Pick<PageSnapshot, 'scrollX' | 'scrollY' | 'anchor'>,
  options: RestoreOptions = {},
): Promise<void> {
  cancelScrollRestore()

  const timeoutMs = options.timeoutMs ?? 5_500
  let stopped = false
  let frame = 0
  let settleTimer = 0

  const cleanup = () => {
    if (stopped) return
    stopped = true
    window.cancelAnimationFrame(frame)
    window.clearTimeout(settleTimer)
    window.removeEventListener('wheel', stopForUserIntent)
    window.removeEventListener('touchstart', stopForUserIntent)
    window.removeEventListener('keydown', stopForUserIntent)
    activeRestore = null
  }

  const stopForUserIntent = () => cleanup()
  activeRestore = { cancel: cleanup }

  window.addEventListener('wheel', stopForUserIntent, { passive: true })
  window.addEventListener('touchstart', stopForUserIntent, { passive: true })
  window.addEventListener('keydown', stopForUserIntent)

  const startWithPosition = () => {
    if (stopped) return
    window.scrollTo({
      left: snapshot.scrollX,
      top: snapshot.scrollY,
      behavior: 'instant',
    })
  }

  if (!snapshot.anchor) {
    startWithPosition()
    cleanup()
    return
  }

  const anchor = await waitForAnchor(snapshot.anchor.id, timeoutMs)
  if (stopped) return

  if (!anchor) {
    startWithPosition()
    cleanup()
    return
  }

  scrollToAnchor(snapshot.anchor)

  const startedAt = performance.now()
  const keepAnchored = (now: number) => {
    if (stopped) return
    scrollToAnchor(snapshot.anchor!)

    if (now - startedAt < timeoutMs) {
      frame = window.requestAnimationFrame(keepAnchored)
    } else {
      cleanup()
    }
  }

  frame = window.requestAnimationFrame(keepAnchored)

  settleTimer = window.setTimeout(() => {
    if (stopped) return
    scrollToAnchor(snapshot.anchor!)
    cleanup()
  }, timeoutMs)
}
