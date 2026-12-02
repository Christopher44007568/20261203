// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { FacetWorkerClient } from './workerClient';
import type { WorkerResponse } from './types';

class FakeWorker {
  static last: FakeWorker | null = null;
  onmessage: ((event: { data: WorkerResponse }) => void) | null = null;
  onerror: ((event: { message: string }) => void) | null = null;
  posted: unknown[] = [];

  constructor() {
    FakeWorker.last = this;
  }

  postMessage(message: unknown): void {
    this.posted.push(message);
  }

  terminate(): void {
    this.posted = [];
  }

  emit(message: WorkerResponse): void {
    this.onmessage?.({ data: message });
  }
}

vi.stubGlobal('Worker', FakeWorker);

describe('FacetWorkerClient', () => {
  it('用 seq 丢弃过期响应，只接收最新查询结果', () => {
    const onResult = vi.fn();
    const client = new FacetWorkerClient({
      onReady: vi.fn(),
      onResult,
      onError: vi.fn()
    });
    const worker = FakeWorker.last!;

    const seq1 = client.query({ brand: { include: [0], exclude: [] } }, '', 10);
    const seq2 = client.query({ brand: { include: [1], exclude: [] } }, '', 10);
    expect(seq1).toBe(1);
    expect(seq2).toBe(2);

    worker.emit({
      type: 'result',
      seq: 1,
      total: 111,
      counts: [],
      rows: [],
      elapsedMs: 1
    });
    expect(onResult).not.toHaveBeenCalled();

    worker.emit({
      type: 'result',
      seq: 2,
      total: 222,
      counts: [],
      rows: [],
      elapsedMs: 2
    });
    expect(onResult).toHaveBeenCalledTimes(1);
    expect(onResult.mock.calls[0][0].total).toBe(222);
  });
});
