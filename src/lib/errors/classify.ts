import {
  RouteError,
  type ErrorKind,
  type RouteErrorInit,
} from './types';

export interface ClassifyContext {
  routePath?: string;
  attempt?: number;
}

/**
 * 浏览器 / 打包器在动态导入失败时的典型信号。
 * Chrome:  TypeError: Failed to fetch dynamically imported module: <url>
 * Firefox: Error: error loading dynamically imported module: <url>
 * Safari:  TypeError: Importing a module script failed.
 * webpack: ChunkLoadError: Loading chunk 12 failed.
 * Vite 旧分片: Failed to fetch dynamically imported module（常伴随 404/504）
 */
const MODULE_LOAD_PATTERNS: RegExp[] = [
  /ChunkLoadError/,
  /Failed to fetch dynamically imported module/i,
  /error loading dynamically imported module/i,
  /Importing a module script failed/i,
  /Loading (?:chunk|CSS chunk)\s+[\w-]+\s+failed/i,
  /Unable to load (?:preloaded )?module/i,
  /failed to (?:fetch|load) (?:dynamic )?import/i,
  /error loading module/i,
];

const FORBIDDEN_PATTERNS: RegExp[] = [
  /\b403\b/,
  /\b401\b/,
  /Forbidden/i,
  /Unauthorized/i,
  /权限不足/,
  /没有权限/,
  /无权(?:访问|操作)/,
  /登录(?:已)?(?:失效|过期)/,
  /请先登录/,
];

const NOT_FOUND_PATTERNS: RegExp[] = [
  /\b404\b/,
  /Not\s*Found/i,
  /资源不存在/,
  /不存在/,
  /资源(?:已|被)删除/,
  /页面不存在/,
  /记录不存在/,
  /找不到(?:该|此)?(?:资源|页面|项目|记录)/,
];

/** 从任意异常上尽力提取 HTTP 状态码（含常见 response / cause 包装）。 */
export function extractStatusCode(input: unknown, depth = 0): number | undefined {
  if (input == null || typeof input !== 'object' || depth > 3) return undefined;
  const record = input as Record<string, unknown>;
  for (const key of ['status', 'statusCode', 'httpStatus', 'code']) {
    const value = record[key];
    if (typeof value === 'number' && Number.isFinite(value) && value >= 100 && value <= 599) {
      return value;
    }
    if (typeof value === 'string' && /^\d{3}$/.test(value)) {
      return Number(value);
    }
  }
  const response = record.response;
  if (response && typeof response === 'object') {
    const status = (response as Record<string, unknown>).status;
    if (typeof status === 'number') return status;
  }
  if (record.cause) {
    const fromCause = extractStatusCode(record.cause, depth + 1);
    if (fromCause !== undefined) return fromCause;
  }
  return undefined;
}

function errorText(input: unknown): { name: string; message: string } {
  if (input instanceof Error) {
    return { name: input.name || 'Error', message: input.message || input.name || String(input) };
  }
  if (typeof input === 'string') return { name: 'Error', message: input };
  if (input != null && typeof input === 'object') {
    const record = input as Record<string, unknown>;
    const message =
      typeof record.message === 'string'
        ? record.message
        : typeof record.error === 'string'
          ? record.error
          : safeStringify(input);
    return { name: typeof record.name === 'string' ? record.name : 'Error', message };
  }
  return { name: 'Error', message: String(input) };
}

function matchesAny(text: string, patterns: RegExp[]): boolean {
  return patterns.some((pattern) => pattern.test(text));
}

/**
 * 把路由流水线捕获的任意异常归类为四种 ErrorKind 之一，
 * 并统一包装成 RouteError（已是 RouteError 时仅补充上下文）。
 */
export function classifyError(input: unknown, context: ClassifyContext = {}): RouteError {
  if (input instanceof RouteError) {
    return input.withContext(context);
  }

  const { name, message } = errorText(input);
  const status = extractStatusCode(input);
  const haystack = `${name}\n${message}`;

  let kind: ErrorKind = 'unknown';
  if (matchesAny(haystack, MODULE_LOAD_PATTERNS)) {
    kind = 'module-load';
  } else if (status === 403 || status === 401 || matchesAny(haystack, FORBIDDEN_PATTERNS)) {
    kind = 'forbidden';
  } else if (status === 404 || matchesAny(haystack, NOT_FOUND_PATTERNS)) {
    kind = 'not-found';
  }

  const init: RouteErrorInit = {
    kind,
    message: message || defaultMessage(kind),
    name: name || undefined,
    status,
    routePath: context.routePath,
    attempt: context.attempt ?? 0,
    cause: input,
    details: {
      originalName: name,
      classifiedBy: 'classifyError',
    },
  };
  return new RouteError(init);
}

function defaultMessage(kind: ErrorKind): string {
  switch (kind) {
    case 'module-load':
      return '路由模块加载失败，请检查网络或稍后重试。';
    case 'forbidden':
      return '权限不足，无法访问该页面。';
    case 'not-found':
      return '请求的资源不存在。';
    case 'unknown':
      return '发生了未知异常。';
  }
}

function safeStringify(value: unknown): string {
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}
