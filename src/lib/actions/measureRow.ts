import type { Action } from 'svelte/action';
import type { VirtualScroller } from '../virtualList.svelte';

interface MeasureParams {
  id: string;
  scroller: VirtualScroller | null;
}

/**
 * 把行的实际尺寸回传给虚拟列表；高度变化时由引擎完成滚动锚定。
 * ResizeObserver 在 jsdom 下由 test-setup 提供桩实现。
 */
export const measureRow: Action<HTMLElement, MeasureParams> = (node, params) => {
  let observer: ResizeObserver | null = null;
  let current = params;

  const report = () => current.scroller?.measure(current.id, node.offsetHeight);

  const setup = (paramsValue: MeasureParams) => {
    current = paramsValue;
    if (typeof ResizeObserver === 'undefined') {
      report();
      return;
    }
    observer?.disconnect();
    observer = new ResizeObserver(() => report());
    observer.observe(node);
    report();
  };

  setup(params);

  return {
    update(nextParams) {
      setup(nextParams);
    },
    destroy() {
      observer?.disconnect();
    },
  };
};
