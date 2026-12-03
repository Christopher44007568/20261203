import { describe, expect, it, vi } from 'vitest';
import type { Component } from 'svelte';
import { Router } from './router.svelte';
import { MemoryHistoryAdapter } from './history';
import { compilePattern, type RouteDefinition } from './types';
import { ForbiddenError } from '../errors/types';

// Svelte 组件在运行时是函数；$state 不会代理函数，因此引用相等可保持。
const FakeComponent = (() => ({ name: 'FakePage' })) as unknown as Component;

async function flush(times = 10): Promise<void> {
  for (let i = 0; i < times; i += 1) {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
}

async function expectStateKind(
  router: Router,
  kind: 'loading' | 'ready' | 'error',
): Promise<void> {
  for (let i = 0; i < 50; i += 1) {
    if (router.state.kind === kind) return;
    await new Promise((resolve) => setTimeout(resolve, 2));
  }
  throw new Error(`等待路由状态 ${kind} 超时，当前为 ${router.state.kind}`);
}

/** 等待重试流水线落定：error 视图的 retrying 回到 false。 */
async function expectErrorSettled(router: Router): Promise<void> {
  for (let i = 0; i < 50; i += 1) {
    const state = router.state;
    if (state.kind === 'error' && !state.retrying) return;
    await new Promise((resolve) => setTimeout(resolve, 2));
  }
  throw new Error(`等待错误态落定超时，当前为 ${router.state.kind}`);
}

function createRouter(
  routes: RouteDefinition[],
  history: MemoryHistoryAdapter = new MemoryHistoryAdapter(),
): Router {
  return new Router(routes, history, { role: 'viewer' });
}

function route(partial: Partial<RouteDefinition> & Pick<RouteDefinition, 'pattern' | 'name'>): RouteDefinition {
  return {
    title: partial.name,
    match: compilePattern(partial.pattern),
    loadComponent: vi.fn(async () => ({ default: FakeComponent })),
    ...partial,
  } as RouteDefinition;
}

describe('Router 导航与错误分类流水线', () => {
  it('启动时加载当前位置并进入 ready', async () => {
    const home = route({ pattern: '/', name: 'home' });
    const router = createRouter([home]);
    router.start();
    await expectStateKind(router, 'ready');
    expect(router.state.kind).toBe('ready');
    if (router.state.kind === 'ready') {
      expect(router.state.route.name).toBe('home');
      expect(router.state.Component).toBe(FakeComponent);
    }
    router.stop();
  });

  it('未匹配路径产生 not-found 错误视图且 route 为 null', async () => {
    const router = createRouter([route({ pattern: '/', name: 'home' })]);
    router.start();
    await expectStateKind(router, 'ready');

    router.navigate('/does-not-exist');
    await expectStateKind(router, 'error');
    expect(router.state.kind).toBe('error');
    if (router.state.kind === 'error') {
      expect(router.state.error.kind).toBe('not-found');
      expect(router.state.route).toBeNull();
      expect(router.state.url).toBe('/does-not-exist');
    }
    router.stop();
  });

  it('模块动态导入失败分类为 module-load，且错误不增加额外历史条目', async () => {
    const history = new MemoryHistoryAdapter();
    const moduleLoader = vi.fn(async () => {
      throw new TypeError(
        'Failed to fetch dynamically imported module: http://127.0.0.1:5173/chunk-x.js',
      );
    });
    const failing = route({ pattern: '/fail-module', name: 'fail-module', loadComponent: moduleLoader });
    const home = route({ pattern: '/', name: 'home' });
    const router = createRouter([home, failing], history);
    router.start();
    await expectStateKind(router, 'ready');

    const lengthBefore = history.length;
    router.navigate('/fail-module');
    await expectStateKind(router, 'error');

    expect(history.location.url).toBe('/fail-module');
    expect(history.length).toBe(lengthBefore + 1);
    if (router.state.kind === 'error') {
      expect(router.state.error.kind).toBe('module-load');
      expect(router.state.retriesUsed).toBe(0);
      expect(router.state.exhausted).toBe(false);
      expect(router.state.maxRetries).toBe(3);
    }
    expect(moduleLoader).toHaveBeenCalledTimes(1);
    router.stop();
  });

  it('loader 抛出 403 归类为 forbidden；抛出 404 归类为 not-found', async () => {
    const forbidden = route({
      pattern: '/admin',
      name: 'admin',
      load: async () => {
        throw new ForbiddenError('需要管理员', { status: 403 });
      },
    });
    const missing = route({
      pattern: '/projects/:id',
      name: 'project',
      load: async ({ params }) => {
        const error = new Error(`项目 ${params.id} 不存在`);
        (error as Error & { status?: number }).status = 404;
        throw error;
      },
    });
    const router = createRouter([route({ pattern: '/', name: 'home' }), forbidden, missing]);
    router.start();
    await expectStateKind(router, 'ready');

    router.navigate('/admin');
    await expectStateKind(router, 'error');
    expect(router.state.kind === 'error' && router.state.error.kind).toBe('forbidden');

    router.navigate('/projects/999');
    await expectStateKind(router, 'error');
    expect(router.state.kind === 'error' && router.state.error.kind).toBe('not-found');
    if (router.state.kind === 'error') {
      expect(router.state.params.id).toBe('999');
    }
    router.stop();
  });
});

describe('Router 重试预算与“只刷新失败模块”', () => {
  it('重试重新调用失败路由的模块加载器，成功后进入 ready 并标记 recoveredByRetry', async () => {
    let calls = 0;
    const flakyLoader = vi.fn(async () => {
      calls += 1;
      if (calls <= 2) {
        const error = new Error('Failed to fetch dynamically imported module: /flaky.js') as Error & {
          name: string;
        };
        error.name = 'ChunkLoadError';
        throw error;
      }
      return { default: FakeComponent };
    });
    const flaky = route({ pattern: '/flaky', name: 'flaky', loadComponent: flakyLoader });
    const router = createRouter([route({ pattern: '/', name: 'home' }), flaky]);
    router.start();
    await expectStateKind(router, 'ready');

    router.navigate('/flaky');
    await expectStateKind(router, 'error');
    expect(flakyLoader).toHaveBeenCalledTimes(1);

    router.retry();
    await expectErrorSettled(router);
    expect(flakyLoader).toHaveBeenCalledTimes(2);
    expect(router.state.kind === 'error' && router.state.retriesUsed).toBe(1);

    router.retry();
    await expectStateKind(router, 'ready');
    expect(flakyLoader).toHaveBeenCalledTimes(3);
    expect(router.state.kind === 'ready' && router.state.recoveredByRetry).toBe(true);
    router.stop();
  });

  it('连续失败达到 3 次重试后封顶，不再发起新的重试，且重试不写历史', async () => {
    const history = new MemoryHistoryAdapter();
    const alwaysFailing = vi.fn(async () => {
      throw new Error('ChunkLoadError: Loading chunk stuck failed.');
    });
    const stuck = route({ pattern: '/stuck', name: 'stuck', loadComponent: alwaysFailing });
    const router = createRouter([route({ pattern: '/', name: 'home' }), stuck], history);
    router.start();
    await expectStateKind(router, 'ready');

    router.navigate('/stuck');
    await expectStateKind(router, 'error');
    const historyLengthAtError = history.length;

    for (let attempt = 1; attempt <= 3; attempt += 1) {
      router.retry();
      await expectErrorSettled(router);
      expect(router.state.kind === 'error' && router.state.retriesUsed).toBe(attempt);
    }

    expect(router.state.kind === 'error' && router.state.exhausted).toBe(true);
    expect(alwaysFailing).toHaveBeenCalledTimes(4);
    expect(history.length).toBe(historyLengthAtError);

    // 封顶后再点重试：被预算与状态守卫拒绝。
    router.retry();
    await flush();
    expect(alwaysFailing).toHaveBeenCalledTimes(4);

    // 最终恢复手段走整应用重载适配器。
    router.reloadApp();
    expect(history.reloadCalls).toBe(1);
    router.stop();
  });

  it('新的导航重置重试预算', async () => {
    const stuck = route({
      pattern: '/stuck',
      name: 'stuck',
      loadComponent: vi.fn(async () => {
        throw new Error('ChunkLoadError failed');
      }),
    });
    const home = route({ pattern: '/', name: 'home' });
    const router = createRouter([home, stuck]);
    router.start();
    await expectStateKind(router, 'ready');

    router.navigate('/stuck');
    await expectStateKind(router, 'error');
    router.retry();
    await expectErrorSettled(router);
    expect(router.getRetrySnapshot().used).toBe(1);

    router.navigate('/');
    await expectStateKind(router, 'ready');
    expect(router.getRetrySnapshot().used).toBe(0);
    router.stop();
  });

  it('重试进行中重复调用被守卫拦截，不会并发消耗预算', async () => {
    const rejectingLoader = vi.fn(async () => {
      throw new Error('module boom');
    });
    const failing = route({ pattern: '/failing', name: 'failing', loadComponent: rejectingLoader });
    const router = createRouter([route({ pattern: '/', name: 'home' }), failing]);
    router.start();
    await expectStateKind(router, 'ready');
    router.navigate('/failing');
    await expectStateKind(router, 'error');

    router.retry();
    router.retry();
    await expectErrorSettled(router);
    expect(router.getRetrySnapshot().used).toBe(1);
    expect(rejectingLoader).toHaveBeenCalledTimes(2);
    router.stop();
  });
});

describe('Router 回退 / 首页与 popstate 历史', () => {
  it('goBack 在有历史条目时调用 history.back，popstate 后加载上一页', async () => {
    const history = new MemoryHistoryAdapter();
    const forbidden = route({
      pattern: '/admin',
      name: 'admin',
      load: async () => {
        throw new ForbiddenError('禁止');
      },
    });
    const home = route({ pattern: '/', name: 'home' });
    const router = createRouter([home, forbidden], history);
    router.start();
    await expectStateKind(router, 'ready');

    router.navigate('/admin');
    await expectStateKind(router, 'error');
    expect(history.location.url).toBe('/admin');

    router.goBack();
    await expectStateKind(router, 'ready');
    expect(history.location.url).toBe('/');
    expect(router.state.kind === 'ready' && router.state.route.name).toBe('home');
    router.stop();
  });

  it('直接进入错误路由（历史长度为 1）时 goBack 安全导航到首页', async () => {
    const history = new MemoryHistoryAdapter();
    history.replace('/admin');
    const forbidden = route({
      pattern: '/admin',
      name: 'admin',
      load: async () => {
        throw new ForbiddenError('禁止');
      },
    });
    const router = createRouter([route({ pattern: '/', name: 'home' }), forbidden], history);
    router.start();
    await expectStateKind(router, 'error');
    expect(history.length).toBe(1);

    router.goBack();
    await expectStateKind(router, 'ready');
    expect(history.location.url).toBe('/');
    expect(history.length).toBe(2);
    router.stop();
  });

  it('浏览器 popstate（用户按后退）触发对应路由加载', async () => {
    const history = new MemoryHistoryAdapter();
    const missing = route({
      pattern: '/projects/:id',
      name: 'project',
      load: async () => {
        throw new Error('404 Not Found');
      },
    });
    const router = createRouter([route({ pattern: '/', name: 'home' }), missing], history);
    router.start();
    await expectStateKind(router, 'ready');

    router.navigate('/projects/999');
    await expectStateKind(router, 'error');

    history.back();
    await expectStateKind(router, 'ready');
    expect(history.location.url).toBe('/');
    router.stop();
  });

  it('goHome 从错误页推送首页路由', async () => {
    const history = new MemoryHistoryAdapter();
    const stuck = route({
      pattern: '/stuck',
      name: 'stuck',
      loadComponent: vi.fn(async () => {
        throw new Error('ChunkLoadError x');
      }),
    });
    const router = createRouter([route({ pattern: '/', name: 'home' }), stuck], history);
    router.start();
    await expectStateKind(router, 'ready');

    router.navigate('/stuck');
    await expectStateKind(router, 'error');
    router.goHome();
    await expectStateKind(router, 'ready');
    expect(history.location.url).toBe('/');
    router.stop();
  });
});
