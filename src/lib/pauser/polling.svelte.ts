import type { PauseController } from './PauseController';
import type { PauseReason } from './types';

export interface PollingOptions<T> {
  /** 轮询函数；返回的数据会写入 lastData */
  task: () => Promise<T> | T;
  /** 轮询间隔（毫秒），默认 3000 */
  intervalMs?: number;
  /** 从暂停恢复后是否立即补一次轮询，默认 true */
  runOnResume?: boolean;
}

export interface PollingStats {
  totalRuns: number;
  inFlight: boolean;
  lastError: string | null;
  lastRunAt: number | null;
}

/**
 * 与 PauseController 协调的轮询器。
 * 暂停期间不发起任何新请求；恢复后重新对齐调度，杜绝瞬间连发。
 */
export class PollingCoordinator<T> {
  private readonly controller: PauseController;
  private readonly options: Required<Pick<PollingOptions<T>, 'intervalMs' | 'runOnResume'>> &
    Pick<PollingOptions<T>, 'task'>;
  private timer: ReturnType<typeof setInterval> | null = null;
  private disposed = false;
  private started = false;

  lastData = $state.raw<T | null>(null);
  stats = $state<PollingStats>({
    totalRuns: 0,
    inFlight: false,
    lastError: null,
    lastRunAt: null,
  });

  private readonly unsubscribe: () => void;

  constructor(controller: PauseController, options: PollingOptions<T>) {
    this.controller = controller;
    this.options = {
      task: options.task,
      intervalMs: options.intervalMs ?? 3000,
      runOnResume: options.runOnResume ?? true,
    };
    this.unsubscribe = controller.subscribe((event) => {
      if (event.type === 'pause') this.stopTimer();
      if (event.type === 'resume') this.handleResume(event.reason);
    });
  }

  start(): void {
    if (this.disposed) return;
    this.started = true;
    if (this.controller.getSnapshot().paused) return;
    this.restartTimer({ immediate: true });
  }

  destroy(): void {
    this.disposed = true;
    this.stopTimer();
    this.unsubscribe();
  }

  private handleResume(reason: PauseReason): void {
    if (!this.started) return;
    this.restartTimer({
      immediate: reason !== 'sleep' && this.options.runOnResume,
    });
  }

  private restartTimer({ immediate }: { immediate: boolean }): void {
    if (this.disposed) return;
    this.stopTimer();
    if (immediate) void this.runOnce();
    this.timer = setInterval(() => {
      void this.runOnce();
    }, this.options.intervalMs);
  }

  private stopTimer(): void {
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  private async runOnce(): Promise<void> {
    if (this.disposed || this.controller.getSnapshot().paused) return;
    this.stats.inFlight = true;
    try {
      const data = await this.options.task();
      if (this.disposed || this.controller.getSnapshot().paused) return;
      this.lastData = data;
      this.stats.totalRuns += 1;
      this.stats.lastError = null;
      this.stats.lastRunAt = Date.now();
    } catch (error) {
      this.stats.lastError = error instanceof Error ? error.message : String(error);
    } finally {
      this.stats.inFlight = false;
    }
  }
}
