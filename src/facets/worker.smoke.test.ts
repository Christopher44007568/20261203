// @vitest-environment node
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Worker } from 'node:worker_threads';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { build } from 'esbuild';
import { buildStore } from './sampleData';
import { createEmptyFilters, toggleInclude } from './filterState';

let workerPath = '';
let tempDir = '';

beforeAll(async () => {
  tempDir = await mkdtemp(join(tmpdir(), 'facet-worker-'));
  workerPath = join(tempDir, 'worker.mjs');
  await build({
    entryPoints: ['src/facets/facet.worker.ts'],
    bundle: true,
    format: 'esm',
    platform: 'node',
    outfile: workerPath,
    logLevel: 'silent'
  });
  expect(workerPath).toBeTruthy();
});

afterAll(async () => {
  await rm(tempDir, { recursive: true, force: true });
});

describe('facet worker 真实线程冒烟测试', () => {
  it('在 Worker 线程内完成数据构建与查询，主线程零计算', async () => {
    const worker = new Worker(workerPath);

    const messages: unknown[] = [];
    worker.on('message', (message) => messages.push(message));
    worker.postMessage({ type: 'init' });

    const meta = buildStore().meta;
    const filters = toggleInclude(createEmptyFilters(meta), 'region', 0);
    worker.postMessage({ type: 'query', seq: 1, filters, keyword: '', pageSize: 5 });

    const result = await new Promise<Record<string, unknown>>((resolvePromise, reject) => {
      const timer = setTimeout(() => reject(new Error('Worker 响应超时')), 15000);
      worker.on('message', (message) => {
        if (message?.type === 'result') {
          clearTimeout(timer);
          resolvePromise(message);
        }
      });
      worker.on('error', reject);
    });

    expect(result.seq).toBe(1);
    expect(result.total).toBeGreaterThan(0);
    expect((result.counts as unknown[]).length).toBe(meta.facets.length);
    expect((result.rows as unknown[]).length).toBe(5);

    expect(messages.some((message) => (message as { type?: string }).type === 'ready')).toBe(true);
    await worker.terminate();
  }, 20000);
});
