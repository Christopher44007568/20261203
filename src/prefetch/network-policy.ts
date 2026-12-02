export type EffectiveConnectionType = 'slow-2g' | '2g' | '3g' | '4g' | '5g' | 'unknown'

export interface NetworkSnapshot {
  online: boolean
  saveData: boolean
  effectiveType: EffectiveConnectionType
  downlinkMbps: number | null
}

export type NetworkBlockReason =
  | 'offline'
  | 'save-data'
  | 'constrained-network'
  | null

export interface NetworkPolicy {
  blockSaveData: boolean
  minimumDownlinkMbps: number
  allowedEffectiveTypes: readonly EffectiveConnectionType[]
}

export interface NetworkDecision {
  allowed: boolean
  reason: NetworkBlockReason
}

interface ConnectionLike {
  saveData?: boolean
  effectiveType?: string
  downlink?: number
}

interface NavigatorLike {
  onLine?: boolean
  connection?: ConnectionLike
}

export const DEFAULT_NETWORK_POLICY: NetworkPolicy = {
  blockSaveData: true,
  minimumDownlinkMbps: 1,
  allowedEffectiveTypes: ['4g', '5g', 'unknown'],
}

const effectiveTypes = new Set<EffectiveConnectionType>([
  'slow-2g',
  '2g',
  '3g',
  '4g',
  '5g',
  'unknown',
])

function normalizeEffectiveType(value: string | undefined): EffectiveConnectionType {
  return value && effectiveTypes.has(value as EffectiveConnectionType)
    ? (value as EffectiveConnectionType)
    : 'unknown'
}

export function readNetworkSnapshot(
  source: NavigatorLike = (globalThis.navigator ?? {}) as NavigatorLike,
): NetworkSnapshot {
  const connection = source.connection
  return {
    online: source.onLine !== false,
    saveData: connection?.saveData === true,
    effectiveType: normalizeEffectiveType(connection?.effectiveType),
    downlinkMbps:
      typeof connection?.downlink === 'number'
        ? connection.downlink
        : null,
  }
}

export function decideNetworkPrefetch(
  network: NetworkSnapshot,
  policy: NetworkPolicy = DEFAULT_NETWORK_POLICY,
): NetworkDecision {
  if (!network.online) {
    return { allowed: false, reason: 'offline' }
  }
  if (policy.blockSaveData && network.saveData) {
    return { allowed: false, reason: 'save-data' }
  }

  const isConstrainedType = !policy.allowedEffectiveTypes.includes(
    network.effectiveType,
  )
  const isSlowDownlink =
    network.downlinkMbps !== null &&
    network.downlinkMbps < policy.minimumDownlinkMbps

  if (isConstrainedType || isSlowDownlink) {
    return { allowed: false, reason: 'constrained-network' }
  }
  return { allowed: true, reason: null }
}
