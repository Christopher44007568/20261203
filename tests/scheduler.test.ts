import { describe, expect, it, vi } from 'vitest'
import type { NetworkSnapshot } from '../src/prefetch/network-policy'
import {
  PrefetchScheduler,
  type PrefetchSnapshot,
} from '../src/prefetch/scheduler'

const onlineNetwork: NetworkSnapshot = {
  online: true,
  saveData: false,
  effectiveType: '4g',
  downlinkMbps: 10,
}

interface Deferred<T> {
  promise: Promise<T>
  resolve: (value: T) => void
  reject: (reason?: unknown) => void
}

function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

function createHarness() {
  const requests: {
    key: string
    signal: AbortSignal
    deferred: Deferred<string>
  }[] = []
  const mutations: PrefetchSnapshot<string>[] = []
  const scheduler = new PrefetchScheduler<string>({
    initialNetwork: onlineNetwork,
    fetcher(key, signal) {
      const pending = deferred<string>()
      requests.push({ key, signal, deferred: pending })
      return pending.promise
    },
    onMutation: (snapshot) => mutations.push(snapshot),
  })
  return { scheduler, requests, mutations }
}

async function flushPromises(): Promise<void> {
  await Promise.resolve()
  await Promise.resolve()
}

describe('PrefetchScheduler', () => {
  it('does not request in Save Data mode', () => {
    const harness = createHarness()
    harness.scheduler.setNetwork({ ...onlineNetwork, saveData: true })

    harness.scheduler.prefetch('/resource/a', 'owner-a')

    expect(harness.scheduler.networkDecision.reason).toBe('save-data')
    expect(harness.requests).toHaveLength(0)
    expect(harness.scheduler.getSnapshot('/resource/a')).toBeUndefined()
  })

  it('deduplicates owners and successful keys', async () => {
    const harness = createHarness()
    harness.scheduler.prefetch('/resource/a', 'owner-a')
    harness.scheduler.prefetch('/resource/a', 'owner-b')

    expect(harness.requests).toHaveLength(1)
    harness.requests[0]!.deferred.resolve('payload')
    await flushPromises()

    expect(harness.scheduler.getSnapshot('/resource/a')).toMatchObject({
      status: 'ready',
      data: 'payload',
    })

    harness.scheduler.prefetch('/resource/a', 'owner-c')
    expect(harness.requests).toHaveLength(1)
  })

  it('aborts only after the last owner releases', () => {
    const harness = createHarness()
    harness.scheduler.prefetch('/resource/a', 'owner-a')
    harness.scheduler.prefetch('/resource/a', 'owner-b')
    const request = harness.requests[0]!

    harness.scheduler.release('/resource/a', 'owner-a')
    expect(request.signal.aborted).toBe(false)
    expect(harness.scheduler.getSnapshot('/resource/a')?.status).toBe('loading')

    harness.scheduler.release('/resource/a', 'owner-b')
    expect(request.signal.aborted).toBe(true)
    expect(harness.scheduler.getSnapshot('/resource/a')).toMatchObject({
      status: 'cancelled',
      error: undefined,
    })
  })

  it('keeps cancelled state when a late response arrives', async () => {
    const harness = createHarness()
    harness.scheduler.prefetch('/resource/a', 'owner-a')
    harness.scheduler.release('/resource/a', 'owner-a')
    expect(harness.scheduler.getSnapshot('/resource/a')?.status).toBe('cancelled')

    harness.requests[0]!.deferred.resolve('late payload')
    await flushPromises()

    expect(harness.scheduler.getSnapshot('/resource/a')).toEqual({
      key: '/resource/a',
      status: 'cancelled',
      data: undefined,
      error: undefined,
    })
  })

  it('cancels loading entries when the network becomes constrained', () => {
    const harness = createHarness()
    harness.scheduler.prefetch('/resource/a', 'owner-a')
    expect(harness.scheduler.getSnapshot('/resource/a')?.status).toBe('loading')

    harness.scheduler.setNetwork({ ...onlineNetwork, effectiveType: '3g' })

    const snapshot = harness.scheduler.getSnapshot('/resource/a')
    expect(snapshot?.status).toBe('cancelled')
    expect(snapshot?.error).toBeUndefined()
    expect(harness.requests[0]!.signal.aborted).toBe(true)
  })

  it('records genuine failures as failed, not cancelled', async () => {
    const failures: string[] = []
    const scheduler = new PrefetchScheduler<string>({
      initialNetwork: onlineNetwork,
      fetcher: () => Promise.reject(new Error('offline origin')),
      onMutation: (snapshot) => {
        if (snapshot.status === 'failed') failures.push(snapshot.key)
      },
    })

    scheduler.prefetch('/resource/a', 'owner-a')
    await flushPromises()

    expect(failures).toEqual(['/resource/a'])
    expect(scheduler.getSnapshot('/resource/a')?.status).toBe('failed')
  })

  it('does not request while offline, then allows an explicit retry', () => {
    const harness = createHarness()
    harness.scheduler.setNetwork({ ...onlineNetwork, online: false })
    harness.scheduler.prefetch('/resource/a', 'owner-a')
    expect(harness.requests).toHaveLength(0)

    harness.scheduler.setNetwork(onlineNetwork)
    harness.scheduler.prefetch('/resource/a', 'owner-a')
    expect(harness.requests).toHaveLength(1)
  })
})
