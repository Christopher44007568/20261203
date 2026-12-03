import { get, type Readable } from 'svelte/store';
import type {
  ConnectivitySnapshot,
  HttpMethod,
  RequestError,
  RequestFailureKind
} from './types';
import { RequestError as RequestErrorImpl } from './types';
import { deriveSafety } from './operationQueue';

export interface RequestOptions {
  method?: HttpMethod;
  body?: BodyInit | null;
  headers?: Record<string, string>;
  signal?: AbortSignal;
  /** 网络层失败时的自动重试次数，仅安全请求生效，默认 1 次 */
  maxRetries?: number;
  /** 判定为慢请求的时延（ms），默认 3000 */
  slowThresholdMs?: number;
}

export interface RequestResult<T> {
  data: T;
  status: number;
  latencyMs: number;
  slow: boolean;
}

export interface SlowObservation {
  method: string;
  url: string;
  latencyMs: number;
}

export interface HttpClientDeps {
  connectivity: Readable<ConnectivitySnapshot>;
  fetchImpl?: typeof fetch;
  now?: () => number;
  onSlow?: (observation: SlowObservation) => void;
}

export interface HttpClient {
  request: <T>(
    url: string,
    options?: RequestOptions
  ) => Promise<RequestResult<T>>;
}

function isAbortError(error: unknown): boolean {
  return (
    error instanceof DOMException
      ? error.name === 'AbortError'
      : error instanceof Error && error.name === 'AbortError'
  );
}

function classify(
  error: unknown,
  method: string,
  url: string,
  isGlobalOutage: boolean
): RequestError {
  if (isAbortError(error)) {
    return new RequestErrorImpl({
      kind: 'aborted',
      message: '请求已取消',
      method,
      url,
      isGlobalOutage
    });
  }
  return new RequestErrorImpl({
    kind: 'network',
    message:
      error instanceof Error ? error.message : '网络请求失败，请检查连接后重试',
    method,
    url,
    isGlobalOutage,
    cause: error
  });
}

export function createHttpClient(deps: HttpClientDeps): HttpClient {
  const fetchImpl = deps.fetchImpl ?? fetch;
  const now = deps.now ?? (() => Date.now());

  const request = async <T,>(
    url: string,
    options: RequestOptions = {}
  ): Promise<RequestResult<T>> => {
    const method: HttpMethod = options.method ?? 'GET';
    const slowThreshold = options.slowThresholdMs ?? 3000;
    const safety = deriveSafety(method);
    const maxAttempts =
      safety === 'safe' ? (options.maxRetries ?? 1) + 1 : 1;

    let lastError: RequestError | null = null;

    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      const started = now();
      try {
        const response = await fetchImpl(url, {
          method,
          body: options.body ?? null,
          headers: options.headers,
          signal: options.signal
        });
        const latencyMs = now() - started;
        if (latencyMs >= slowThreshold) {
          deps.onSlow?.({ method, url, latencyMs });
        }
        if (!response.ok) {
          // 服务器有响应即单次请求失败，与全局断网严格区分
          throw new RequestErrorImpl({
            kind: 'http',
            message: `请求失败：服务器返回 ${response.status}`,
            method,
            url,
            status: response.status,
            isGlobalOutage: false
          });
        }
        const data = (await response.json()) as T;
        return { data, status: response.status, latencyMs, slow: latencyMs >= slowThreshold };
      } catch (error) {
        if (error instanceof RequestErrorImpl && error.kind === 'http') {
          throw error;
        }
        if (isAbortError(error)) {
          throw classify(error, method, url, false);
        }
        const current = get(deps.connectivity);
        const outage =
          !current.browserOnline ||
          current.status === 'offline' ||
          current.status === 'reconnecting';
        lastError = classify(error, method, url, outage);
        const canRetry =
          safety === 'safe' &&
          attempt < maxAttempts &&
          current.canAutoRetry &&
          !options.signal?.aborted;
        if (!canRetry) throw lastError;
      }
    }

    throw (
      lastError ??
      new RequestErrorImpl({
        kind: 'network',
        message: '未知网络错误',
        method,
        url,
        isGlobalOutage: true
      })
    );
  };

  return { request };
}

export type { RequestFailureKind };
