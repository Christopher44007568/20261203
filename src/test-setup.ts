import '@testing-library/jest-dom/vitest';

// jsdom 未实现 ResizeObserver，提供一个同步测量桩：
// 监听 offsetHeight 变化由测试用 setOffsetHeight 模拟后手动触发。
type ResizeCallback = (entries: { target: HTMLElement }[]) => void;

class ResizeObserverStub {
  private callback: ResizeCallback;
  private targets = new Set<HTMLElement>();

  constructor(callback: ResizeCallback) {
    this.callback = callback;
  }

  observe(target: HTMLElement) {
    this.targets.add(target);
  }

  unobserve(target: HTMLElement) {
    this.targets.delete(target);
  }

  disconnect() {
    this.targets.clear();
  }

  trigger(target: HTMLElement) {
    this.callback([{ target }]);
  }

  static instances: ResizeObserverStub[] = [];
}

globalThis.ResizeObserver = new Proxy(ResizeObserverStub, {
  construct(target, args) {
    const instance = new target(args[0] as ResizeCallback);
    ResizeObserverStub.instances.push(instance);
    return instance;
  },
}) as unknown as typeof ResizeObserver;

/** 测试辅助：设置元素 offsetHeight 并触发 ResizeObserver 回调。 */
export function setOffsetHeight(element: HTMLElement, height: number) {
  Object.defineProperty(element, 'offsetHeight', {
    configurable: true,
    value: height,
  });
  for (const observer of ResizeObserverStub.instances) {
    observer.trigger(element);
  }
}
