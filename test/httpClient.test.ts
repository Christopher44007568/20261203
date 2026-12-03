import { describe, expect, it, vi } from 'vitest';
import { writable, get } from 'svelte/store';
import { createHttpClient } from '../src/lib/network/httpClient';
import { initialSnapshot } from '../src/lib/network/stateMachine';
import { RequestError } from '../src/lib/network/types';

function connectivityStore(online: boolean) {
  return writable(initialSnapshot(online));
}

describe('http client', () => {
  it('HTTP 4xx 归类为单次请求失败，isGlobalOutage 为 false', async () => {
    const fetchImpl = vi.fn(async () =>
      new Response(JSON.stringify({ error: 'bad' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      })
    );
    const client = createHttpClient({
      connectivity: connectivityStore(true),
      fetchImpl: fetchImpl as unknown as typeof fetch
    });

    await expect(client.request('/api/x')).rejects.toMatchObject({
      kind: 'http',
      status: 400,
      isGlobalOutage: false
    } satisfies Partial<RequestError>);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('网络层 reject 在在线状态下标记 network 且可自动重试安全请求', async () => {
    const fetchImpl = vi
      .fn()
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        })
      );
    const client = createHttpClient({
      connectivity: connectivityStore(true),
      fetchImpl: fetchImpl as unknown as typeof fetch
    });

    const result = await client.request<{ ok: boolean }>('/api/x');
    expect(result.data.ok).toBe(true);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it('POST 等危险请求绝不自动重试', async () => {
    const fetchImpl = vi
      .fn()
      .mockRejectedValue(new TypeError('Failed to fetch'));
    const client = createHttpClient({
      connectivity: connectivityStore(true),
      fetchImpl: fetchImpl as unknown as typeof fetch
    });

    await expect(
      client.request('/api/x', { method: 'POST', body: '{}' })
    ).rejects.toMatchObject({ kind: 'network' });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('离线状态下的网络错误带全局故障标记且不重试', async () => {
    const fetchImpl = vi
      .fn()
      .mockRejectedValue(new TypeError('Failed to fetch'));
    const store = connectivityStore(false);
    const client = createHttpClient({
      connectivity: store,
      fetchImpl: fetchImpl as unknown as typeof fetch
    });

    await expect(client.request('/api/x')).rejects.toMatchObject({
      kind: 'network',
      isGlobalOutage: true
    } satisfies Partial<RequestError>);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(get(store).canAutoRetry).toBe(false);
  });

  it('超过慢阈值的成功请求通过 onSlow 上报', async () => {
    let nowValue = 0;
    const fetchImpl = vi.fn(async () =>
      new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      })
    );
    const onSlow = vi.fn();
    const client = createHttpClient({
      connectivity: connectivityStore(true),
      fetchImpl: fetchImpl as unknown as typeof fetch,
      now: () => {
        nowValue += 3500;
        return nowValue;
      },
      onSlow
    });

    const result = await client.request('/api/x');
    expect(result.slow).toBe(true);
    expect(onSlow).toHaveBeenCalledTimes(1);
  });
});
