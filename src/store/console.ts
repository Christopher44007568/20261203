import { computed, reactive } from 'vue'
import { cacheKeys, entities, views } from '../model/registry'
import type {
  CacheKeyId,
  EntityId,
  LogEntry,
  QueueItem,
  Snapshot,
  ViewId,
} from '../model/types'

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

function takeSnapshot(): Snapshot {
  const keys: Snapshot['keys'] = {}
  for (const k of store.keys) keys[k.id] = { state: k.state, hitCount: k.hitCount }
  const vs: Snapshot['views'] = {}
  for (const v of store.views) vs[v.id] = { state: v.state, staleBy: clone(v.staleBy) }
  return { keys, views: vs, queue: clone(store.queue) }
}

let seq = 0

export const store = reactive({
  entities,
  keys: cacheKeys,
  views,
  queue: [] as QueueItem[],
  logs: [] as LogEntry[],
  history: [] as Snapshot[],
  /** 最近一次模拟中被失效的键，用于高亮 */
  lastInvalidated: new Set<CacheKeyId>(),
  /** 最近一次模拟中受影响的视图 */
  lastAffectedViews: new Set<ViewId>(),
  selectedEntity: null as EntityId | null,
})

function log(kind: LogEntry['kind'], text: string) {
  store.logs.unshift({ seq: ++seq, kind, text })
}

export function selectEntity(id: EntityId) {
  store.selectedEntity = id
}

export function simulateUpdate(entityId: EntityId) {
  store.history.push(takeSnapshot())
  store.lastInvalidated = new Set()
  store.lastAffectedViews = new Set()

  const entity = store.entities.find((e) => e.id === entityId)
  log('simulate', `模拟更新实体「${entity?.label ?? entityId}」`)

  // 1. 计算需要失效的缓存键（按 id 去重，共享键只失效一次）
  const affected = store.keys.filter((k) => k.deps.includes(entityId))
  const seen = new Set<CacheKeyId>()
  for (const key of affected) {
    if (seen.has(key.id)) continue
    seen.add(key.id)
    key.state = 'invalidated'
    key.hitCount += 1
    store.lastInvalidated.add(key.id)
    log(
      'invalidate',
      `失效缓存键 ${key.name}${key.shared ? '（共享键，仅失效一次）' : ''}`,
    )
  }

  // 2. 计算受影响的视图并加入加载队列；未受影响的视图保持原状态
  for (const view of store.views) {
    const hitKeys = view.keys.filter((kid) => store.lastInvalidated.has(kid))
    if (hitKeys.length === 0) continue
    view.state = 'stale'
    view.staleBy = hitKeys
    store.lastAffectedViews.add(view.id)
    if (!store.queue.some((q) => q.viewId === view.id)) {
      store.queue.push({ viewId: view.id, reason: hitKeys })
      log('enqueue', `视图「${view.name}」加入刷新队列（原因: ${hitKeys.join(', ')}）`)
    }
  }
  const untouched = store.views.filter((v) => !store.lastAffectedViews.has(v.id))
  if (untouched.length > 0) {
    log('skip', `未受影响视图保持原状态: ${untouched.map((v) => v.name).join('、')}`)
  }
}

export function undo() {
  const snap = store.history.pop()
  if (!snap) {
    log('info', '没有可撤销的模拟')
    return
  }
  for (const key of store.keys) {
    const s = snap.keys[key.id]
    if (s) {
      key.state = s.state
      key.hitCount = s.hitCount
    }
  }
  for (const view of store.views) {
    const s = snap.views[view.id]
    if (s) {
      view.state = s.state
      view.staleBy = clone(s.staleBy)
    }
  }
  store.queue = clone(snap.queue)
  store.lastInvalidated = new Set()
  store.lastAffectedViews = new Set()
  log('undo', '撤销一次模拟：依赖标记与加载队列已恢复')
}

export function refreshNext() {
  const item = store.queue.shift()
  if (!item) return
  const view = store.views.find((v) => v.id === item.viewId)
  if (!view) return
  view.state = 'fresh'
  view.staleBy = []
  log('info', `视图「${view.name}」刷新完成，状态恢复为最新`)
}

export const canUndo = computed(() => store.history.length > 0)
export const queueEmpty = computed(() => store.queue.length === 0)

export function viewName(id: ViewId): string {
  return store.views.find((v) => v.id === id)?.name ?? id
}
