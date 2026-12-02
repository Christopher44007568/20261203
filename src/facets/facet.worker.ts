import { buildStore, type ColumnarStore } from './sampleData';
import { executeQuery } from './engine';
import type { WorkerRequest, WorkerResponse } from './types';

interface WorkerTransport {
  onMessage: (handler: (request: WorkerRequest) => void) => void;
  post: (message: WorkerResponse) => void;
}

async function createTransport(): Promise<WorkerTransport> {
  const browserScope = globalThis as unknown as {
    onmessage: ((event: MessageEvent<WorkerRequest>) => void) | null;
    postMessage?: (message: WorkerResponse) => void;
  };
  if (typeof browserScope.postMessage === 'function') {
    return {
      onMessage: (handler) => {
        browserScope.onmessage = (event) => handler(event.data);
      },
      post: (message) => browserScope.postMessage!(message)
    };
  }

  // Node worker_threads（测试环境）：parentPort 承载消息；
  // @vite-ignore 避免浏览器打包尝试解析 node: 内建模块，该分支在浏览器中不可达。
  const nodeModule = 'node:worker_threads';
  const { parentPort } = (await import(/* @vite-ignore */ nodeModule)) as {
    parentPort: { on: (name: string, handler: (value: unknown) => void) => void };
  };
  return {
    onMessage: (handler) => parentPort.on('message', (value) => handler(value as WorkerRequest)),
    post: (message) =>
      (parentPort as unknown as { postMessage: (value: WorkerResponse) => void }).postMessage(message)
  };
}

const transport = await createTransport();

let store: ColumnarStore | null = null;
transport.onMessage((request) => {
  try {
    if (request.type === 'init') {
      const started = performance.now();
      store = buildStore();
      transport.post({ type: 'ready', meta: store.meta, buildMs: performance.now() - started });
      return;
    }

    if (request.type === 'query') {
      if (!store) {
        transport.post({ type: 'error', message: '数据集尚未初始化' });
        return;
      }
      const started = performance.now();
      const output = executeQuery(store, request.filters, request.keyword, request.pageSize);
      transport.post({
        type: 'result',
        seq: request.seq,
        total: output.total,
        counts: output.counts,
        rows: output.rows,
        elapsedMs: performance.now() - started
      });
    }
  } catch (error) {
    transport.post({
      type: 'error',
      message: error instanceof Error ? error.message : String(error)
    });
  }
});
