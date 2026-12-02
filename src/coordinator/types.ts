/** 竞态协调器的公共类型 */

export type QueryStatus = 'idle' | 'loading' | 'success' | 'error'

/** 每个查询区域（group）独立的状态快照；协调器每次变更都会产生新的只读快照 */
export interface GroupSnapshot<TData = unknown> {
  /** 区域唯一标识，结果只能写回同 id 的区域 */
  id: string
  /** 展示名称 */
  label: string
  status: QueryStatus
  /** 最近一次成功数据；刷新期间保留旧数据，避免界面跳动 */
  data: TData | null
  /** 最近一次错误信息 */
  errorMessage: string | null
  /** 最近一次请求参数（用于重试 / 页面恢复后重放） */
  params: unknown
  /** 世代号：每发起 / 取消 / 暂停一次递增；只有最新世代允许落库 */
  epoch: number
  /** 当前在途请求的世代号；无在途为 null */
  activeRunId: number | null
  /** 累计发起请求数 */
  startedCount: number
  /** 成功写入所属区域的次数 */
  appliedCount: number
  /** 因世代过期被拦截、未写入的响应数 */
  staleRejectedCount: number
  /** 被主动取消的在途请求数 */
  cancelledCount: number
  lastSuccessAt: number | null
  lastSettledAt: number | null
}

export type RunOutcomeStatus = 'success' | 'error' | 'stale' | 'cancelled'

export interface RunOutcome<TData = unknown> {
  status: RunOutcomeStatus
  runId: number
  data?: TData
  error?: unknown
}

export type CoordinatorEventType =
  | 'run-start'
  | 'run-apply'
  | 'run-stale'
  | 'run-cancel'
  | 'run-error'
  | 'retry'
  | 'lifecycle'
  | 'clear'

export interface CoordinatorEvent {
  seq: number
  at: number
  type: CoordinatorEventType
  groupId: string | null
  groupLabel: string | null
  runId?: number
  message: string
}

/** 查询函数：接收参数与 AbortSignal，返回数据 */
export type QueryFetcher<TParams = unknown, TData = unknown> = (
  params: TParams,
  signal: AbortSignal,
) => Promise<TData>

export interface CoordinatorOptions {
  /** 事件环形缓冲上限 */
  maxEvents?: number
}
