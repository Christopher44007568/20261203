import { defaultClock, unionDuration, type ClockLike } from './clock';
import type {
  PauseEvent,
  PauseReason,
  PauseSegment,
  PauserListener,
  PauserSnapshot,
} from './types';

export interface PauseControllerOptions {
  clock?: ClockLike;
  /** 心跳间隔（毫秒），默认 1000 */
  heartbeatMs?: number;
  /** 判定系统休眠的墙上时间漂移阈值（毫秒），默认 20000 */
  sleepThresholdMs?: number;
  /** 是否自动监听 visibilitychange / pagehide，默认 true */
  autoVisibility?: boolean;
  /** 自定义定时器（测试用）；返回 null 则不启动真实心跳，仅能手动 tick */
  setIntervalFn?: (handler: () => void, ms: number) => ReturnType<typeof setInterval> | null;
  clearIntervalFn?: (handle: ReturnType<typeof setInterval>) => void;
}

export class PauseController {
  private readonly clock: ClockLike;
  private readonly heartbeatMs: number;
  private readonly sleepThresholdMs: number;
  private readonly setIntervalFn: NonNullable<PauseControllerOptions['setIntervalFn']>;
  private readonly clearIntervalFn: NonNullable<PauseControllerOptions['clearIntervalFn']>;
  private readonly listeners = new Set<PauserListener>();

  private timer: ReturnType<typeof setInterval> | null = null;
  private running = false;

  /** 有效运行时长锚点：anchor = 已累计有效时长（mono 基准） */
  private anchor = 0;
  /** 最近一次（重新）进入运行态时的单调时间 */
  private runStartMono = 0;
  private lastHeartbeatMono = 0;
  private lastHeartbeatWall = 0;

  private readonly active = new Set<PauseReason>();
  private segmentList: PauseSegment[] = [];

  constructor(options: PauseControllerOptions = {}) {
    this.clock = options.clock ?? defaultClock;
    this.heartbeatMs = options.heartbeatMs ?? 1000;
    this.sleepThresholdMs = options.sleepThresholdMs ?? 20_000;
    this.setIntervalFn =
      options.setIntervalFn ??
      ((handler, ms) => setInterval(handler, ms));
    this.clearIntervalFn =
      options.clearIntervalFn ??
      ((handle) => clearInterval(handle));
    if (options.autoVisibility ?? true) {
      this.bindVisibility();
    }
  }

  start(): void {
    if (this.running || typeof setInterval === 'undefined') return;
    this.running = true;
    const nowMono = this.clock.mono();
    this.anchor = 0;
    this.runStartMono = nowMono;
    this.lastHeartbeatMono = nowMono;
    this.lastHeartbeatWall = this.clock.wall();
    this.active.clear();
    this.segmentList = [];
    this.timer = this.setIntervalFn(() => this.heartbeat(), this.heartbeatMs);
    this.emitSnapshot();
  }

  destroy(): void {
    if (this.timer !== null) {
      this.clearIntervalFn(this.timer);
      this.timer = null;
    }
    this.running = false;
    this.unbindVisibility();
    this.listeners.clear();
  }

  /** 用户手动暂停；若系统/隐藏暂停仍在，暂停状态不会解除。 */
  pauseManual(): void {
    this.pause('manual');
  }

  /** 用户手动恢复；只移除 manual 原因。 */
  resumeManual(): void {
    this.resume('manual');
  }

  pause(reason: PauseReason): void {
    if (!this.running || this.active.has(reason)) return;
    const wasPaused = this.active.size > 0;
    const nowMono = this.clock.mono();
    if (!wasPaused) {
      this.anchor += nowMono - this.runStartMono;
      this.runStartMono = nowMono;
    }
    this.active.add(reason);
    const segment: PauseSegment = {
      reason,
      startMono: nowMono,
      endMono: null,
      startWall: this.clock.wall(),
      endWall: null,
      chargedMs: 0,
    };
    this.segmentList = [...this.segmentList, segment];
    this.emit('pause', reason);
  }

  resume(reason: PauseReason): void {
    if (!this.running || !this.active.has(reason)) return;
    const nowMono = this.clock.mono();
    this.active.delete(reason);
    this.closeSegment(reason, nowMono);
    if (this.active.size === 0) {
      this.runStartMono = nowMono;
      this.lastHeartbeatMono = nowMono;
      this.lastHeartbeatWall = this.clock.wall();
    }
    this.emit('resume', reason);
  }

  getSnapshot(): PauserSnapshot {
    const nowMono = this.clock.mono();
    const elapsedMs = this.computeElapsed(nowMono);
    const intervals: Array<[number, number]> = this.segmentList.map((segment) => [
      segment.startMono,
      segment.endMono ?? nowMono,
    ]);
    const pausedMs = unionDuration(intervals);
    return {
      paused: this.active.size > 0,
      activeReasons: [...this.active],
      elapsedMs: Math.max(0, elapsedMs),
      pausedMs: Math.max(0, pausedMs),
      nowMono,
      segments: this.segmentList,
    };
  }

  subscribe(listener: PauserListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** 测试/调试用：注入一次心跳时间，模拟休眠恢复。 */
  tick(monoOverride?: number, wallOverride?: number): void {
    this.heartbeat(monoOverride, wallOverride);
  }

  private heartbeat(monoOverride?: number, wallOverride?: number): void {
    if (!this.running) return;
    const nowMono = monoOverride ?? this.clock.mono();
    const nowWall = wallOverride ?? this.clock.wall();
    const previousMono = this.lastHeartbeatMono;
    const previousWall = this.lastHeartbeatWall;
    const wallGap = nowWall - previousWall;
    const monoGap = nowMono - previousMono;

    // 墙上时间比单调时钟多走出明显漂移，说明设备经历了挂起/休眠。
    // 后台定时器限流只会同时拖慢两个时钟，不会产生墙钟漂移。
    const drift = wallGap - monoGap;
    if (drift > this.sleepThresholdMs) {
      this.handleSleep(nowMono, nowWall, previousMono, previousWall);
    }
    this.lastHeartbeatMono = nowMono;
    this.lastHeartbeatWall = nowWall;
  }

  private handleSleep(
    nowMono: number,
    nowWall: number,
    previousMono: number,
    previousWall: number,
  ): void {
    const wasPaused = this.active.size > 0;
    if (!wasPaused) {
      // 兼容挂起期间单调时钟继续前进的平台：
      // 把休眠前的有效时长折叠进 anchor，sleep 区间再由 segments 并集扣除。
      this.anchor += previousMono - this.runStartMono;
      this.runStartMono = nowMono;
    }
    // 休眠区间统一由 segments 并集在快照中扣除；
    // anchor 折叠仅用于兼容挂起期间单调时钟继续前进的平台。
    this.active.add('sleep');
    const segment: PauseSegment = {
      reason: 'sleep',
      startMono: previousMono,
      endMono: nowMono,
      startWall: previousWall,
      endWall: nowWall,
      chargedMs: 0,
    };
    this.segmentList = [...this.segmentList, segment];
    this.emit('sleep-detected', 'sleep');
    this.active.delete('sleep');
    this.closeSegment('sleep', nowMono);
    this.emit('resume', 'sleep');
  }

  private closeSegment(reason: PauseReason, nowMono: number): void {
    let openIndex = -1;
    for (let index = this.segmentList.length - 1; index >= 0; index -= 1) {
      const segment = this.segmentList[index];
      if (segment.reason === reason && segment.endMono === null) {
        openIndex = index;
        break;
      }
    }
    if (openIndex === -1) return;
    const target = this.segmentList[openIndex];
    const endMono = Math.max(nowMono, target.startMono);
    const before = unionDuration(
      this.segmentList
        .filter((segment) => segment !== target)
        .map((segment) => [
          segment.startMono,
          segment.endMono ?? nowMono,
        ] as const),
    );
    const after = unionDuration([
      ...this.segmentList
        .filter((segment) => segment !== target)
        .map((segment) => [
          segment.startMono,
          segment.endMono ?? nowMono,
        ] as const),
      [target.startMono, endMono] as const,
    ]);
    const closed: PauseSegment = {
      ...target,
      endMono,
      endWall: this.clock.wall(),
      chargedMs: Math.max(0, after - before),
    };
    this.segmentList = this.segmentList.map((segment, index) =>
      index === openIndex ? closed : segment,
    );
  }

  private computeElapsed(nowMono: number): number {
    if (!this.running) return 0;
    if (this.active.size > 0) return this.anchor;
    return this.anchor + (nowMono - this.runStartMono);
  }

  private emit(type: PauseEvent['type'], reason: PauseReason): void {
    const snapshot = this.getSnapshot();
    const event: PauseEvent = { type, reason, snapshot };
    this.listeners.forEach((listener) => listener(event));
    if (type !== 'snapshot') {
      const snapshotEvent: PauseEvent = {
        type: 'snapshot',
        reason,
        snapshot,
      };
      this.listeners.forEach((listener) => listener(snapshotEvent));
    }
  }

  private emitSnapshot(): void {
    const snapshot = this.getSnapshot();
    this.listeners.forEach((listener) =>
      listener({ type: 'snapshot', reason: 'manual', snapshot }),
    );
  }

  private readonly onVisibility = (): void => {
    if (typeof document === 'undefined') return;
    if (document.visibilityState === 'hidden') {
      this.pause('hidden');
    } else if (document.visibilityState === 'visible') {
      this.resume('hidden');
    }
  };

  private readonly onPageHide = (): void => {
    this.pause('hidden');
  };

  private readonly onPageShow = (event: PageTransitionEvent): void => {
    this.resume('hidden');
    if (event.persisted) {
      // 从 bfcache 恢复时立即校准心跳，避免把后台停留误判为休眠。
      this.lastHeartbeatMono = this.clock.mono();
      this.lastHeartbeatWall = this.clock.wall();
    }
  };

  private bindVisibility(): void {
    if (typeof document === 'undefined' || typeof window === 'undefined') return;
    document.addEventListener('visibilitychange', this.onVisibility);
    window.addEventListener('pagehide', this.onPageHide);
    window.addEventListener('pageshow', this.onPageShow);
  }

  private unbindVisibility(): void {
    if (typeof document === 'undefined' || typeof window === 'undefined') return;
    document.removeEventListener('visibilitychange', this.onVisibility);
    window.removeEventListener('pagehide', this.onPageHide);
    window.removeEventListener('pageshow', this.onPageShow);
  }
}
