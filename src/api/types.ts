/** 本地延迟模拟器的接口类型定义 */

export type ProductCategory = 'all' | 'digital' | 'books' | 'home' | 'fashion'

export interface ProductQueryParams {
  keyword: string
  category: ProductCategory
}

export interface Product {
  id: string
  name: string
  category: Exclude<ProductCategory, 'all'>
  categoryLabel: string
  price: number
  stock: number
  rating: number
}

export interface ProductResult {
  items: Product[]
  total: number
  echo: ProductQueryParams
  serverDelayMs: number
  requestId: string
  servedAt: number
}

export type OrderStatus = 'all' | 'pending' | 'paid' | 'shipped' | 'completed' | 'cancelled'

export interface OrderQueryParams {
  keyword: string
  status: OrderStatus
}

export interface Order {
  id: string
  customer: string
  status: Exclude<OrderStatus, 'all'>
  statusLabel: string
  amount: number
  itemCount: number
  createdAt: string
}

export interface OrderResult {
  items: Order[]
  total: number
  echo: OrderQueryParams
  serverDelayMs: number
  requestId: string
  servedAt: number
}

export type StatsRange = '7d' | '30d' | '90d'

export interface StatsQueryParams {
  range: StatsRange
}

export interface StatsCard {
  key: string
  label: string
  value: string
  delta: number
}

export interface StatsPoint {
  label: string
  value: number
}

export interface StatsResult {
  range: StatsRange
  rangeLabel: string
  cards: StatsCard[]
  series: StatsPoint[]
  maxValue: number
  serverDelayMs: number
  requestId: string
  servedAt: number
}

/** 模拟器延迟档位，用于观察不同网络条件下的竞态 */
export type LatencyProfile = 'fast' | 'normal' | 'slow'

export interface LatencyProfileMeta {
  key: LatencyProfile
  label: string
  minMs: number
  maxMs: number
}

export const LATENCY_PROFILES: LatencyProfileMeta[] = [
  { key: 'fast', label: '极速 0–120ms', minMs: 0, maxMs: 120 },
  { key: 'normal', label: '常规 260–980ms', minMs: 260, maxMs: 980 },
  { key: 'slow', label: '高延迟 900–2400ms', minMs: 900, maxMs: 2400 },
]

/** 模拟接口故障开关：开启后所有请求在延迟后返回 500 风格错误 */
export interface SimulatorControl {
  latencyProfile: LatencyProfile
  faultInjection: boolean
}
