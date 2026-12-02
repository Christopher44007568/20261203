import { describe, expect, it, vi } from "vitest";
import { LoadController, type ClockLike } from "../src/core/load-controller.js";

interface Timer {
  id: number;
  fireAt: number;
  callback: () => void;
}

function createManualClock(): ClockLike & { advance: (ms: number) => void } {
  let current = 0;
  let nextId = 1;
  const timers: Timer[] = [];

  return {
    now: () => current,
    setTimeout: (callback, delayMs) => {
      const id = nextId++;
      timers.push({ id, fireAt: current + delayMs, callback });
      return id;
    },
    clearTimeout: (handle) => {
      const index = timers.findIndex((timer) => timer.id === handle);
      if (index >= 0) {
        timers.splice(index, 1);
      }
    },
    advance: (ms) => {
      const until = current + ms;
      while (true) {
        const due = timers
          .filter((timer) => timer.fireAt <= until)
          .sort((a, b) => a.fireAt - b.fireAt);
        if (due.length === 0) {
          break;
        }
        const [next] = due;
        if (!next) {
          break;
        }
        current = next.fireAt;
        const index = timers.indexOf(next);
        timers.splice(index, 1);
        next.callback();
      }
      current = until;
    }
  };
}

function createController(clock: ClockLike) {
  const handlers = {
    onShowSkeleton: vi.fn(),
    onSuccess: vi.fn(),
    onError: vi.fn()
  };
  const controller = new LoadController(handlers, {
    clock,
    skeletonDelayMs: 200,
    minSkeletonMs: 400
  });
  return { controller, handlers };
}

describe("LoadController", () => {
  it("快速成功时骨架从不出现，立即成功", () => {
    const clock = createManualClock();
    const { controller, handlers } = createController(clock);

    const id = controller.start();
    clock.advance(100);
    controller.resolve(id);

    expect(handlers.onShowSkeleton).not.toHaveBeenCalled();
    expect(handlers.onSuccess).toHaveBeenCalledTimes(1);
    expect(controller.isSkeletonVisible).toBe(false);
  });

  it("超过延迟才显示骨架动画", () => {
    const clock = createManualClock();
    const { controller, handlers } = createController(clock);

    controller.start();
    clock.advance(199);
    expect(handlers.onShowSkeleton).not.toHaveBeenCalled();

    clock.advance(2);
    expect(handlers.onShowSkeleton).toHaveBeenCalledTimes(1);
    expect(controller.isSkeletonVisible).toBe(true);
  });

  it("骨架出现后至少展示 minSkeleton 再进入成功态", () => {
    const clock = createManualClock();
    const { controller, handlers } = createController(clock);

    const id = controller.start();
    clock.advance(200);
    expect(handlers.onShowSkeleton).toHaveBeenCalledTimes(1);

    controller.resolve(id);
    expect(handlers.onSuccess).not.toHaveBeenCalled();

    clock.advance(399);
    expect(handlers.onSuccess).not.toHaveBeenCalled();

    clock.advance(2);
    expect(handlers.onSuccess).toHaveBeenCalledTimes(1);
  });

  it("错误态同样遵守最短展示时长，避免错误闪烁", () => {
    const clock = createManualClock();
    const { controller, handlers } = createController(clock);

    const id = controller.start();
    clock.advance(200);
    controller.reject(new Error("boom"), id);

    expect(handlers.onError).not.toHaveBeenCalled();
    clock.advance(400);
    expect(handlers.onError).toHaveBeenCalledTimes(1);
  });

  it("重试会让旧请求的 resolve/reject 失效", () => {
    const clock = createManualClock();
    const { controller, handlers } = createController(clock);

    const firstId = controller.start();
    clock.advance(250);
    const secondId = controller.start();

    controller.resolve(firstId);
    expect(handlers.onSuccess).not.toHaveBeenCalled();

    clock.advance(250);
    controller.reject(new Error("stale"), firstId);
    expect(handlers.onError).not.toHaveBeenCalled();

    controller.resolve(secondId);
    clock.advance(400);
    expect(handlers.onSuccess).toHaveBeenCalledTimes(1);
  });

  it("dispose 后所有挂起回调都不再触发", () => {
    const clock = createManualClock();
    const { controller, handlers } = createController(clock);

    const id = controller.start();
    clock.advance(250);
    controller.dispose();
    clock.advance(1000);
    controller.resolve(id);

    expect(handlers.onShowSkeleton).toHaveBeenCalledTimes(1);
    expect(handlers.onSuccess).not.toHaveBeenCalled();
    expect(controller.currentPhase).toBe("idle");
  });

  it("骨架已展示且满足最短时长时 resolve 立即提交", () => {
    const clock = createManualClock();
    const { controller, handlers } = createController(clock);

    const id = controller.start();
    clock.advance(200);
    clock.advance(450);
    controller.resolve(id);

    expect(handlers.onSuccess).toHaveBeenCalledTimes(1);
  });
});
