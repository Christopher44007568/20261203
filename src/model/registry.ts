import type { CacheKey, Entity, View } from './types'

export const entities: Entity[] = [
  { id: 'user', label: '用户 User', description: '用户资料、偏好设置' },
  { id: 'product', label: '商品 Product', description: '商品信息、价格、库存' },
  { id: 'order', label: '订单 Order', description: '订单状态、物流信息' },
  { id: 'category', label: '分类 Category', description: '商品分类树' },
]

export const cacheKeys: CacheKey[] = [
  { id: 'k-user-profile', name: 'user:profile', deps: ['user'], shared: false, state: 'fresh', hitCount: 0 },
  { id: 'k-user-prefs', name: 'user:prefs', deps: ['user'], shared: false, state: 'fresh', hitCount: 0 },
  { id: 'k-product-detail', name: 'product:detail', deps: ['product'], shared: false, state: 'fresh', hitCount: 0 },
  { id: 'k-product-list', name: 'product:list', deps: ['product', 'category'], shared: true, state: 'fresh', hitCount: 0 },
  { id: 'k-order-summary', name: 'order:summary', deps: ['order', 'user'], shared: true, state: 'fresh', hitCount: 0 },
  { id: 'k-order-detail', name: 'order:detail', deps: ['order'], shared: false, state: 'fresh', hitCount: 0 },
  { id: 'k-category-tree', name: 'category:tree', deps: ['category'], shared: true, state: 'fresh', hitCount: 0 },
  { id: 'k-home-feed', name: 'home:feed', deps: ['product', 'category', 'user'], shared: true, state: 'fresh', hitCount: 0 },
  { id: 'k-dashboard-stats', name: 'dashboard:stats', deps: ['order', 'product'], shared: true, state: 'fresh', hitCount: 0 },
]

export const views: View[] = [
  { id: 'v-home', name: '首页 HomeView', keys: ['k-home-feed', 'k-category-tree'], state: 'idle', staleBy: [] },
  { id: 'v-product', name: '商品详情 ProductView', keys: ['k-product-detail', 'k-product-list'], state: 'idle', staleBy: [] },
  { id: 'v-list', name: '商品列表 ListView', keys: ['k-product-list', 'k-category-tree'], state: 'idle', staleBy: [] },
  { id: 'v-order', name: '订单中心 OrderView', keys: ['k-order-summary', 'k-order-detail'], state: 'idle', staleBy: [] },
  { id: 'v-profile', name: '个人中心 ProfileView', keys: ['k-user-profile', 'k-user-prefs', 'k-order-summary'], state: 'idle', staleBy: [] },
  { id: 'v-dashboard', name: '数据看板 DashboardView', keys: ['k-dashboard-stats', 'k-order-summary'], state: 'idle', staleBy: [] },
]
