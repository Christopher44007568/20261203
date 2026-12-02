/**
 * 加载状态机：管理 skeleton 的“延迟出现 + 最小展示时长”。
 *
 * - 请求在 skeletonDelay 内结束：骨架从未出现，直接进入终态，杜绝快速加载闪烁。
 * - 骨架出现后：至少展示 minSkeleton 再切换终态，避免慢加载下一闪而过。
 * - 错误与成功走同一条防抖路径，重试复用同一套时序。
 */

export type LoadPhase = "idle" | "pending" | "success" | "error";

export interface ClockLike {
  now: () => number;
  setTimeout: (callback: () => void, delayMs: number) => number;
  clearTimeout: (handle: number) => void;
}

export interface LoadControllerOptions {
  /** 超过该时长仍未返回才允许显示骨架，默认 200ms */
  skeletonDelayMs?: number;
  /** 骨架一旦显示，至少展示多久，默认 400ms */
  minSkeletonMs?: number;
  clock?: ClockLike;
}

export interface LoadControllerHandlers {
  onShowSkeleton: () => void;
  onSuccess: () => void;
  onError: (error: Error) => void;
}

const defaultClock: ClockLike = {
  // 计时器内部维护单调基准，与 setTimeout 共享同一时间轴；
  // 不直接使用 Date.now()，保证与假定时器（vi.useFakeTimers）行为一致。
  ...((): ClockLike => {
    let base = 0;
    return {
      now: () => base,
      setTimeout: (callback, delayMs) =>
        setTimeout(() => {
          base += delayMs;
          callback();
        }, delayMs),
      clearTimeout: (handle) => clearTimeout(handle)
    };
  })()
};

export class LoadController {
  readonly skeletonDelayMs: number;
  readonly minSkeletonMs: number;
  private readonly clock: ClockLike;
  private readonly handlers: LoadControllerHandlers;

  private phase: LoadPhase = "idle";
  private requestId = 0;
  private showTimer: number | null = null;
  private settleTimer: number | null = null;
  private skeletonShownAt: number | null = null;

  constructor(handlers: LoadControllerHandlers, options: LoadControllerOptions = {}) {
    this.handlers = handlers;
    this.clock = options.clock ?? defaultClock;
    this.skeletonDelayMs = options.skeletonDelayMs ?? 200;
    this.minSkeletonMs = options.minSkeletonMs ?? 400;
  }

  get currentPhase(): LoadPhase {
    return this.phase;
  }

  get isSkeletonVisible(): boolean {
    return this.skeletonShownAt !== null;
  }

  /** 开始（或重试）一次加载。重复调用会让旧请求的回调全部失效。 */
  start(): number {
    this.cancelTimers();
    this.requestId += 1;
    this.phase = "pending";
    this.skeletonShownAt = null;

    const activeId = this.requestId;
    this.showTimer = this.clock.setTimeout(() => {
      if (activeId !== this.requestId || this.phase !== "pending") {
        return;
      }
      this.showTimer = null;
      this.skeletonShownAt = this.clock.now();
      this.handlers.onShowSkeleton();
    }, this.skeletonDelayMs);

    return activeId;
  }

  resolve(requestId?: number): void {
    if (!this.isActive(requestId)) {
      return;
    }
    this.phase = "success";
    this.settle(() => this.handlers.onSuccess());
  }

  reject(error: Error, requestId?: number): void {
    if (!this.isActive(requestId)) {
      return;
    }
    this.phase = "error";
    this.settle(() => this.handlers.onError(error));
  }

  /** 放弃当前请求与全部定时器（组件卸载时调用）。 */
  dispose(): void {
    this.requestId += 1;
    this.phase = "idle";
    this.cancelTimers();
    this.skeletonShownAt = null;
  }

  private isActive(requestId?: number): boolean {
    return requestId === undefined ? this.phase === "pending" : requestId === this.requestId;
  }

  private settle(commit: () => void): void {
    this.cancelShowTimer();

    // 骨架尚未出现：立即切换，骨架 DOM 从未激活，无闪烁。
    if (this.skeletonShownAt === null) {
      commit();
      return;
    }

    const elapsed = this.clock.now() - this.skeletonShownAt;
    const remaining = Math.max(0, this.minSkeletonMs - elapsed);
    if (remaining === 0) {
      commit();
      return;
    }

    const activeId = this.requestId;
    this.settleTimer = this.clock.setTimeout(() => {
      if (activeId !== this.requestId) {
        return;
      }
      this.settleTimer = null;
      commit();
    }, remaining);
  }

  private cancelShowTimer(): void {
    if (this.showTimer !== null) {
      this.clock.clearTimeout(this.showTimer);
      this.showTimer = null;
    }
  }

  private cancelTimers(): void {
    this.cancelShowTimer();
    if (this.settleTimer !== null) {
      this.clock.clearTimeout(this.settleTimer);
      this.settleTimer = null;
    }
  }
}
