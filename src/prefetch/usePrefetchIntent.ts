import {
  onBeforeUnmount,
  shallowRef,
  watch,
  type Ref,
} from 'vue'

type IntentReason = 'visibility' | 'hover' | 'focus'
type Timer = ReturnType<typeof setTimeout>

interface IntentScheduler {
  prefetch(key: string, owner: string | symbol): void
  releaseOwner(owner: string | symbol): void
}

export interface PrefetchIntentOptions {
  key: () => string
  scheduler: IntentScheduler
  canPrefetch: () => boolean
  visibilityThreshold?: number
  visibilityDelayMs?: number
  hoverDelayMs?: number
  focusDelayMs?: number
}

export function usePrefetchIntent(options: PrefetchIntentOptions) {
  const target = shallowRef<HTMLElement | null>(null)
  const active = new Set<IntentReason>()
  const timers = new Map<IntentReason, Timer>()
  const owner = Symbol('prefetch-owner')
  let observer: IntersectionObserver | undefined

  const thresholds = {
    visibility: options.visibilityDelayMs ?? 360,
    hover: options.hoverDelayMs ?? 240,
    focus: options.focusDelayMs ?? 160,
  }

  function clearTimers(): void {
    for (const timer of timers.values()) clearTimeout(timer)
    timers.clear()
  }

  function requestPrefetch(): void {
    if (!options.canPrefetch()) return
    clearTimers()
    options.scheduler.prefetch(options.key(), owner)
  }

  function arm(reason: IntentReason): void {
    if (active.has(reason)) return
    active.add(reason)
    if (!options.canPrefetch() || timers.has(reason)) return

    const timer = setTimeout(() => {
      timers.delete(reason)
      if (active.has(reason)) requestPrefetch()
    }, thresholds[reason])
    timers.set(reason, timer)
  }

  function disarm(reason: IntentReason): void {
    active.delete(reason)
    const timer = timers.get(reason)
    if (timer) clearTimeout(timer)
    timers.delete(reason)
    if (active.size === 0) options.scheduler.releaseOwner(owner)
  }

  function onPointerEnter(): void {
    arm('hover')
  }

  function onPointerLeave(): void {
    disarm('hover')
  }

  function onFocus(): void {
    arm('focus')
  }

  function onBlur(): void {
    disarm('focus')
  }

  function disconnectObserver(): void {
    observer?.disconnect()
    observer = undefined
  }

  function attach(element: HTMLElement | null): void {
    disconnectObserver()
    if (!element || typeof IntersectionObserver === 'undefined') return
    observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[entries.length - 1]
        if (
          entry?.isIntersecting &&
          entry.intersectionRatio >= (options.visibilityThreshold ?? 0.55)
        ) {
          arm('visibility')
        } else {
          disarm('visibility')
        }
      },
      { threshold: [0, options.visibilityThreshold ?? 0.55] },
    )
    observer.observe(element)
  }

  watch(target, attach)
  watch(
    options.canPrefetch,
    (allowed) => {
      if (!allowed) {
        clearTimers()
        options.scheduler.releaseOwner(owner)
        return
      }
      if (active.size > 0) requestPrefetch()
    },
    { flush: 'sync' },
  )

  onBeforeUnmount(() => {
    clearTimers()
    disconnectObserver()
    active.clear()
    options.scheduler.releaseOwner(owner)
  })

  return {
    target,
    onPointerEnter,
    onPointerLeave,
    onFocus,
    onBlur,
  }
}
