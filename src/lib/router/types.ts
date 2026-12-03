import type { Component } from 'svelte';

/** 路由匹配后的路径参数，例如 /projects/:id → { id: '42' }。 */
export type RouteParams = Record<string, string>;

export interface ParsedLocation {
  pathname: string;
  search: string;
  hash: string;
  /** pathname + search（不含 hash），作为路由与历史的规范 URL。 */
  url: string;
  query: URLSearchParams;
}

export interface RouteContext {
  params: RouteParams;
  query: URLSearchParams;
  signal: AbortSignal;
  /** 演示用身份状态；路由 loader 据此决定是否抛出权限错误。 */
  auth: { role: string };
}

/** 一条路由定义：模式 + 懒加载模块 + 可选数据加载器。 */
export interface RouteDefinition {
  /** 路径模式，支持 :param 段，例如 /projects/:id。 */
  pattern: string;
  /** 导航标识，用于测试与埋点。 */
  name: string;
  /** 文档标题。 */
  title: string;
  /** 匹配 pathname，返回参数；不匹配返回 null。 */
  match: (pathname: string) => RouteParams | null;
  /** 懒加载路由组件模块；重试时会重新调用该函数（只刷新失败模块）。 */
  loadComponent: () => Promise<{ default: Component }>;
  /** 可选的数据 / 权限加载阶段；抛错会被分类为路由错误。 */
  load?: (context: RouteContext) => Promise<unknown> | unknown;
  /** 导航菜单中是否展示。 */
  nav?: boolean;
}

export type NavigationSource = 'initial' | 'push' | 'popstate' | 'retry';

/** 路由视图状态机：加载中 / 就绪 / 错误。 */
export interface LoadingView {
  kind: 'loading';
  episode: number;
  url: string;
  route: RouteDefinition | null;
  params: RouteParams;
  phase: 'module' | 'data';
  source: NavigationSource;
  attempt: number;
}

export interface ReadyView {
  kind: 'ready';
  episode: number;
  url: string;
  route: RouteDefinition;
  params: RouteParams;
  data: unknown;
  Component: Component;
  /** 本次就绪是否由重试恢复带来。 */
  recoveredByRetry: boolean;
}

export interface ErrorView {
  kind: 'error';
  episode: number;
  url: string;
  route: RouteDefinition | null;
  params: RouteParams;
  error: import('../errors/types').RouteError;
  /** 本轮导航已使用的重试次数。 */
  retriesUsed: number;
  maxRetries: number;
  exhausted: boolean;
  /** 重试请求进行中：面板保持挂载并展示内联进度。 */
  retrying: boolean;
  source: NavigationSource;
}

export type RouteView = LoadingView | ReadyView | ErrorView;

/** 历史适配器：浏览器实现与测试用内存实现共享同一接口。 */
export interface HistoryAdapter {
  readonly location: ParsedLocation;
  readonly length: number;
  push(url: string, state?: unknown): void;
  replace(url: string, state?: unknown): void;
  back(): void;
  reload(): void;
  subscribe(listener: () => void): () => void;
}

/** 解析 URL 字符串为规范位置；接受相对路径。 */
export function parseLocation(url: string, base?: string): ParsedLocation {
  const resolved = new URL(url, base ?? 'http://app.local/');
  const pathname = resolved.pathname || '/';
  const search = resolved.search;
  const hash = resolved.hash;
  return {
    pathname,
    search,
    hash,
    url: `${pathname}${search}`,
    query: new URLSearchParams(resolved.searchParams),
  };
}

/** 把路径模式编译为匹配函数。 */
export function compilePattern(pattern: string): (pathname: string) => RouteParams | null {
  const segments = pattern.split('/').filter(Boolean);
  return (pathname: string) => {
    const actual = pathname.split('/').filter(Boolean);
    if (segments.length !== actual.length) return null;
    const params: RouteParams = {};
    for (let i = 0; i < segments.length; i += 1) {
      const expected = segments[i];
      const actualSegment = decodeURIComponent(actual[i]);
      if (expected.startsWith(':')) {
        params[expected.slice(1)] = actualSegment;
      } else if (expected !== actualSegment) {
        return null;
      }
    }
    return params;
  };
}
