import type {
  DatasetMeta,
  FacetCountResult,
  FilterState,
  ResultRow,
  WorkerResponse
} from './types';

export interface QueryResult {
  total: number;
  counts: FacetCountResult[];
  rows: ResultRow[];
  elapsedMs: number;
}

export interface WorkerClientHandlers {
  onReady: (meta: DatasetMeta, buildMs: number) => void;
  onResult: (result: QueryResult) => void;
  onError: (message: string) => void;
}

/** 封装 Worker 生命周期，并用 seq 丢弃过期响应 */
export class FacetWorkerClient {
  private worker: Worker;
  private latestSeq = 0;

  constructor(handlers: WorkerClientHandlers) {
    this.worker = new Worker(new URL('./facet.worker.ts', import.meta.url), { type: 'module' });
    this.worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
      const message = event.data;
      if (message.type === 'ready') {
        handlers.onReady(message.meta, message.buildMs);
      } else if (message.type === 'result') {
        if (message.seq !== this.latestSeq) return;
        handlers.onResult({
          total: message.total,
          counts: message.counts,
          rows: message.rows,
          elapsedMs: message.elapsedMs
        });
      } else {
        handlers.onError(message.message);
      }
    };
    this.worker.onerror = (event) => handlers.onError(event.message);
  }

  init(): void {
    this.worker.postMessage({ type: 'init' });
  }

  query(filters: FilterState, keyword: string, pageSize: number): number {
    this.latestSeq += 1;
    this.worker.postMessage({
      type: 'query',
      seq: this.latestSeq,
      filters,
      keyword,
      pageSize
    });
    return this.latestSeq;
  }

  dispose(): void {
    this.worker.terminate();
  }
}
