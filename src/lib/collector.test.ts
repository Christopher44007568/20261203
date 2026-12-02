import { describe, expect, it } from 'vitest';
import {
  computeInp,
  createLiveBuffer,
  PerformanceCollector
} from './collector';
import { DEFAULT_BUDGET } from './budget';
import type { CollectorDeps } from './collector';
import type { InteractionSample } from './types';

function fakeDeps(page = '/home'): CollectorDeps {
  const entries: Record<string, PerformanceEntry[]> = {
    navigation: []
  };
  const perf = {
    now: () => 0,
    getEntriesByType: (type: string) => entries[type] ?? []
  } as unknown as Performance;
  return {
    performance: perf,
    getPage: () => page,
    now: () => 0
  };
}

describe('PerformanceCollector 页面级聚合', () => {
  it('按预算判定 ok / exceeded，无条目判定为 missing', () => {
    const collector = new PerformanceCollector('run_1', structuredClone(DEFAULT_BUDGET), fakeDeps());
    collector.pushLongTask('/home', 250, 10);
    collector.pushLongTask('/home', 80, 20);
    collector.pushLayoutShift('/home', 0.05, 30);
    collector.pushInteraction({
      page: '/home',
      type: 'click',
      startTime: 40,
      processingDuration: 30,
      interactionId: 7,
      duration: 90
    });

    const run = collector.aggregate('测试 A', null, 'running');
    expect(run.id).toBe('run_1');
    expect(run.pages).toHaveLength(1);
    const page = run.pages[0];
    expect(page.page).toBe('/home');
    expect(page.metrics.longTask.value).toBe(250);
    expect(page.metrics.longTask.status).toBe('exceeded');
    expect(page.metrics.cls.value).toBeCloseTo(0.05);
    expect(page.metrics.cls.status).toBe('ok');
    expect(page.metrics.inp.value).toBe(90);
    expect(page.metrics.inp.status).toBe('ok');
    expect(page.metrics.navDuration.status).toBe('missing');
    expect(page.longTaskCount).toBe(2);
  });

  it('多页面数据分别聚合，互不串扰', () => {
    const collector = new PerformanceCollector('run_2', structuredClone(DEFAULT_BUDGET), fakeDeps());
    collector.pushLongTask('/home', 100, 1);
    collector.pushLayoutShift('/cart', 0.3, 2);
    collector.pushInteraction({
      page: '/cart',
      type: 'keydown',
      startTime: 5,
      processingDuration: 10,
      interactionId: 3,
      duration: 260
    });
    const run = collector.aggregate('多页', null, 'running');
    expect(run.pages.map((p) => p.page)).toEqual(['/cart', '/home']);
    const cart = run.pages.find((p) => p.page === '/cart');
    expect(cart?.metrics.cls.status).toBe('exceeded');
    expect(cart?.metrics.inp.status).toBe('exceeded');
    expect(cart?.metrics.longTask.status).toBe('missing');
    const home = run.pages.find((p) => p.page === '/home');
    expect(home?.metrics.cls.status).toBe('missing');
  });

  it('采集失败与缺少采集分别标记为 failed / missing', () => {
    const collector = new PerformanceCollector('run_3', structuredClone(DEFAULT_BUDGET), fakeDeps());
    collector.pushFailure('longTask', 'PerformanceObserver 回调抛出异常');
    const run = collector.aggregate('失败用例', null, 'failed');
    expect(run.failures).toHaveLength(1);
    const page = run.pages[0];
    expect(page.metrics.longTask.status).toBe('failed');
    expect(page.metrics.longTask.reason).toContain('采集失败');
    expect(page.metrics.cls.status).toBe('missing');
    expect(page.metrics.cls.reason).toContain('未采集到');
  });

  it('拒绝混入其他会话的 LiveBuffer', () => {
    const foreign = createLiveBuffer('run_other');
    expect(
      () => new PerformanceCollector('run_4', structuredClone(DEFAULT_BUDGET), fakeDeps(), foreign)
    ).toThrow(/拒绝混入/);
  });

  it('恢复同一会话缓冲后继续累积，不产生新记录', () => {
    const buffer = createLiveBuffer('run_5');
    buffer.longTasksByPage['/home'] = [{ duration: 120, startTime: 1 }];
    const collector = new PerformanceCollector('run_5', structuredClone(DEFAULT_BUDGET), fakeDeps(), buffer);
    collector.pushLongTask('/home', 90, 2);
    const run = collector.aggregate('恢复', null, 'running');
    expect(run.id).toBe('run_5');
    expect(run.pages[0].metrics.longTask.value).toBe(120);
    expect(run.pages[0].longTaskCount).toBe(2);
  });
});

describe('computeInp', () => {
  it('同一 interactionId 取最大 duration，整体取最差交互', () => {
    const samples: InteractionSample[] = [
      { id: 'a', page: '/', type: 'pointerdown', startTime: 1, processingDuration: 1, interactionId: 1, duration: 80 },
      { id: 'b', page: '/', type: 'click', startTime: 2, processingDuration: 1, interactionId: 1, duration: 120 },
      { id: 'c', page: '/', type: 'keydown', startTime: 3, processingDuration: 1, interactionId: 2, duration: 50 },
      { id: 'd', page: '/', type: 'click', startTime: 4, processingDuration: 1, interactionId: 0, duration: 30 }
    ];
    expect(computeInp(samples)).toBe(120);
  });
});
