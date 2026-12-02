import { AnimationCoordinator } from './pauser/animation.svelte';
import { PollingCoordinator } from './pauser/polling.svelte';
import { PauserStore } from './pauser/pauser.svelte';

export interface PollRow {
  id: number;
  at: number;
  status: string;
}

export class DemoSession {
  readonly pauser: PauserStore;
  readonly polling: PollingCoordinator<PollRow>;
  readonly animation: AnimationCoordinator;
  pollRows = $state.raw<PollRow[]>([]);

  constructor() {
    this.pauser = new PauserStore({
      heartbeatMs: 1_000,
      sleepThresholdMs: 20_000,
    });
    const controller = this.pauser.controller;
    this.animation = new AnimationCoordinator(controller);
    this.polling = new PollingCoordinator<PollRow>(controller, {
      intervalMs: 2_500,
      task: async () => {
        await new Promise((resolve) => setTimeout(resolve, 120));
        const row: PollRow = {
          id: this.polling.stats.totalRuns + 1,
          at: Date.now(),
          status: 'ok',
        };
        this.pollRows = [...this.pollRows.slice(-9), row];
        return row;
      },
    });
  }

  start(): void {
    this.pauser.start();
    this.polling.start();
  }

  destroy(): void {
    this.animation.destroy();
    this.polling.destroy();
    this.pauser.destroy();
  }
}
