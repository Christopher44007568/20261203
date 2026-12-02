import { computed, shallowReactive, shallowRef } from 'vue'
import {
  decideNetworkPrefetch,
  readNetworkSnapshot,
  type NetworkSnapshot,
} from './network-policy'
import {
  PrefetchScheduler,
  type PrefetchSnapshot,
} from './scheduler'

export interface ResourceDetail {
  id: string
  title: string
  category: string
  latitude: string
  longitude: string
  body: string
  facts: string[]
}

export type NetworkMode = 'auto' | 'save-data' | 'slow-3g' | 'offline'

export interface PrefetchLogEntry {
  id: number
  key: string
  status: PrefetchSnapshot<ResourceDetail>['status']
  time: string
}

function waitForAbort(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new DOMException('Request cancelled', 'AbortError'))
      return
    }
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort)
      resolve()
    }, ms)
    function onAbort(): void {
      clearTimeout(timer)
      reject(new DOMException('Request cancelled', 'AbortError'))
    }
    signal.addEventListener('abort', onAbort, { once: true })
  })
}

async function fetchResource(
  key: string,
  signal: AbortSignal,
): Promise<ResourceDetail> {
  await waitForAbort(420, signal)
  const response = await fetch(key, {
    signal,
    headers: { Accept: 'application/json' },
  })
  if (!response.ok) {
    throw new Error(`Prefetch failed (${response.status})`)
  }
  return (await response.json()) as ResourceDetail
}

export const snapshots = shallowReactive(
  new Map<string, PrefetchSnapshot<ResourceDetail>>(),
)
export const prefetchLog = shallowReactive<PrefetchLogEntry[]>([])
let logSequence = 0

export const scheduler = new PrefetchScheduler<ResourceDetail>({
  fetcher: fetchResource,
  onMutation(snapshot) {
    snapshots.set(snapshot.key, snapshot)
    prefetchLog.unshift({
      id: ++logSequence,
      key: snapshot.key,
      status: snapshot.status,
      time: new Date().toLocaleTimeString('zh-CN', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }),
    })
    if (prefetchLog.length > 10) prefetchLog.length = 10
  },
})

export const networkSnapshot = shallowRef<NetworkSnapshot>(readNetworkSnapshot())
export const networkMode = shallowRef<NetworkMode>('auto')
export const networkDecision = computed(() =>
  decideNetworkPrefetch(networkSnapshot.value),
)

function applyNetwork(network: NetworkSnapshot, mode: NetworkMode): void {
  networkMode.value = mode
  networkSnapshot.value = network
  scheduler.setNetwork(network)
}

function refreshAutoNetwork(): void {
  if (networkMode.value === 'auto') {
    applyNetwork(readNetworkSnapshot(), 'auto')
  }
}

export function setNetworkMode(mode: NetworkMode): void {
  const base = readNetworkSnapshot()
  if (mode === 'auto') {
    applyNetwork(base, mode)
    return
  }
  if (mode === 'save-data') {
    applyNetwork(
      { ...base, online: true, saveData: true, effectiveType: '4g' },
      mode,
    )
    return
  }
  if (mode === 'slow-3g') {
    applyNetwork(
      { ...base, online: true, saveData: false, effectiveType: '3g', downlinkMbps: 0.8 },
      mode,
    )
    return
  }
  applyNetwork(
    { ...base, online: false, saveData: false, effectiveType: 'unknown' },
    mode,
  )
}

export function startNetworkMonitoring(): () => void {
  const connection = (
    navigator as Navigator & {
      connection?: EventTarget & { saveData?: boolean; effectiveType?: string }
    }
  ).connection
  const onConnectivityChange = (): void => refreshAutoNetwork()

  window.addEventListener('online', onConnectivityChange)
  window.addEventListener('offline', onConnectivityChange)
  connection?.addEventListener('change', onConnectivityChange)
  applyNetwork(readNetworkSnapshot(), 'auto')

  return () => {
    window.removeEventListener('online', onConnectivityChange)
    window.removeEventListener('offline', onConnectivityChange)
    connection?.removeEventListener('change', onConnectivityChange)
  }
}
