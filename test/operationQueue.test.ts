import { describe, expect, it, vi } from 'vitest';
import { get } from 'svelte/store';
import { createOperationQueue } from '../src/lib/network/operationQueue';

describe('operation queue', () => {
  it('相同 key 的排队操作去重，不重复入队', () => {
    const queue = createOperationQueue();
    const run = vi.fn(async () => undefined);
    const first = queue.enqueue({
      key: 'k1',
      label: '操作',
      method: 'POST',
      url: '/api/x',
      run
    });
    const second = queue.enqueue({
      key: 'k1',
      label: '操作',
      method: 'POST',
      url: '/api/x',
      run
    });

    expect(first.deduped).toBe(false);
    expect(second.deduped).toBe(true);
    expect(get(queue.operations)).toHaveLength(1);
  });

  it('危险操作未经用户确认不能执行', async () => {
    const queue = createOperationQueue();
    const run = vi.fn(async () => 'ok');
    const { operation } = queue.enqueue({
      key: 'k2',
      label: '删除',
      method: 'DELETE',
      url: '/api/resource/1',
      run
    });

    await queue.runOnce(operation.id);
    expect(run).not.toHaveBeenCalled();
    expect(get(queue.operations)[0]?.status).toBe('queued');

    queue.confirm(operation.id);
    await queue.runOnce(operation.id);
    expect(run).toHaveBeenCalledTimes(1);
    expect(get(queue.operations)[0]?.status).toBe('succeeded');
  });

  it('flushSafe 只自动执行安全操作，危险操作保留', async () => {
    const queue = createOperationQueue();
    const safeRun = vi.fn(async () => undefined);
    const dangerRun = vi.fn(async () => undefined);

    const safe = queue.enqueue({
      key: 'safe',
      label: '查询',
      method: 'GET',
      url: '/api/list',
      run: safeRun
    });
    const danger = queue.enqueue({
      key: 'danger',
      label: '创建',
      method: 'POST',
      url: '/api/list',
      run: dangerRun
    });

    await queue.flushSafe();
    expect(safeRun).toHaveBeenCalledTimes(1);
    expect(dangerRun).not.toHaveBeenCalled();

    const items = get(queue.operations);
    expect(items.find((item) => item.id === safe.operation.id)?.status).toBe(
      'succeeded'
    );
    expect(items.find((item) => item.id === danger.operation.id)?.status).toBe(
      'queued'
    );
    expect(get(queue.pendingDangerousCount)).toBe(1);
  });

  it('执行失败的操作标记 failed 并保留错误信息，不会静默重试', async () => {
    const queue = createOperationQueue();
    const { operation } = queue.enqueue({
      key: 'fail',
      label: '查询',
      method: 'GET',
      url: '/api/fail',
      run: async () => {
        throw new Error('boom');
      }
    });

    await queue.runOnce(operation.id);
    const item = get(queue.operations)[0];
    expect(item?.status).toBe('failed');
    expect(item?.lastError).toBe('boom');
    expect(item?.attempts).toBe(1);
  });

  it('取消与清理已结束操作正常工作', () => {
    const queue = createOperationQueue();
    const run = vi.fn(async () => undefined);
    const { operation } = queue.enqueue({
      key: 'k3',
      label: '操作',
      method: 'POST',
      url: '/api/x',
      run
    });

    queue.cancel(operation.id);
    expect(get(queue.operations)[0]?.status).toBe('canceled');
    queue.clearFinished();
    expect(get(queue.operations)).toHaveLength(0);
  });
});
