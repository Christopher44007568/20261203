import { describe, expect, it, afterEach } from 'vitest';
import { ErrorCollector } from '../src/core/collector';

function memoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (key: string) => map.get(key) ?? null,
    key: (index: number) => [...map.keys()][index] ?? null,
    removeItem: (key: string) => void map.delete(key),
    setItem: (key: string, value: string) => void map.set(key, value)
  };
}

describe('ErrorCollector 全局采集', () => {
  afterEach(() => {
    // 每个用例独立实例，避免监听泄漏
  });

  it('window.onerror 采集脚本异常', () => {
    const collector = new ErrorCollector({ storage: memoryStorage() });
    const error = new Error('script boom');
    window.dispatchEvent(new ErrorEvent('error', {
      message: 'Uncaught Error: script boom',
      filename: '/a.ts',
      lineno: 3,
      colno: 4,
      error
    }));

    const groups = collector.store.getGroups();
    expect(groups).toHaveLength(1);
    expect(groups[0].type).toBe('script');
    expect(groups[0].message).toContain('script boom');
    collector.stop();
  });

  it('捕获阶段的资源 error 事件采集为 resource 类型', () => {
    const collector = new ErrorCollector({ storage: memoryStorage() });
    const image = document.createElement('img');
    Object.defineProperty(image, 'src', {
      value: '/missing.png',
      configurable: true
    });
    document.body.appendChild(image);
    const event = new Event('error', { bubbles: false, cancelable: true });
    image.dispatchEvent(event);

    const groups = collector.store.getGroups();
    expect(groups).toHaveLength(1);
    expect(groups[0].type).toBe('resource');
    expect(groups[0].latest.tagName).toBe('img');
    expect(groups[0].latest.resourceUrl).toBe('/missing.png');
    collector.stop();
  });

  it('unhandledrejection 采集未处理 Promise，非 Error 原因也可描述', () => {
    const collector = new ErrorCollector({ storage: memoryStorage() });
    const event = new Event('unhandledrejection', { cancelable: true }) as
      PromiseRejectionEvent;
    Object.defineProperty(event, 'reason', { value: { code: 500 } });
    window.dispatchEvent(event);

    const groups = collector.store.getGroups();
    expect(groups).toHaveLength(1);
    expect(groups[0].type).toBe('promise');
    expect(groups[0].latest.reason).toContain('500');
    collector.stop();
  });

  it('stop 后不再采集，重新 start 后恢复', () => {
    const collector = new ErrorCollector({ storage: memoryStorage() });
    collector.stop();
    window.dispatchEvent(new ErrorEvent('error', { message: 'x', filename: '/a.ts' }));
    expect(collector.store.getGroups()).toHaveLength(0);

    collector.start();
    window.dispatchEvent(new ErrorEvent('error', {
      message: 'x',
      filename: '/a.ts',
      error: new Error('captured')
    }));
    expect(collector.store.getGroups()).toHaveLength(1);
    collector.stop();
  });

  it('手动 report 进入同一个 store', () => {
    const collector = new ErrorCollector({ storage: memoryStorage() });
    collector.report('script', 'manual', { filename: '/manual.ts' });
    const group = collector.store.getGroups()[0];
    expect(group.message).toBe('manual');
    expect(group.latest.filename).toBe('/manual.ts');
    collector.stop();
  });
});
