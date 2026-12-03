/**
 * 连通性状态机：
 * - online       浏览器在线且探测请求在正常时延内成功
 * - slow         网络可用，但探测/请求持续超过慢网络阈值
 * - reconnecting 浏览器报告在线，但探测连续失败（服务实际不可用）
 * - offline      浏览器报告离线（navigator.onLine === false）
 */
export type ConnectivityStatus =
  | 'online'
  | 'slow'
  | 'reconnecting'
  | 'offline';

/** 一次状态迁移，用于提示与日志 */
export interface ConnectivityTransition {
  from: ConnectivityStatus;
  to: ConnectivityStatus;
  at: number;
  /** 触发迁移的原因，便于排查与测试断言 */
  reason:
    | 'browser-offline'
    | 'browser-online'
    | 'probe-ok'
    | 'probe-slow'
    | 'probe-failed'
    | 'recovered';
}

export interface ConnectivitySnapshot {
  status: ConnectivityStatus;
  /** navigator.onLine 的原始值，与服务探测结果分开保存 */
  browserOnline: boolean;
  /** 最近一次成功探测的时间戳（ms），从未成功为 null */
  lastSuccessAt: number | null;
  /** 最近一次探测耗时（ms），未探测为 null */
  lastLatencyMs: number | null;
  /** 连续探测失败次数 */
  failedProbes: number;
  /** 当前是否允许自动重试安全请求 */
  canAutoRetry: boolean;
}

export type HttpMethod =
  | 'GET'
  | 'HEAD'
  | 'OPTIONS'
  | 'POST'
  | 'PUT'
  | 'PATCH'
  | 'DELETE';

/**
 * 失败分层：
 * - network  全局网络层失败（断网/探测失败/DNS/超时），与连通性状态联动
 * - http     服务器有响应但状态码非 2xx，属于单次请求失败
 * - aborted 调用方主动取消
 */
export type RequestFailureKind = 'network' | 'http' | 'aborted';

export class RequestError extends Error {
  readonly kind: RequestFailureKind;
  readonly status?: number;
  readonly method: string;
  readonly url: string;
  /** 是否发生在全局断网/服务不可用期间 */
  readonly isGlobalOutage: boolean;

  constructor(init: {
    kind: RequestFailureKind;
    message: string;
    method: string;
    url: string;
    status?: number;
    isGlobalOutage: boolean;
    cause?: unknown;
  }) {
    super(init.message, { cause: init.cause });
    this.name = 'RequestError';
    this.kind = init.kind;
    this.status = init.status;
    this.method = init.method;
    this.url = init.url;
    this.isGlobalOutage = init.isGlobalOutage;
  }
}

/** 操作的危险级别：非幂等写操作默认危险，恢复后绝不自动重复 */
export type OperationSafety = 'safe' | 'dangerous';

export type QueuedOperationStatus =
  | 'queued'
  | 'running'
  | 'succeeded'
  | 'failed'
  | 'canceled';

export interface QueuedOperation<T = unknown> {
  id: string;
  /** 幂等键：相同 key 的操作在队列中只保留一个，防止重复入队 */
  key: string;
  label: string;
  method: HttpMethod;
  url: string;
  safety: OperationSafety;
  status: QueuedOperationStatus;
  enqueuedAt: number;
  attempts: number;
  lastError?: string;
  /** 危险操作的确认令牌：恢复后必须由用户显式确认才能执行 */
  confirmedByUser: boolean;
  run: () => Promise<T>;
}

export interface Notification {
  id: string;
  /**
   * 主题键：同一主题的通知互相替换而不是堆叠。
   * 例如连续 online/offline 事件只更新 connectivity 主题。
   */
  topic: string;
  title: string;
  message?: string;
  level: 'info' | 'success' | 'warning' | 'error';
  createdAt: number;
  /** 粘性通知需要显式关闭（如全局断网横幅），否则按 ttl 自动消失 */
  sticky: boolean;
}
