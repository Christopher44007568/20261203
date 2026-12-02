import { PauseController, type PauseControllerOptions } from './PauseController';
import type { PauseEvent, PauserSnapshot } from './types';

/**
 * Svelte 5 runes 封装：以 $state 持有快照，
 * 组件中可直接 `pauser.snapshot.elapsedMs` 响应式读取。
 */
export class PauserStore {
  readonly controller: PauseController;
  snapshot = $state.raw<PauserSnapshot | null>(null);
  lastEvent = $state.raw<PauseEvent | null>(null);
  private readonly unsubscribe: () => void;

  constructor(options: PauseControllerOptions = {}) {
    this.controller = new PauseController(options);
    this.unsubscribe = this.controller.subscribe((event) => {
      this.snapshot = event.snapshot;
      this.lastEvent = event;
    });
  }

  start(): void {
    this.controller.start();
    this.snapshot = this.controller.getSnapshot();
  }

  pauseManual(): void {
    this.controller.pauseManual();
  }

  resumeManual(): void {
    this.controller.resumeManual();
  }

  /** 演示用：模拟一次系统休眠/恢复。 */
  simulateSleep(sleepMonoMs: number, sleepWallMs: number): void {
    const current = this.controller.getSnapshot();
    this.controller.tick(
      current.nowMono + sleepMonoMs,
      Date.now() + sleepWallMs,
    );
  }

  destroy(): void {
    this.unsubscribe();
    this.controller.destroy();
  }
}
