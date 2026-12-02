import { reactive, readonly } from 'vue'
import type { NetworkTier } from './types'

export interface NetworkProfile {
  tier: NetworkTier
  label: string
  /** 模拟的单次请求额外延迟（ms），仅用于本地演示 */
  latencyMs: number
  /** 模拟的失败率 0~1，仅用于本地演示重试 */
  failureRate: number
}

export const NETWORK_PROFILES: readonly NetworkProfile[] = [
  { tier: 'offline', label: '离线', latencyMs: 0, failureRate: 1 },
  { tier: 'slow-2g', label: 'Slow 2G', latencyMs: 1800, failureRate: 0.35 },
  { tier: '2g', label: '2G', latencyMs: 900, failureRate: 0.2 },
  { tier: '3g', label: '3G', latencyMs: 350, failureRate: 0.08 },
  { tier: '4g', label: '4G', latencyMs: 120, failureRate: 0 },
  { tier: 'wifi', label: 'Wi-Fi', latencyMs: 30, failureRate: 0 },
]

interface NetworkState {
  profile: NetworkProfile
}

const state = reactive<NetworkState>({
  profile: NETWORK_PROFILES[NETWORK_PROFILES.length - 1],
})

export function useNetwork() {
  return {
    state: readonly(state),
    setTier(tier: NetworkTier) {
      const profile = NETWORK_PROFILES.find((p) => p.tier === tier)
      if (profile) state.profile = profile
    },
  }
}

/** 当前网络档位（响应式） */
export function currentTier(): NetworkTier {
  return state.profile.tier
}

/** 当前模拟配置（内部使用） */
export function currentProfile(): NetworkProfile {
  return state.profile
}
