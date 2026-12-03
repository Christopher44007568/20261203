/**
 * 路由级错误恢复的错误领域模型。
 *
 * 四类可区分的路由故障：
 * - module-load  路由模块（动态 import）加载/求值失败，如 ChunkLoadError
 * - forbidden    权限不足（401/403 或业务权限错误）
 * - not-found    资源缺失（404 或业务“不存在”）
 * - unknown      其余未分类异常
 */

export type ErrorKind = 'module-load' | 'forbidden' | 'not-found' | 'unknown';

export interface ErrorKindMeta {
  kind: ErrorKind;
  /** 简短分类标签，展示在错误面板顶部。 */
  label: string;
  /** 面板主标题。 */
  title: string;
  /** 面向用户的说明。 */
  description: string;
  /** 建议的主操作语义。 */
  primaryAction: 'retry' | 'back-home';
  tone: ErrorKind;
}

export const ERROR_KIND_META: Record<ErrorKind, ErrorKindMeta> = {
  'module-load': {
    kind: 'module-load',
    label: '模块加载失败',
    title: '失败模块未能加载',
    description:
      '路由对应的代码模块在下载或解析时失败（常见于发版后旧缓存引用的分片失效、网络中断）。重试只会重新拉取这一个模块，导航框架与当前页面外壳保持不变。',
    primaryAction: 'retry',
    tone: 'module-load',
  },
  forbidden: {
    kind: 'forbidden',
    label: '权限不足',
    title: '你没有访问该页面的权限',
    description:
      '服务端或路由守卫拒绝了本次访问（401/403）。你可以切换到有权限的身份后重试，或返回上一页 / 首页。',
    primaryAction: 'back-home',
    tone: 'forbidden',
  },
  'not-found': {
    kind: 'not-found',
    label: '资源缺失',
    title: '请求的资源不存在',
    description:
      '路由地址有效，但目标资源已被删除、链接有误或编号不存在（404）。可以返回列表页重新选择，或回到首页。',
    primaryAction: 'back-home',
    tone: 'not-found',
  },
  unknown: {
    kind: 'unknown',
    label: '未知异常',
    title: '页面遇到了未预期的问题',
    description:
      '路由加载过程中抛出了未被归类的异常。可以重试当前模块；若多次重试仍失败，请使用“重新加载整个应用”或返回首页。',
    primaryAction: 'retry',
    tone: 'unknown',
  },
};

export interface RouteErrorInit {
  kind: ErrorKind;
  message: string;
  name?: string;
  status?: number;
  routePath?: string;
  attempt?: number;
  retryable?: boolean;
  cause?: unknown;
  details?: Record<string, unknown>;
}

/** 路由流水线统一抛出的错误类型，携带分类与恢复上下文。 */
export class RouteError extends Error {
  readonly kind: ErrorKind;
  readonly status?: number;
  readonly routePath?: string;
  readonly attempt: number;
  readonly retryable: boolean;
  readonly details: Record<string, unknown>;
  readonly occurredAt: number;

  constructor(init: RouteErrorInit) {
    super(init.message || ERROR_KIND_META[init.kind].title, {
      cause: init.cause,
    });
    this.name = init.name ?? 'RouteError';
    this.kind = init.kind;
    this.status = init.status;
    this.routePath = init.routePath;
    this.attempt = init.attempt ?? 0;
    this.retryable = init.retryable ?? true;
    this.details = init.details ?? {};
    this.occurredAt = Date.now();
  }

  /** 用当前导航上下文补充信息，返回同一实例以便链式使用。 */
  withContext(context: { routePath?: string; attempt?: number }): RouteError {
    if (context.routePath !== undefined) {
      (this as { routePath?: string }).routePath = context.routePath;
    }
    if (context.attempt !== undefined) {
      (this as { attempt: number }).attempt = context.attempt;
    }
    return this;
  }
}

/** 动态导入路由模块失败（分片加载 / 解析失败）。 */
export class ModuleLoadError extends RouteError {
  constructor(
    message: string,
    init: Partial<RouteErrorInit> = {},
  ) {
    super({
      ...init,
      kind: 'module-load',
      name: init.name ?? 'ChunkLoadError',
      message,
      retryable: init.retryable ?? true,
    });
  }
}

/** 权限不足（401/403 或守卫拒绝）。 */
export class ForbiddenError extends RouteError {
  constructor(message: string, init: Partial<RouteErrorInit> = {}) {
    super({
      ...init,
      kind: 'forbidden',
      name: init.name ?? 'ForbiddenError',
      status: init.status ?? 403,
      message,
      retryable: init.retryable ?? true,
    });
  }
}

/** 目标资源不存在（404 或业务缺失）。 */
export class ResourceNotFoundError extends RouteError {
  constructor(message: string, init: Partial<RouteErrorInit> = {}) {
    super({
      ...init,
      kind: 'not-found',
      name: init.name ?? 'ResourceNotFoundError',
      status: init.status ?? 404,
      message,
      retryable: init.retryable ?? true,
    });
  }
}

/** 未分类的未知异常。 */
export class UnknownRouteError extends RouteError {
  constructor(message: string, init: Partial<RouteErrorInit> = {}) {
    super({
      ...init,
      kind: 'unknown',
      name: init.name ?? 'UnknownRouteError',
      message,
      retryable: init.retryable ?? true,
    });
  }
}

/** 把任意异常格式化为可展示的技术详情文本。 */
export function formatErrorDetails(error: RouteError): string {
  const lines: string[] = [];
  lines.push(`类型: ${error.name} (${error.kind})`);
  if (error.status !== undefined) lines.push(`HTTP 状态: ${error.status}`);
  if (error.routePath) lines.push(`路由: ${error.routePath}`);
  lines.push(`时间: ${new Date(error.occurredAt).toISOString()}`);
  lines.push(`信息: ${error.message}`);
  const detailEntries = Object.entries(error.details);
  if (detailEntries.length > 0) {
    lines.push('上下文:');
    for (const [key, value] of detailEntries) {
      lines.push(`  - ${key}: ${safeStringify(value)}`);
    }
  }
  const cause = error.cause;
  if (cause !== undefined) {
    lines.push('原始异常:');
    lines.push(indentBlock(describeUnknown(cause)));
  }
  return lines.join('\n');
}

function indentBlock(text: string): string {
  return text
    .split('\n')
    .map((line) => `  ${line}`)
    .join('\n');
}

function describeUnknown(value: unknown): string {
  if (value instanceof Error) {
    return `${value.name}: ${value.message}${value.stack ? `\n${value.stack}` : ''}`;
  }
  return safeStringify(value);
}

function safeStringify(value: unknown): string {
  if (typeof value === 'string') return value;
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}
