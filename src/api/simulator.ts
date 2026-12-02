import {
  LATENCY_PROFILES,
  type LatencyProfile,
  type Order,
  type OrderQueryParams,
  type OrderResult,
  type OrderStatus,
  type Product,
  type ProductCategory,
  type ProductQueryParams,
  type ProductResult,
  type StatsQueryParams,
  type StatsResult,
  type StatsRange,
} from './types'

/**
 * 本地延迟模拟器：
 * - 所有接口都返回 Promise，并支持 AbortSignal 取消（取消时清除定时器并 reject AbortError）。
 * - 延迟由查询参数的稳定哈希决定，因此“先发出的旧条件”可能比“后发出的新条件”更慢，
 *   便于真实复现乱序响应竞态。
 * - 可切换延迟档位与故障注入，用于验证重试路径。
 */

const control = {
  latencyProfile: 'normal' as LatencyProfile,
  faultInjection: false,
}

export function setLatencyProfile(profile: LatencyProfile): void {
  control.latencyProfile = profile
}

export function setFaultInjection(enabled: boolean): void {
  control.faultInjection = enabled
}

export function isFaultInjectionEnabled(): boolean {
  return control.faultInjection
}

export class SimulatedApiError extends Error {
  readonly code = 'SIMULATED_500'
  constructor(message: string) {
    super(message)
    this.name = 'SimulatedApiError'
  }
}

export function isAbortError(error: unknown): boolean {
  if ( (error instanceof DOMException && error.name === 'AbortError')) return true
  return error instanceof Error && error.name === 'AbortError'
}

/** 稳定字符串哈希（FNV-1a 32bit） */
function hashString(input: string): number {
  let hash = 0x811c9dc5
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index)
    hash = Math.imul(hash, 0x01000193)
  }
  return hash >>> 0
}

/** 基于种子的确定性伪随机数 */
function mulberry32(seed: number): () => number {
  let state = seed
  return () => {
    state |= 0
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function resolveDelay(seedKey: string): number {
  const meta = LATENCY_PROFILES.find((item) => item.key === control.latencyProfile) ?? LATENCY_PROFILES[1]
  const span = Math.max(1, meta.maxMs - meta.minMs)
  return meta.minMs + (hashString(seedKey) % span)
}

/** 可被 AbortSignal 取消的延迟等待 */
function waitForLatency(delayMs: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('The operation was aborted', 'AbortError'))
      return
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort)
      resolve()
    }, delayMs)
    const onAbort = (): void => {
      clearTimeout(timer)
      reject(new DOMException('The operation was aborted', 'AbortError'))
    }
    signal?.addEventListener('abort', onAbort, { once: true })
  })
}

function requestId(prefix: string, seedKey: string): string {
  return `${prefix}_${hashString(seedKey).toString(36)}_${Date.now().toString(36)}`
}

async function simulate<T>(
  prefix: string,
  seedKey: string,
  signal: AbortSignal | undefined,
  produce: (delayMs: number, requestId: string) => T,
): Promise<T> {
  const delayMs = resolveDelay(seedKey)
  await waitForLatency(delayMs, signal)
  if (control.faultInjection) {
    throw new SimulatedApiError(`模拟接口故障（${prefix}，延迟 ${delayMs}ms 后返回 500）`)
  }
  return produce(delayMs, requestId(prefix, seedKey))
}

const CATEGORY_LABELS: Record<Exclude<ProductCategory, 'all'>, string> = {
  digital: '数码',
  books: '图书',
  home: '家居',
  fashion: '服饰',
}

const PRODUCT_SEED: Array<{ name: string; category: Exclude<ProductCategory, 'all'>; price: number }> = [
  { name: '极光无线蓝牙耳机 Pro', category: 'digital', price: 899 },
  { name: '云感机械键盘 87 键', category: 'digital', price: 429 },
  { name: '4K 便携显示器 15.6 英寸', category: 'digital', price: 1299 },
  { name: '降噪头戴耳机 Air', category: 'digital', price: 1599 },
  { name: '快充移动电源 20000mAh', category: 'digital', price: 199 },
  { name: '智能手表 GT 心率版', category: 'digital', price: 1199 },
  { name: 'Type-C 扩展坞 11 合 1', category: 'digital', price: 369 },
  { name: '无线静音鼠标', category: 'digital', price: 129 },
  { name: '《异步编程实战》', category: 'books', price: 68 },
  { name: '《Vue 3 设计与实现》', category: 'books', price: 89 },
  { name: '《TypeScript 高级程序设计》', category: 'books', price: 112 },
  { name: '《竞态与并发：前端工程笔记》', category: 'books', price: 76 },
  { name: '科幻小说集：星尘回声', category: 'books', price: 45 },
  { name: '极简手账笔记本 A5', category: 'books', price: 32 },
  { name: '人体工学办公椅', category: 'home', price: 1899 },
  { name: '北欧实木书桌 1.2m', category: 'home', price: 1299 },
  { name: '护眼台灯 国 AA 级', category: 'home', price: 259 },
  { name: '乳胶枕 护颈款', category: 'home', price: 219 },
  { name: '香薰加湿器 静音款', category: 'home', price: 169 },
  { name: '纯棉四件套 1.8m 床', category: 'home', price: 399 },
  { name: '加厚收纳箱 66L 三只装', category: 'home', price: 129 },
  { name: '经典款连帽卫衣', category: 'fashion', price: 259 },
  { name: '直筒牛仔长裤', category: 'fashion', price: 329 },
  { name: '轻量跑步鞋 缓震型', category: 'fashion', price: 499 },
  { name: '帆布通勤托特包', category: 'fashion', price: 159 },
  { name: '羊绒围巾 纯色', category: 'fashion', price: 459 },
  { name: '复古光学眼镜框', category: 'fashion', price: 239 },
]

const PRODUCTS: Product[] = PRODUCT_SEED.map((seed, index) => {
  const random = mulberry32(hashString(`product-${index}`))
  return {
    id: `P${String(1001 + index)}`,
    name: seed.name,
    category: seed.category,
    categoryLabel: CATEGORY_LABELS[seed.category],
    price: seed.price,
    stock: Math.floor(random() * 480) + 12,
    rating: Math.round((3.8 + random() * 1.2) * 10) / 10,
  }
})

export function fetchProducts(
  params: ProductQueryParams,
  signal?: AbortSignal,
): Promise<ProductResult> {
  const keyword = params.keyword.trim().toLowerCase()
  const seedKey = `products|${keyword}|${params.category}|${control.latencyProfile}|${control.faultInjection}`
  return simulate<ProductResult>('products', seedKey, signal, (serverDelayMs, requestId) => {
    const items = PRODUCTS.filter((product) => {
      const matchCategory = params.category === 'all' || product.category === params.category
      const matchKeyword =
        keyword === '' ||
        product.name.toLowerCase().includes(keyword) ||
        product.id.toLowerCase().includes(keyword) ||
        product.categoryLabel.includes(params.keyword.trim())
      return matchCategory && matchKeyword
    })
    return {
      items,
      total: items.length,
      echo: { ...params, keyword: params.keyword },
      serverDelayMs,
      requestId,
      servedAt: Date.now(),
    }
  })
}

const ORDER_STATUS_META: Record<Exclude<OrderStatus, 'all'>, { label: string; weight: number }> = {
  pending: { label: '待付款', weight: 0.18 },
  paid: { label: '待发货', weight: 0.24 },
  shipped: { label: '运输中', weight: 0.22 },
  completed: { label: '已完成', weight: 0.3 },
  cancelled: { label: '已取消', weight: 0.06 },
}

const CUSTOMER_NAMES = ['林晚舟', '陈默', '苏晴', '赵启铭', '何雨桐', '周子昂', '吴佳怡', '郑恺', '王梓萱', '冯远']

function buildOrders(): Order[] {
  const statuses = Object.keys(ORDER_STATUS_META) as Array<Exclude<OrderStatus, 'all'>>
  const orders: Order[] = []
  for (let index = 0; index < 72; index += 1) {
    const random = mulberry32(hashString(`order-${index}`))
    const roll = random()
    let cumulative = 0
    let status: Exclude<OrderStatus, 'all'> = 'completed'
    for (const candidate of statuses) {
      cumulative += ORDER_STATUS_META[candidate].weight
      if (roll <= cumulative) {
        status = candidate
        break
      }
    }
    const dayOffset = Math.floor(random() * 28)
    const created = new Date(Date.now() - dayOffset * 86_400_000 - Math.floor(random() * 86_400_000))
    orders.push({
      id: `SO-2026${String(10000 + index)}`,
      customer: CUSTOMER_NAMES[Math.floor(random() * CUSTOMER_NAMES.length)],
      status,
      statusLabel: ORDER_STATUS_META[status].label,
      amount: Math.round((random() * 4200 + 39) * 100) / 100,
      itemCount: Math.floor(random() * 5) + 1,
      createdAt: created.toISOString().slice(0, 10),
    })
  }
  return orders.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
}

const ORDERS = buildOrders()

export function fetchOrders(
  params: OrderQueryParams,
  signal?: AbortSignal,
): Promise<OrderResult> {
  const keyword = params.keyword.trim().toLowerCase()
  const seedKey = `orders|${keyword}|${params.status}|${control.latencyProfile}|${control.faultInjection}`
  return simulate<OrderResult>('orders', seedKey, signal, (serverDelayMs, requestId) => {
    const items = ORDERS.filter((order) => {
      const matchStatus = params.status === 'all' || order.status === params.status
      const matchKeyword =
        keyword === '' ||
        order.id.toLowerCase().includes(keyword) ||
        order.customer.toLowerCase().includes(keyword) ||
        order.statusLabel.includes(params.keyword.trim())
      return matchStatus && matchKeyword
    })
    return {
      items,
      total: items.length,
      echo: { ...params },
      serverDelayMs,
      requestId,
      servedAt: Date.now(),
    }
  })
}

const RANGE_LABELS: Record<StatsRange, string> = {
  '7d': '近 7 天',
  '30d': '近 30 天',
  '90d': '近 90 天',
}

export function fetchStats(
  params: StatsQueryParams,
  signal?: AbortSignal,
): Promise<StatsResult> {
  const seedKey = `stats|${params.range}|${control.latencyProfile}|${control.faultInjection}`
  return simulate<StatsResult>('stats', seedKey, signal, (serverDelayMs, requestId) => {
    const days = params.range === '7d' ? 7 : params.range === '30d' ? 30 : 90
    const random = mulberry32(hashString(`stats-${params.range}`))
    const series = Array.from({ length: days }, (_, index) => {
      const wave = Math.sin(index / (days / 6)) * 0.22 + 0.72
      const weekendBoost = index % 7 >= 5 ? 0.18 : 0
      const value = Math.round((12000 + random() * 9000) * (wave + weekendBoost))
      const label = params.range === '7d' ? `D${index + 1}` : `${index + 1}日`
      return { label, value }
    })
    const totalRevenue = series.reduce((sum, point) => sum + point.value, 0)
    const orderCount = Math.round(totalRevenue / 328)
    const cards = [
      { key: 'revenue', label: '成交额', value: `¥${(totalRevenue / 10000).toFixed(1)}万`, delta: Math.round((random() * 24 - 6) * 10) / 10 },
      { key: 'orders', label: '订单数', value: `${orderCount.toLocaleString('zh-CN')}`, delta: Math.round((random() * 20 - 4) * 10) / 10 },
      { key: 'aov', label: '客单价', value: `¥${Math.round(totalRevenue / Math.max(1, orderCount))}`, delta: Math.round((random() * 16 - 5) * 10) / 10 },
      { key: 'conversion', label: '转化率', value: `${(2.4 + random() * 2.6).toFixed(2)}%`, delta: Math.round((random() * 12 - 3) * 10) / 10 },
    ]
    return {
      range: params.range,
      rangeLabel: RANGE_LABELS[params.range],
      cards,
      series,
      maxValue: Math.max(...series.map((point) => point.value)),
      serverDelayMs,
      requestId,
      servedAt: Date.now(),
    }
  })
}
