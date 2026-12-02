import { afterEach, describe, expect, it, vi } from 'vitest';
import { PauseController } from './PauseController';
import { PollingCoordinator } from './polling.svelte';

function createController(): PauseController {
  const controller = new PauseController({
    autoVisibility: false,
    setIntervalFn: () => null,
    clearIntervalFn: () => undefined,
  });
  controller.start();
  return controller;
}

describe('PollingCoordinator', () => {
  afterEach(() => vi.restoreAllMocks());

  it('启动时立即轮询一次', async () => {
    const controller = createController();
    const task = vi.fn(async () => 'ok');
    const polling = new PollingCoordinator(controller, { task, intervalMs: 1000 });
    polling.start();
    await Promise.resolve();
    await Promise.resolve();
    expect(task).toHaveBeenCalledTimes(1);
    polling.destroy();
    controller.destroy();
  });

  it('暂停期间不发起新请求，恢复后只补一次', async () => {
    const controller = createController();
    const task = vi.fn(async () => 'ok');
    const polling = new PollingCoordinator(controller, {
      task,
      intervalMs: 1000,
    });
    polling.start();
    await Promise.resolve();
    await Promise.resolve();
    expect(task).toHaveBeenCalledTimes(1);

    controller.pauseManual();
    polling.start();
    await Promise.resolve();
    expect(task).toHaveBeenCalledTimes(1);

    controller.resumeManual();
    await Promise.resolve();
    await Promise.resolve();
    expect(task).toHaveBeenCalledTimes(2);
    polling.destroy();
    controller.destroy();
  });

  it('任务抛错时记录错误且不中断后续轮询', async () => {
    const controller = createController();
    let shouldFail = true;
    const task = vi.fn(async () => {
      if (shouldFail) {
        shouldFail = false;
        throw new Error('network down');
      }
      return 'recovered';
    });
    const polling = new PollingCoordinator(controller, { task, intervalMs: 1000 });
    polling.start();
    await Promise.resolve();
    await Promise.resolve();
    expect(polling.stats.lastError).toBe('network down');
    polling.start();
    await Promise.resolve();
    await Promise.resolve();
    expect(polling.stats.lastError).toBeNull();
    expect(polling.lastData).toBe('recovered');
    polling.destroy();
    controller.destroy();
  });
});
