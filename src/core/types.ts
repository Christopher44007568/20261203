export type NetworkTier = 'offline' | 'slow-2g' | '2g' | '3g' | '4g' | 'wifi'

export const NETWORK_TIERS: readonly NetworkTier[] = [
  'offline',
  'slow-2g',
  '2g',
  '3g',
  '4g',
  'wifi',
]

export function tierRank(tier: NetworkTier): number {
  return NETWORK_TIERS.indexOf(tier)
}

export interface ImageCandidate {
  /** 本地资源地址 */
  src: string
  /** 资源固有宽度（px），用于按需挑选 */
  width: number
  /** 资源固有高度（px），用于计算占位宽高比 */
  height: number
  /** 加载该资源所需的最低网络档位，缺省表示任何网络可用 */
  minNetwork?: NetworkTier
}

export interface LoadContext {
  /** 图片在布局中的实际渲染宽度（CSS px） */
  layoutWidth: number
  /** 设备像素比 */
  devicePixelRatio: number
  /** 当前网络档位 */
  network: NetworkTier
}
