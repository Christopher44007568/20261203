// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildStore } from '../facets/sampleData';
import type { WorkerResponse } from '../facets/types';

class FakeWorker {
  static last: FakeWorker | null = null;
  onmessage: ((event: { data: WorkerResponse }) => void) | null = null;
  onerror: ((event: { message: string }) => void) | null = null;

  constructor() {
    FakeWorker.last = this;
  }

  postMessage(message: { type: string }): void {
    if (message.type === 'init') {
      const store = buildStore();
      queueMicrotask(() =>
        this.onmessage?.({ data: { type: 'ready', meta: store.meta, buildMs: 10 } })
      );
    }
  }

  terminate(): void {}
}

vi.stubGlobal('Worker', FakeWorker);

describe('FacetAppElement 集成', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('挂载后渲染七个分面卡片，且结果返回后输入框不被重建（保持焦点）', async () => {
    const { registerComponents } = await import('./registration');
    registerComponents();
    const app = document.createElement('facet-app');
    document.body.appendChild(app);

    await vi.waitFor(() => {
      const root = app.shadowRoot!;
      expect(root.querySelectorAll('facet-card')).toHaveLength(7);
    });

    const root = app.shadowRoot!;
    const input = root.querySelector('.keyword-input') as HTMLInputElement;
    input.value = '极光';
    input.focus();
    input.dispatchEvent(new Event('input', { bubbles: true }));

    const store = buildStore();
    const worker = FakeWorker.last!;
    await new Promise((resolve) => setTimeout(resolve, 120));

    worker.onmessage?.({
      data: {
        type: 'result',
        seq: 1,
        total: 42,
        counts: store.meta.facets.map((facet) => ({
          key: facet.key,
          counts: facet.values.map(() => 1)
        })),
        rows: [],
        elapsedMs: 5
      }
    });

    expect(root.querySelector('.keyword-input')).toBe(input);
    expect(document.activeElement === input || root.activeElement === input).toBe(true);
    expect(root.querySelector('.elapsed-ms')!.textContent).toContain('5.00');
    expect(root.querySelector('result-table')!.textContent).toContain('42');
    expect(root.querySelector('.pending-badge')!.classList.contains('visible')).toBe(false);
  });
});
