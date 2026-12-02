export type EntityId = string
export type CacheKeyId = string
export type ViewId = string

export interface Entity {
  id: EntityId
  label: string
  description: string
}

export type KeyState = 'fresh' | 'invalidated'

export interface CacheKey {
  id: CacheKeyId
  name: string
  /** 该缓存键依赖的实体 */
  deps: EntityId[]
  /** 是否为多个视图共享的缓存 */
  shared: boolean
  state: KeyState
  /** 本轮模拟中被失效的次数（用于验证共享键只失效一次） */
  hitCount: number
}

export type ViewState = 'idle' | 'stale' | 'refreshing' | 'fresh'

export interface View {
  id: ViewId
  name: string
  /** 视图订阅的缓存键 */
  keys: CacheKeyId[]
  state: ViewState
  /** 依赖标记：当前因哪些键被失效而需要刷新 */
  staleBy: CacheKeyId[]
}

export interface QueueItem {
  viewId: ViewId
  reason: CacheKeyId[]
}

export interface LogEntry {
  seq: number
  kind: 'simulate' | 'invalidate' | 'enqueue' | 'skip' | 'undo' | 'info'
  text: string
}

export interface Snapshot {
  keys: Record<CacheKeyId, { state: KeyState; hitCount: number }>
  views: Record<ViewId, { state: ViewState; staleBy: CacheKeyId[] }>
  queue: QueueItem[]
}
