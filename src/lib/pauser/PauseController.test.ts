import { describe, expect, it, vi } from 'vitest';
import { PauseController } from './PauseController';
import type { ClockLike } from './clock';
import type { PauseEvent } from './types';

function createClock(): ClockLike & {
  advance: (monoMs: number, wallMs?: number) => void;
} {
  let mono = 100_000;
  let wall = 1_700_000_000_000;
  return {
    mono: () => mono,
    wall: () => wall,
    advance(monoMs, wallMs = monoMs) {
      mono += monoMs;
      wall += wallMs;
    },
  };
}

function createController(clock: ClockLike) {
  const controller = new PauseController({
    clock,
    heartbeatMs: 1_000,
    sleepThresholdMs: 5_000,
    autoVisibility: false,
    setIntervalFn: () => null,
    clearIntervalFn: () => undefined,
  });
  controller.start();
  return controller;
}

describe('PauseController 基础计时', () => {
  it('运行中 elapsed 单调递增且永不为负', () => {
    const clock = createClock();
    const controller = createController(clock);
    let previous = controller.getSnapshot().elapsedMs;
    for (let index = 0; index < 10; index += 1) {
      clock.advance(250);
      const current = controller.getSnapshot().elapsedMs;
      expect(current).toBeGreaterThanOrEqual(previous);
      expect(current).toBeGreaterThanOrEqual(0);
      previous = current;
    }
    expect(previous).toBe(2_500);
  });

  it('手动暂停期间 elapsed 冻结，恢复后不跳跃', () => {
    const clock = createClock();
    const controller = createController(clock);
    clock.advance(2_000);
    controller.pauseManual();
    const frozen = controller.getSnapshot().elapsedMs;
    clock.advance(5_000);
    expect(controller.getSnapshot().elapsedMs).toBe(frozen);
    expect(controller.getSnapshot().activeReasons).toEqual(['manual']);
    controller.resumeManual();
    expect(controller.getSnapshot().elapsedMs).toBe(frozen);
    clock.advance(1_000);
    expect(controller.getSnapshot().elapsedMs).toBe(3_000);
  });

  it('多原因暂停按原因区分，手动恢复不解除隐藏暂停', () => {
    const clock = createClock();
    const controller = createController(clock);
    controller.pause('hidden');
    controller.pauseManual();
    expect(controller.getSnapshot().activeReasons).toHaveLength(2);
    controller.resumeManual();
    expect(controller.getSnapshot().paused).toBe(true);
    expect(controller.getSnapshot().activeReasons).toEqual(['hidden']);
    controller.resume('hidden');
    expect(controller.getSnapshot().paused).toBe(false);
  });

  it('重叠暂停区间的暂停时长只扣除一次', () => {
    const clock = createClock();
    const controller = createController(clock);
    clock.advance(1_000);
    controller.pause('hidden');
    clock.advance(2_000);
    controller.pauseManual();
    clock.advance(3_000);
    controller.resume('hidden');
    clock.advance(1_000);
    controller.resumeManual();
    const snapshot = controller.getSnapshot();
    expect(snapshot.pausedMs).toBe(6_000);
    expect(snapshot.elapsedMs).toBe(1_000);
  });
});

describe('系统休眠检测', () => {
  it('心跳发现墙钟漂移时记录 sleep 区间且 elapsed 不包含休眠时长', () => {
    const clock = createClock();
    const controller = createController(clock);
    clock.advance(3_000);
    controller.tick();
    // 休眠期间单调时钟冻结、墙上时间前进 30s
    clock.advance(0, 30_000);
    controller.tick();
    const snapshot = controller.getSnapshot();
    expect(snapshot.paused).toBe(false);
    expect(snapshot.segments.some((segment) => segment.reason === 'sleep')).toBe(true);
    expect(snapshot.elapsedMs).toBe(3_000);
  });

  it('普通后台定时器限流（双时钟同步）不会误判为休眠', () => {
    const clock = createClock();
    const controller = createController(clock);
    clock.advance(3_000);
    clock.advance(10_000, 10_000);
    controller.tick();
    expect(
      controller.getSnapshot().segments.some((segment) => segment.reason === 'sleep'),
    ).toBe(false);
  });

  it('休眠恢复后继续计时，elapsed 单调不出现负值或跳跃', () => {
    const clock = createClock();
    const controller = createController(clock);
    clock.advance(2_000);
    controller.tick();
    clock.advance(0, 20_000);
    controller.tick();
    const afterSleep = controller.getSnapshot().elapsedMs;
    expect(afterSleep).toBe(2_000);
    clock.advance(2_000);
    expect(controller.getSnapshot().elapsedMs).toBe(4_000);
  });

  it('暂停期间发生休眠不会重复扣除时间', () => {
    const clock = createClock();
    const controller = createController(clock);
    clock.advance(1_000);
    controller.pauseManual();
    clock.advance(2_000);
    controller.tick();
    clock.advance(0, 20_000);
    controller.tick();
    clock.advance(1_000);
    controller.resumeManual();
    const snapshot = controller.getSnapshot();
    expect(snapshot.elapsedMs).toBe(1_000);
    expect(snapshot.segments.map((segment) => segment.reason)).toContain('sleep');
  });
});

describe('事件与日志', () => {
  it('派发 pause/resume/sleep 事件并携带原因与快照', () => {
    const clock = createClock();
    const controller = createController(clock);
    const events: PauseEvent[] = [];
    controller.subscribe((event) => {
      if (event.type !== 'snapshot') events.push(event);
    });
    controller.pauseManual();
    controller.resumeManual();
    expect(events.map((event) => `${event.type}:${event.reason}`)).toEqual([
      'pause:manual',
      'resume:manual',
    ]);
    expect(events[0].snapshot.paused).toBe(true);
  });

  it('重复 pause/resume 同一原因是幂等的', () => {
    const clock = createClock();
    const controller = createController(clock);
    const listener = vi.fn();
    controller.subscribe(listener);
    listener.mockClear();
    controller.pauseManual();
    controller.pauseManual();
    controller.resumeManual();
    controller.resumeManual();
    const pauseCalls = listener.mock.calls.filter(
      ([event]) => event.type === 'pause',
    );
    const resumeCalls = listener.mock.calls.filter(
      ([event]) => event.type === 'resume',
    );
    expect(pauseCalls).toHaveLength(1);
    expect(resumeCalls).toHaveLength(1);
  });
});
