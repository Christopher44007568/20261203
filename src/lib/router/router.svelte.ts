import { classifyError } from '../errors/classify';
import { ResourceNotFoundError, type RouteError } from '../errors/types';
import { RetryBudget } from '../recovery/retryPolicy';
import { auth } from '../demo/auth.svelte';
import { routes } from '../routes';
import { browserHistory } from './history';
import {
  parseLocation,
  type ErrorView,
  type HistoryAdapter,
  type LoadingView,
  type NavigationSource,
  type ReadyView,
  type RouteDefinition,
  type RouteParams,
  type RouteView,
} from './types';
import type { Component } from 'svelte';

export interface RouterAuth {
  role: string;
}

export interface RouterOptions {
  maxRetries?: number;
}

/**
 * 路由级错误恢复状态机。
 *
 * 设计要点：
 * - 路由模块通过 RouteDefinition.loadComponent 懒加载，重试时重新调用该函数，
 *   因此只刷新失败模块；AppShell（导航/页头/页脚）始终挂载，不参与重绘。
 * - 每次新导航（首次进入、push、popstate）重置重试预算；同一错误轮次内
 *   最多重试 maxRetries 次，耗尽后停止并提供整应用重载。
 * - 错误本身不产生额外历史条目：失败路由就是当前 history entry，
 *   浏览器后退回到上一条记录；重试完全不触碰历史。
 */
export class Router {
  state = $state<RouteView>({
    kind: 'loading',
    episode: 0,
    url: '/',
    route: null,
    params: {},
    phase: 'module',
    source: 'initial',
    attempt: 0,
  });

  private readonly budget: RetryBudget;
  private readonly history: HistoryAdapter;
  private readonly routes: RouteDefinition[];
  private readonly auth: RouterAuth;

  private unsubscribe: (() => void) | null = null;
  private abortController: AbortController | null = null;
  private runSeq = 0;
  private episodeSeq = 0;
  private currentEpisode = 0;

  constructor(
    routes: RouteDefinition[],
    history: HistoryAdapter = browserHistory,
    auth: RouterAuth = { role: 'viewer' },
    options: RouterOptions = {},
  ) {
    this.routes = routes;
    this.history = history;
    this.auth = auth;
    this.budget = new RetryBudget(options.maxRetries);
  }

  /** 订阅浏览器历史并加载当前位置（应用启动时调用一次）。 */
  start(): void {
    if (this.unsubscribe) return;
    this.unsubscribe = this.history.subscribe(this.handlePopState);
    const url = this.history.location.url || '/';
    void this.loadUrl(url, { source: 'initial' });
  }

  /** 停止监听并中止在途加载（主要用于测试）。 */
  stop(): void {
    this.unsubscribe?.();
    this.unsubscribe = null;
    this.abortController?.abort();
  }

  /** 链接导航：写入历史后加载目标路由。 */
  navigate(to: string): void {
    const target = parseLocation(to).url;
    if (target === this.history.location.url) {
      void this.loadUrl(target, { source: 'push' });
      return;
    }
    this.history.push(target);
    void this.loadUrl(target, { source: 'push' });
  }

  /** 错误面板“回退”：优先浏览器历史后退；无历史时安全回到首页。 */
  goBack(): void {
    if (this.history.length > 1) {
      this.history.back();
    } else {
      this.navigate('/');
    }
  }

  /** 错误面板“回到首页”。 */
  goHome(): void {
    if (this.history.location.url === '/') {
      void this.loadUrl('/', { source: 'push' });
    } else {
      this.navigate('/');
    }
  }

  /** 错误面板“重试”：仅重跑当前失败路由的模块 + 数据流水线。 */
  retry(): void {
    const current = this.state;
    if (current.kind !== 'error' || current.retrying) return;
    if (!this.budget.canRetry()) return;
    if (!this.budget.recordRetry()) return;

    this.state = { ...current, retrying: true };
    void this.loadUrl(current.url, {
      source: 'retry',
      episode: current.episode,
    });
  }

  /** 重试耗尽后的最终恢复手段：整应用重载（用于分片失效等极端情况）。 */
  reloadApp(): void {
    this.history.reload();
  }

  /** 测试辅助：当前重试快照。 */
  getRetrySnapshot() {
    return this.budget.snapshot();
  }

  private handlePopState = (): void => {
    const url = this.history.location.url;
    void this.loadUrl(url, { source: 'popstate' });
  };

  private matchRoute(pathname: string): RouteDefinition | null {
    for (const route of this.routes) {
      if (route.match(pathname)) return route;
    }
    return null;
  }

  private async loadUrl(
    rawUrl: string,
    options: { source: NavigationSource; episode?: number },
  ): Promise<void> {
    const url = parseLocation(rawUrl).url;
    const location = parseLocation(url);
    const isRetry = options.source === 'retry';

    if (!isRetry) this.budget.reset();

    const episode = isRetry ? (options.episode ?? this.currentEpisode) : ++this.episodeSeq;
    this.currentEpisode = episode;

    this.abortController?.abort();
    const controller = new AbortController();
    this.abortController = controller;
    const runId = ++this.runSeq;

    const route = this.matchRoute(location.pathname);
    const params: RouteParams = route ? (route.match(location.pathname) ?? {}) : {};

    if (isRetry && this.state.kind === 'error') {
      this.state = { ...this.state, retrying: true };
    } else {
      const loading: LoadingView = {
        kind: 'loading',
        episode,
        url,
        route,
        params,
        phase: 'module',
        source: options.source,
        attempt: this.budget.used,
      };
      this.state = loading;
    }

    let component: Component | null = null;
    let data: unknown;

    try {
      if (!route) {
        throw new ResourceNotFoundError(`未找到路径 ${location.pathname} 对应的页面`, {
          routePath: url,
          details: { pathname: location.pathname },
        });
      }

      const module = await route.loadComponent();
      if (this.isStale(runId, controller)) return;
      component = module.default;

      if (route.load) {
        if (this.state.kind === 'loading') {
          this.state = { ...this.state, phase: 'data' };
        }
        data = await route.load({
          params,
          query: location.query,
          signal: controller.signal,
          auth: this.auth,
        });
        if (this.isStale(runId, controller)) return;
      }

      const ready: ReadyView = {
        kind: 'ready',
        episode,
        url,
        route,
        params,
        data,
        Component: component,
        recoveredByRetry: isRetry,
      };
      this.state = ready;
    } catch (caught) {
      if (this.isStale(runId, controller)) return;
      const routeError: RouteError = classifyError(caught, {
        routePath: url,
        attempt: this.budget.used,
      });
      const errorView: ErrorView = {
        kind: 'error',
        episode,
        url,
        route,
        params,
        error: routeError,
        retriesUsed: this.budget.used,
        maxRetries: this.budget.max,
        exhausted: this.budget.exhausted,
        retrying: false,
        source: options.source,
      };
      this.state = errorView;
    }
  }

  private isStale(runId: number, controller: AbortController): boolean {
    return runId !== this.runSeq || controller.signal.aborted;
  }
}

/** 应用唯一路由实例：注册全部演示路由，使用浏览器历史与响应式身份状态。 */
export const router = new Router(routes, browserHistory, auth);
