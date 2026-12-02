import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import PrefetchCard from '../src/components/PrefetchCard.vue'
import { resources } from '../src/data/resources'
import { snapshots, type ResourceDetail } from '../src/prefetch/runtime'

const resource = resources[0]!

class NoopIntersectionObserver {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
  takeRecords(): IntersectionObserverEntry[] {
    return []
  }
}

describe('PrefetchCard cancellation rendering', () => {
  beforeEach(() => {
    snapshots.clear()
    vi.stubGlobal('IntersectionObserver', NoopIntersectionObserver)
  })

  afterEach(() => {
    snapshots.clear()
    vi.unstubAllGlobals()
  })

  it('shows a spinner only while loading', async () => {
    const wrapper = mount(PrefetchCard, { props: { item: resource } })
    snapshots.set(resource.key, {
      key: resource.key,
      status: 'loading',
      data: undefined,
      error: undefined,
    })
    await nextTick()

    expect(wrapper.attributes('data-status')).toBe('loading')
    expect(wrapper.find('.spinner').exists()).toBe(true)
    expect(wrapper.find('.payload-loading').exists()).toBe(true)
    wrapper.unmount()
  })

  it('returns to idle without an error placeholder after cancellation', async () => {
    const wrapper = mount(PrefetchCard, { props: { item: resource } })
    snapshots.set(resource.key, {
      key: resource.key,
      status: 'loading',
      data: undefined,
      error: undefined,
    })
    await nextTick()
    expect(wrapper.find('.spinner').exists()).toBe(true)

    snapshots.set(resource.key, {
      key: resource.key,
      status: 'cancelled',
      data: undefined,
      error: undefined,
    })
    await nextTick()

    expect(wrapper.attributes('data-status')).toBe('cancelled')
    expect(wrapper.find('.spinner').exists()).toBe(false)
    expect(wrapper.find('.payload-failed').exists()).toBe(false)
    expect(wrapper.find('.payload-idle').exists()).toBe(true)
    expect(wrapper.find('.status-pill').text()).toContain('待命')
    wrapper.unmount()
  })

  it('reveals prefetched detail when ready', async () => {
    const detail: ResourceDetail = {
      id: resource.id,
      title: resource.title,
      category: resource.category,
      latitude: '62.10° N',
      longitude: '7.20° E',
      body: 'Prefetched body',
      facts: ['Fact from the cached payload'],
    }
    const wrapper = mount(PrefetchCard, { props: { item: resource } })
    snapshots.set(resource.key, {
      key: resource.key,
      status: 'ready',
      data: detail,
      error: undefined,
    })
    await nextTick()

    expect(wrapper.attributes('data-status')).toBe('ready')
    expect(wrapper.find('.payload-ready').text()).toContain(
      'Fact from the cached payload',
    )
    expect(wrapper.find('.spinner').exists()).toBe(false)
    wrapper.unmount()
  })

  it('shows a retry hint for a real request failure', async () => {
    const wrapper = mount(PrefetchCard, { props: { item: resource } })
    snapshots.set(resource.key, {
      key: resource.key,
      status: 'failed',
      data: undefined,
      error: new Error('network failure'),
    })
    await nextTick()

    expect(wrapper.find('.payload-failed').exists()).toBe(true)
    expect(wrapper.find('.spinner').exists()).toBe(false)
    wrapper.unmount()
  })
})
