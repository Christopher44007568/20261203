import { describe, expect, it } from 'vitest';
import {
  DEFAULT_MACHINE_CONFIG,
  initialSnapshot,
  reduceConnectivity
} from '../src/lib/network/stateMachine';

const T = 1_000;

describe('connectivity state machine', () => {
  it('初始状态跟随浏览器 onLine', () => {
    expect(initialSnapshot(true).status).toBe('online');
    expect(initialSnapshot(false).status).toBe('offline');
  });

  it('浏览器离线进入 offline，重复 offline 事件不产生迁移', () => {
    let state = initialSnapshot(true);
    const first = reduceConnectivity(state, { type: 'browser-offline', at: T });
    state = first.snapshot;
    expect(first.transition?.to).toBe('offline');
    expect(state.canAutoRetry).toBe(false);

    const second = reduceConnectivity(state, { type: 'browser-offline', at: T + 1 });
    expect(second.transition).toBeNull();
    expect(second.snapshot.status).toBe('offline');
  });

  it('浏览器 online 只进入 reconnecting，需探测成功才确认恢复', () => {
    let state = initialSnapshot(false);
    state = reduceConnectivity(state, { type: 'browser-online', at: T }).snapshot;
    expect(state.status).toBe('reconnecting');
    expect(state.canAutoRetry).toBe(false);

    state = reduceConnectivity(state, {
      type: 'probe-ok',
      at: T + 10,
      latencyMs: 80
    }).snapshot;
    expect(state.status).toBe('online');
    expect(state.canAutoRetry).toBe(true);
  });

  it('探测失败达到阈值才升级为 reconnecting，避免抖动误报', () => {
    let state = initialSnapshot(true);
    const first = reduceConnectivity(state, { type: 'probe-failed', at: T });
    expect(first.transition).toBeNull();
    expect(first.snapshot.status).toBe('online');

    const second = reduceConnectivity(first.snapshot, {
      type: 'probe-failed',
      at: T + 1
    });
    expect(second.transition?.to).toBe('reconnecting');
    expect(second.snapshot.failedProbes).toBe(
      DEFAULT_MACHINE_CONFIG.failureThreshold
    );
  });

  it('探测成功但高延迟进入 slow，恢复后回到 online', () => {
    let state = initialSnapshot(true);
    state = reduceConnectivity(state, {
      type: 'probe-ok',
      at: T,
      latencyMs: 4500
    }).snapshot;
    expect(state.status).toBe('slow');

    state = reduceConnectivity(state, {
      type: 'probe-ok',
      at: T + 100,
      latencyMs: 120
    }).snapshot;
    expect(state.status).toBe('online');
  });

  it('离线期间的探测失败保持 offline，不产生重复迁移', () => {
    let state = initialSnapshot(false);
    const result = reduceConnectivity(state, { type: 'probe-failed', at: T });
    expect(result.transition).toBeNull();
    expect(result.snapshot.status).toBe('offline');
  });

  it('从 reconnecting 恢复到 slow 时也产生 recovered 迁移', () => {
    let state = initialSnapshot(true);
    state = reduceConnectivity(state, { type: 'probe-failed', at: T }).snapshot;
    state = reduceConnectivity(state, { type: 'probe-failed', at: T + 1 }).snapshot;

    const result = reduceConnectivity(state, {
      type: 'probe-ok',
      at: T + 2,
      latencyMs: 5000
    });
    expect(result.transition?.reason).toBe('recovered');
    expect(result.snapshot.status).toBe('slow');
  });
});
