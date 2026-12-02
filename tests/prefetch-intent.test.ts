import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import { usePrefetchIntent } from '../src/prefetch/usePrefetchIntent'

type IntentApi = ReturnType<typeof usePrefetchIntent>
const openWrappers: VueWrapper[] = []

class FakeIntersectionObserver {
  static instances: FakeIntersectionObserver[] = []
  private readonly callback: IntersectionObserverCallback
  private element: Element | null = null

  constructor(callback: IntersectionObserverCallback) {
    this.callback = callback
    FakeIntersectionObserver.instances.push(this)
  }

  observe(element: Element): void {
    this.element = element
  }

  unobserve(): void {}
  disconnect(): void {}
  takeRecords(): IntersectionObserverEntry[] {
    return []
  }

  trigger(isIntersecting: boolean, intersectionRatio: number): void {
    if (!this.element) return
    this.callback(
      [
        {
          isIntersecting,
          intersectionRatio,
          target: this.element,
        } as IntersectionObserverEntry,
      ],
      this as unknown as IntersectionObserver,
    )
  }
}

interface Harness {
  api: IntentApi
  wrapper: VueWrapper
  canPrefetch: ReturnType<typeof ref<boolean>>
  prefetch: ReturnType<typeof vi.fn>
  releaseOwner: ReturnType<typeof vi.fn>
}

function createHarness(key = '/resource/one'): Harness {
  const canPrefetch = ref(true)
  const prefetch = vi.fn()
  const releaseOwner = vi.fn()
  let api!: IntentApi

  const HarnessComponent = defineComponent({
    setup() {
      api = usePrefetchIntent({
        key: () => key,
        scheduler: { prefetch, releaseOwner },
        canPrefetch: () => canPrefetch.value,
        hoverDelayMs: 240,
        focusDelayMs: 180,
        visibilityDelayMs: 380,
      })
      return {}
    },
    render() {
      return h(
        'div',
        {
          tabindex: 0,
          onPointerenter: api.onPointerEnter,
          onPointerleave: api.onPointerLeave,
          onFocus: api.onFocus,
          onBlur: api.onBlur,
        },
        'target',
      )
    },
  })

  const wrapper = mount(HarnessComponent, { attachTo: document.body })
  openWrappers.push(wrapper)
  api.target.value = wrapper.element as HTMLElement
  return { api, wrapper, canPrefetch, prefetch, releaseOwner }
}

async function settle(wrapper: VueWrapper): Promise<void> {
  await nextTick()
  await wrapper.vm.$nextTick()
}

describe('usePrefetchIntent', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    FakeIntersectionObserver.instances = []
    vi.stubGlobal('IntersectionObserver', FakeIntersectionObserver)
  })

  afterEach(() => {
    for (const wrapper of openWrappers.splice(0)) wrapper.unmount()
    vi.runOnlyPendingTimers()
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('requires a stable hover before prefetching', async () => {
    const harness = createHarness()
    await harness.wrapper.trigger('pointerenter')
    vi.advanceTimersByTime(220)
    harness.wrapper.trigger('pointerleave')
    vi.advanceTimersByTime(40)

    expect(harness.prefetch).not.toHaveBeenCalled()
    expect(harness.releaseOwner).toHaveBeenCalled()

    await harness.wrapper.trigger('pointerenter')
    vi.advanceTimersByTime(250)
    expect(harness.prefetch).toHaveBeenCalledTimes(1)
  })

  it('prefetches after a held keyboard focus', async () => {
    const harness = createHarness()
    await harness.wrapper.trigger('focus')
    vi.advanceTimersByTime(170)
    expect(harness.prefetch).not.toHaveBeenCalled()

    vi.advanceTimersByTime(20)
    expect(harness.prefetch).toHaveBeenCalledTimes(1)
  })

  it('requires sufficient visibility and cancels a short pass', async () => {
    const harness = createHarness()
    await settle(harness.wrapper)
    const observer = FakeIntersectionObserver.instances.at(-1)!

    observer.trigger(true, 0.4)
    vi.advanceTimersByTime(400)
    expect(harness.prefetch).not.toHaveBeenCalled()

    observer.trigger(true, 0.8)
    vi.advanceTimersByTime(370)
    expect(harness.prefetch).not.toHaveBeenCalled()

    vi.advanceTimersByTime(20)
    expect(harness.prefetch).toHaveBeenCalledTimes(1)
  })

  it('keeps only the stable target during a fast multi-card scan', async () => {
    const cards = [
      createHarness('/resource/a'),
      createHarness('/resource/b'),
      createHarness('/resource/c'),
    ]

    for (const card of cards) await card.wrapper.trigger('pointerenter')
    vi.advanceTimersByTime(200)
    await cards[0]!.wrapper.trigger('pointerleave')
    await cards[1]!.wrapper.trigger('pointerleave')
    vi.advanceTimersByTime(39)

    expect(cards.reduce((count, card) => count + card.prefetch.mock.calls.length, 0)).toBe(0)

    vi.advanceTimersByTime(1)
    const totalCalls = cards.reduce(
      (count, card) => count + card.prefetch.mock.calls.length,
      0,
    )
    expect(totalCalls).toBe(1)
    expect(cards[2]!.prefetch).toHaveBeenCalledTimes(1)
  })

  it('does not start an intent timer while the network policy blocks', async () => {
    const harness = createHarness()
    harness.canPrefetch.value = false
    await settle(harness.wrapper)

    await harness.wrapper.trigger('pointerenter')
    vi.advanceTimersByTime(400)
    expect(harness.prefetch).not.toHaveBeenCalled()

    harness.canPrefetch.value = true
    await settle(harness.wrapper)
    expect(harness.prefetch).toHaveBeenCalledTimes(1)
  })

  it('releases its owner when unmounted', () => {
    const harness = createHarness()
    harness.wrapper.unmount()
    openWrappers.splice(openWrappers.indexOf(harness.wrapper), 1)
    expect(harness.releaseOwner).toHaveBeenCalledTimes(1)
  })
})
