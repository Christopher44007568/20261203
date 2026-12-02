import {
  DEFAULT_NETWORK_POLICY,
  decideNetworkPrefetch,
  readNetworkSnapshot,
  type NetworkDecision,
  type NetworkPolicy,
  type NetworkSnapshot,
} from './network-policy'

export type PrefetchStatus = 'loading' | 'ready' | 'failed' | 'cancelled'

export interface PrefetchSnapshot<T = unknown> {
  key: string
  status: PrefetchStatus
  data: T | undefined
  error: unknown
}

export interface PrefetchSchedulerOptions<T> {
  fetcher: (key: string, signal: AbortSignal) => Promise<T>
  networkPolicy?: NetworkPolicy
  initialNetwork?: NetworkSnapshot
  onMutation?: (snapshot: PrefetchSnapshot<T>) => void
}

type Owner = string | symbol

interface Entry<T> {
  key: string
  status: PrefetchStatus
  data?: T
  error?: unknown
  controller?: AbortController
  owners: Set<Owner>
  requestId: number
}

function isAbortError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'name' in error &&
    (error as { name?: unknown }).name === 'AbortError'
  )
}

export class PrefetchScheduler<T> {
  private readonly fetcher: PrefetchSchedulerOptions<T>['fetcher']
  private readonly networkPolicy: NetworkPolicy
  private readonly onMutation?: PrefetchSchedulerOptions<T>['onMutation']
  private readonly entries = new Map<string, Entry<T>>()
  private network: NetworkSnapshot
  private nextRequestId = 0
  private totalRequests = 0

  constructor(options: PrefetchSchedulerOptions<T>) {
    this.fetcher = options.fetcher
    this.networkPolicy = options.networkPolicy ?? DEFAULT_NETWORK_POLICY
    this.network = options.initialNetwork ?? readNetworkSnapshot()
    this.onMutation = options.onMutation
  }

  get networkDecision(): NetworkDecision {
    return decideNetworkPrefetch(this.network, this.networkPolicy)
  }

  get requestCount(): number {
    return this.totalRequests
  }

  get activeRequestCount(): number {
    let count = 0
    for (const entry of this.entries.values()) {
      if (entry.status === 'loading') count += 1
    }
    return count
  }

  setNetwork(network: NetworkSnapshot): void {
    this.network = network
    if (this.networkDecision.allowed) return
    this.cancelLoading('cancelled')
  }

  getSnapshot(key: string): PrefetchSnapshot<T> | undefined {
    const entry = this.entries.get(key)
    return entry ? this.toSnapshot(entry) : undefined
  }

  prefetch(key: string, owner: Owner): void {
    if (!this.networkDecision.allowed) return

    const existing = this.entries.get(key)
    if (existing?.status === 'ready') {
      existing.owners.add(owner)
      return
    }
    if (existing?.status === 'loading') {
      existing.owners.add(owner)
      return
    }

    const entry: Entry<T> =
      existing ??
      {
        key,
        status: 'loading',
        owners: new Set<Owner>(),
        requestId: 0,
      }
    entry.status = 'loading'
    entry.data = undefined
    entry.error = undefined
    entry.owners.add(owner)
    entry.requestId = ++this.nextRequestId
    this.totalRequests += 1
    this.entries.set(key, entry)
    this.start(entry)
    this.notify(entry)
  }

  release(key: string, owner: Owner): void {
    const entry = this.entries.get(key)
    if (!entry) return
    entry.owners.delete(owner)
    if (entry.status === 'loading' && entry.owners.size === 0) {
      this.cancelEntry(entry, 'cancelled')
    }
  }

  releaseOwner(owner: Owner): void {
    for (const entry of [...this.entries.values()]) {
      this.release(entry.key, owner)
    }
  }

  reset(key: string): void {
    const entry = this.entries.get(key)
    if (!entry) return
    if (entry.status === 'loading') this.cancelEntry(entry, 'cancelled')
    this.entries.delete(key)
    this.notifySnapshot({
      key,
      status: 'cancelled',
      data: undefined,
      error: undefined,
    })
  }

  private start(entry: Entry<T>): void {
    const controller = new AbortController()
    const requestId = entry.requestId
    entry.controller = controller

    void this.fetcher(entry.key, controller.signal)
      .then((data) => {
        if (!this.isCurrent(entry, requestId)) return
        entry.status = 'ready'
        entry.data = data
        entry.error = undefined
        entry.controller = undefined
        this.notify(entry)
      })
      .catch((error: unknown) => {
        if (!this.isCurrent(entry, requestId)) return
        entry.status =
          controller.signal.aborted || isAbortError(error)
            ? 'cancelled'
            : 'failed'
        entry.data = undefined
        entry.error = entry.status === 'failed' ? error : undefined
        entry.controller = undefined
        this.notify(entry)
      })
  }

  private isCurrent(entry: Entry<T>, requestId: number): boolean {
    return (
      this.entries.get(entry.key) === entry &&
      entry.requestId === requestId &&
      entry.status === 'loading'
    )
  }

  private cancelEntry(entry: Entry<T>, status: 'cancelled'): void {
    entry.requestId += 1
    entry.controller?.abort()
    entry.controller = undefined
    entry.status = status
    entry.data = undefined
    entry.error = undefined
    this.notify(entry)
  }

  private cancelLoading(status: 'cancelled'): void {
    for (const entry of this.entries.values()) {
      if (entry.status === 'loading') this.cancelEntry(entry, status)
    }
  }

  private toSnapshot(entry: Entry<T>): PrefetchSnapshot<T> {
    return {
      key: entry.key,
      status: entry.status,
      data: entry.data,
      error: entry.error,
    }
  }

  private notify(entry: Entry<T>): void {
    this.notifySnapshot(this.toSnapshot(entry))
  }

  private notifySnapshot(snapshot: PrefetchSnapshot<T>): void {
    this.onMutation?.(snapshot)
  }
}
