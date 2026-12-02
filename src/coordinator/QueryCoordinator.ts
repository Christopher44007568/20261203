import type {
  CoordinatorEvent,
  CoordinatorEventType,
  CoordinatorOptions,
  GroupSnapshot,
  QueryFetcher,
  RunOutcome,
} from './types'

interface GroupRuntime {
  id: string
  label: string
  snapshot: GroupSnapshot
  controller: AbortController | null
  fetcher: QueryFetcher | null
  lastParams: unknown
  hasParams: boolean
  listeners: Set<(snapshot: GroupSnapshot) => void>
}

type ChangeListener = (snapshots: ReadonlyMap<string, GroupSnapshot>) => void
type EventListener = (event: CoordinatorEvent) => void
type LifecycleListener = (suspended: boolean, reason: string) => void

function createInitialSnapshot(id: string, label: string): GroupSnapshot {
  return {
    id,
    label,
    status: 'idle',
    data: null,
    errorMessage: null,
    params: null,
    epoch: 0,
    activeRunId: null,
    startedCount: 0,
    appliedCount: 0,
    staleRejectedCount: 0,
    cancelledCount: 0,
    lastSuccessAt: null,
    lastSettledAt: null,
  }
}

/**
 * 跨多个查询组件的异步竞态协调器。
 *
 * 核心不变量：
 * 1. 每个 group（区域）拥有单调递增的 epoch 世代号与独立的 AbortController；
 * 2. 每次新请求 / 显式取消 / 页面暂停都会推进该组 epoch 并中止旧控制器；
 * 3. 响应落库前同时校验 `runId === 当前 epoch` 与 `controller` 仍是当前实例，
 *    任一不满足即判定为过期响应，只计数、不写入任何状态；
 * 4. 所有状态变更都严格限定在发起该请求的 group 内，结果不可能串到其他区域；
 * 5. 页面隐藏时中止全部在途请求并使世代失效，恢复时按各组最新参数重放。
 */
export class QueryCoordinator {
  private readonly groups = new Map<string, GroupRuntime>()
  private readonly events: CoordinatorEvent[] = []
  private readonly eventListeners = new Set<EventListener>()
  private readonly changeListeners = new Set<ChangeListener>()
  private readonly lifecycleListeners = new Set<LifecycleListener>()
  private eventSeq = 0
  private readonly maxEvents: number
  private suspended = false
  private lifecycleAttached = false

  constructor(options: CoordinatorOptions = {}) {
    this.maxEvents = options.maxEvents ?? 200
  }

  // ---- 区域注册与订阅 -------------------------------------------------

  registerGroup(id: string, label: string): GroupSnapshot {
    const existing = this.groups.get(id)
    if (existing) return this.cloneSnapshot(existing.snapshot)
    const runtime: GroupRuntime = {
      id,
      label,
      snapshot: createInitialSnapshot(id, label),
      controller: null,
      fetcher: null,
      lastParams: null,
      hasParams: false,
      listeners: new Set(),
    }
    this.groups.set(id, runtime)
    return this.cloneSnapshot(runtime.snapshot)
  }

  bindFetcher<TParams, TData>(id: string, fetcher: QueryFetcher<TParams, TData>): void {
    this.ensureGroup(id, id).fetcher = fetcher as QueryFetcher
  }

  getSnapshot(id: string): GroupSnapshot | null {
    const runtime = this.groups.get(id)
    return runtime ? this.cloneSnapshot(runtime.snapshot) : null
  }

  getSnapshots(): Map<string, GroupSnapshot> {
    return new Map([...this.groups.values()].map((runtime) => [runtime.id, this.cloneSnapshot(runtime.snapshot)]))
  }

  subscribeGroup(id: string, listener: (snapshot: GroupSnapshot) => void): () => void {
    const runtime = this.ensureGroup(id, id)
    runtime.listeners.add(listener)
    listener(this.cloneSnapshot(runtime.snapshot))
    return () => runtime.listeners.delete(listener)
  }

  subscribeChange(listener: ChangeListener): () => void {
    this.changeListeners.add(listener)
    listener(this.getSnapshots())
    return () => this.changeListeners.delete(listener)
  }

  subscribeEvents(listener: EventListener): () => void {
    this.eventListeners.add(listener)
    return () => this.eventListeners.delete(listener)
  }

  subscribeLifecycle(listener: LifecycleListener): () => void {
    this.lifecycleListeners.add(listener)
    listener(this.suspended, this.suspended ? '已暂停' : '运行中')
    return () => this.lifecycleListeners.delete(listener)
  }

  getEvents(): CoordinatorEvent[] {
    return [...this.events]
  }

  clearEvents(): void {
    this.events.length = 0
    const event: CoordinatorEvent = {
      seq: (this.eventSeq += 1),
      at: Date.now(),
      type: 'clear',
      groupId: null,
      groupLabel: null,
      message: '事件日志已清空',
    }
    this.eventListeners.forEach((listener) => listener(event))
  }

  isSuspended(): boolean {
    return this.suspended
  }

  private ensureGroup(id: string, label: string): GroupRuntime {
    let runtime = this.groups.get(id)
    if (!runtime) {
      this.registerGroup(id, label)
      runtime = this.groups.get(id)!
    }
    return runtime
  }

  private cloneSnapshot(snapshot: GroupSnapshot): GroupSnapshot {
    return { ...snapshot }
  }

  private emitSnapshot(runtime: GroupRuntime): void {
    const clone = this.cloneSnapshot(runtime.snapshot)
    runtime.listeners.forEach((listener) => listener(clone))
    this.changeListeners.forEach((listener) => listener(this.getSnapshots()))
  }

  private emitEvent(
    type: CoordinatorEventType,
    groupId: string | null,
    groupLabel: string | null,
    message: string,
    runId?: number,
  ): CoordinatorEvent {
    const event: CoordinatorEvent = {
      seq: (this.eventSeq += 1),
      at: Date.now(),
      type,
      groupId,
      groupLabel,
      runId,
      message,
    }
    this.events.push(event)
    if (this.events.length > this.maxEvents) this.events.shift()
    this.eventListeners.forEach((listener) => listener(event))
    return event
  }

  // ---- 核心调度 -------------------------------------------------------

  /**
   * 发起（或切换条件后的）一次查询。
   * 同组旧请求会被中止并被新世代取代；不同组之间互不影响。
   */
  async run<TParams, TData>(
    id: string,
    params: TParams,
    fetcher?: QueryFetcher<TParams, TData>,
  ): Promise<RunOutcome<TData>> {
    const runtime = this.ensureGroup(id, id)
    if (fetcher) runtime.fetcher = fetcher as QueryFetcher
    if (!runtime.fetcher) {
      throw new Error(`协调器区域 "${id}" 尚未绑定查询函数`)
    }
    runtime.lastParams = params
    runtime.hasParams = true

    const snapshot = runtime.snapshot
    const runId = (snapshot.epoch += 1)

    // 仅中止“同一区域”的上一代请求；其他区域的在途请求保持独立。
    if (runtime.controller) {
      runtime.controller.abort()
      snapshot.cancelledCount += 1
      this.emitEvent(
        'run-cancel',
        id,
        snapshot.label,
        `条件切换，中止同组上一代请求 #${runId - 1}`,
        runId - 1,
      )
    }

    const controller = new AbortController()
    runtime.controller = controller
    snapshot.status = 'loading'
    snapshot.errorMessage = null
    snapshot.activeRunId = runId
    snapshot.params = params
    snapshot.startedCount += 1
    snapshot.lastSettledAt = null
    this.emitSnapshot(runtime)
    this.emitEvent('run-start', id, snapshot.label, `发起请求 #${runId}（${describeParams(params)}）`, runId)

    try {
      const data = (await runtime.fetcher(params, controller.signal)) as TData

      // 过期守卫：世代已推进，或当前控制器已被替换 / 中止。
      if (runId !== snapshot.epoch || runtime.controller !== controller) {
        snapshot.staleRejectedCount += 1
        this.emitSnapshot(runtime)
        this.emitEvent(
          'run-stale',
          id,
          snapshot.label,
          `迟到响应 #${runId} 已拦截：当前最新世代为 #${snapshot.epoch}，未写入「${snapshot.label}」`,
          runId,
        )
        return { status: 'stale', runId, data }
      }

      snapshot.data = data
      snapshot.status = 'success'
      snapshot.errorMessage = null
      snapshot.activeRunId = null
      snapshot.appliedCount += 1
      snapshot.lastSuccessAt = Date.now()
      snapshot.lastSettledAt = Date.now()
      runtime.controller = null
      this.emitSnapshot(runtime)
      this.emitEvent('run-apply', id, snapshot.label, `响应 #${runId} 已写入「${snapshot.label}」区域`, runId)
      return { status: 'success', runId, data }
    } catch (error) {
      const superseded = runId !== snapshot.epoch || runtime.controller !== controller
      if (superseded) {
        snapshot.staleRejectedCount += 1
        this.emitSnapshot(runtime)
        this.emitEvent(
          'run-stale',
          id,
          snapshot.label,
          `旧请求 #${runId} 的结算被丢弃（${errorMessage(error)}），不更新「${snapshot.label}」`,
          runId,
        )
        return { status: 'stale', runId, error }
      }

      snapshot.status = 'error'
      snapshot.errorMessage = errorMessage(error)
      snapshot.activeRunId = null
      snapshot.lastSettledAt = Date.now()
      runtime.controller = null
      this.emitSnapshot(runtime)
      this.emitEvent('run-error', id, snapshot.label, `请求 #${runId} 失败：${snapshot.errorMessage}`, runId)
      return { status: 'error', runId, error }
    }
  }

  // ---- 取消 / 重试 ----------------------------------------------------

  /** 显式取消某区域在途请求，并推进世代使任何迟到结算失效 */
  cancel(id: string, reason = 'manual'): void {
    const runtime = this.groups.get(id)
    if (!runtime) return
    const snapshot = runtime.snapshot
    if (runtime.controller) {
      runtime.controller.abort()
      runtime.controller = null
      snapshot.cancelledCount += 1
    }
    snapshot.epoch += 1
    snapshot.activeRunId = null
    if (snapshot.status === 'loading') {
      // 保留上一次成功数据；无数据时回到 idle，避免界面永久转圈。
      snapshot.status = snapshot.data ? 'success' : 'idle'
      snapshot.errorMessage = null
      snapshot.lastSettledAt = Date.now()
    }
    this.emitSnapshot(runtime)
    this.emitEvent('run-cancel', id, snapshot.label, `已取消「${snapshot.label}」在途请求（${reason}）`, snapshot.epoch)
  }

  cancelAll(reason = 'cancel-all'): void {
    this.groups.forEach((runtime) => this.cancel(runtime.id, reason))
  }

  /** 手动重试：以该组最近一次参数重新发起，旧世代一律失效 */
  retry(id: string): Promise<RunOutcome> | null {
    const runtime = this.groups.get(id)
    if (!runtime || !runtime.fetcher || !runtime.hasParams) return null
    this.emitEvent('retry', id, runtime.snapshot.label, `手动重试「${runtime.snapshot.label}」，重新使用最新条件`)
    return this.run(id, runtime.lastParams)
  }

  retryAll(): Array<Promise<RunOutcome>> {
    return [...this.groups.values()]
      .filter((runtime) => runtime.hasParams && runtime.fetcher)
      .map((runtime) => {
        this.emitEvent('retry', runtime.id, runtime.snapshot.label, `全部重试：重新拉取「${runtime.snapshot.label}」`)
        return this.run(runtime.id, runtime.lastParams)
      })
  }

  // ---- 页面隐藏 / 恢复 ------------------------------------------------

  /** 页面隐藏（或手动模拟）：中止全部在途请求并使所有旧世代失效 */
  pause(reason = 'page-hidden'): void {
    if (this.suspended) return
    this.suspended = true
    this.groups.forEach((runtime) => {
      const snapshot = runtime.snapshot
      if (runtime.controller) {
        runtime.controller.abort()
        runtime.controller = null
        snapshot.cancelledCount += 1
      }
      snapshot.epoch += 1
      snapshot.activeRunId = null
      if (snapshot.status === 'loading') {
        snapshot.status = snapshot.data ? 'success' : 'idle'
        snapshot.errorMessage = null
        snapshot.lastSettledAt = Date.now()
      }
      this.emitSnapshot(runtime)
    })
    this.emitEvent('lifecycle', null, null, `页面隐藏（${reason}）：已中止全部在途请求，旧响应世代全部作废`)
    this.lifecycleListeners.forEach((listener) => listener(true, reason))
  }

  /** 页面恢复（或模拟结束）：按各组最新条件重放，期间到达的旧响应仍被守卫拦截 */
  async resume(reason = 'page-visible'): Promise<RunOutcome[]> {
    if (!this.suspended) return []
    this.suspended = false
    this.emitEvent('lifecycle', null, null, `页面恢复（${reason}）：按各组最新条件重新发起查询`)
    this.lifecycleListeners.forEach((listener) => listener(false, reason))
    const tasks = [...this.groups.values()]
      .filter((runtime) => runtime.hasParams && runtime.fetcher)
      .map((runtime) => this.run(runtime.id, runtime.lastParams))
    return Promise.all(tasks)
  }

  /** 绑定真实页面可见性 / bfcache 事件；返回解绑函数 */
  attachPageLifecycle(): () => void {
    if (this.lifecycleAttached) return () => this.detachPageLifecycle()
    this.lifecycleAttached = true
    document.addEventListener('visibilitychange', this.handleVisibilityChange)
    window.addEventListener('pagehide', this.handlePageHide)
    window.addEventListener('pageshow', this.handlePageShow)
    return () => this.detachPageLifecycle()
  }

  detachPageLifecycle(): void {
    if (!this.lifecycleAttached) return
    this.lifecycleAttached = false
    document.removeEventListener('visibilitychange', this.handleVisibilityChange)
    window.removeEventListener('pagehide', this.handlePageHide)
    window.removeEventListener('pageshow', this.handlePageShow)
  }

  private handleVisibilityChange = (): void => {
    if (document.visibilityState === 'hidden') {
      this.pause('visibilitychange:hidden')
    } else {
      void this.resume('visibilitychange:visible')
    }
  }

  private handlePageHide = (): void => {
    this.pause('pagehide')
  }

  private handlePageShow = (event: PageTransitionEvent): void => {
    if (event.persisted) void this.resume('pageshow:bfcache')
  }
}

function describeParams(params: unknown): string {
  if (params === null || params === undefined) return '无参数'
  if (typeof params !== 'object') return String(params)
  try {
    const entries = Object.entries(params as Record<string, unknown>).filter(([, value]) => value !== '' && value !== 'all')
    if (entries.length === 0) return '默认条件'
    return entries.map(([key, value]) => `${key}=${String(value)}`).join('，')
  } catch {
    return '对象参数'
  }
}

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message
  return String(error)
}
