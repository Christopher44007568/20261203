import type { PauseController } from './PauseController';

/**
 * 基于 requestAnimationFrame 的轻量 ticker。
 * 页面隐藏时浏览器自动停止 rAF，天然与 hidden 暂停对齐；
 * 每次回调都从控制器重新取快照，因此恢复后不会出现负值或跳帧。
 */
export class PauserTicker {
  private readonly controller: PauseController;
  private readonly callback: () => void;
  private frameId: number | null = null;
  private running = false;

  constructor(controller: PauseController, callback: () => void) {
    this.controller = controller;
    this.callback = callback;
  }

  start(): void {
    if (this.running || typeof requestAnimationFrame === 'undefined') return;
    this.running = true;
    const loop = (): void => {
      if (!this.running) return;
      if (!this.controller.getSnapshot().paused) this.callback();
      this.frameId = requestAnimationFrame(loop);
    };
    this.frameId = requestAnimationFrame(loop);
  }

  stop(): void {
    this.running = false;
    if (this.frameId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this.frameId);
    }
    this.frameId = null;
  }
}
