import type { PauseController } from './PauseController';

/**
 * 把 WAAPI 动画（或支持 pause/play 接口的对象）与暂停器绑定。
 * 任意原因暂停时动画冻结在当前帧，恢复时从同一帧继续，不跳变。
 */
export class AnimationCoordinator {
  private readonly controller: PauseController;
  private readonly animations: Animation[] = [];
  private readonly unsubscribe: () => void;

  constructor(controller: PauseController) {
    this.controller = controller;
    this.unsubscribe = controller.subscribe((event) => {
      if (event.type === 'pause') this.freeze();
      if (event.type === 'resume' && !event.snapshot.paused) this.unfreeze();
    });
  }

  register(animation: Animation): void {
    this.animations.push(animation);
    if (this.controller.getSnapshot().paused) {
      animation.pause();
    }
  }

  destroy(): void {
    this.unsubscribe();
    this.animations.length = 0;
  }

  private freeze(): void {
    this.animations.forEach((animation) => {
      if (animation.playState === 'running') animation.pause();
    });
  }

  private unfreeze(): void {
    this.animations.forEach((animation) => {
      if (animation.playState === 'paused') animation.play();
    });
  }
}
