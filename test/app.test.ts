import { describe, expect, it, vi } from 'vitest';
import { get } from 'svelte/store';
import { createApp } from '../src/lib/app';
import type { ConnectivityEnv } from '../src/lib/network/connectivity';

function offlineEnv(): ConnectivityEnv {
  return {
    navigator: { onLine: false },
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    setInterval: vi.fn(() => 1 as unknown as ReturnType<typeof setInterval>),
    clearInterval: vi.fn()
  };
}

describe('app.submit', () => {
  it('全局断网时危险与安全操作都入队，且按 key 去重', async () => {
    const app = createApp({
      connectivity: {
        env: offlineEnv(),
        probe: vi.fn(async () => 10),
        probeIntervalMs: 60_000
      }
    });

    const run = vi.fn(async () => undefined);
    const input = {
      key: 'POST /api/x',
      label: '写操作',
      method: 'POST' as const,
      url: '/api/x',
      run
    };

    const first = await app.submit(input);
    const second = await app.submit(input);
    expect(first.outcome).toBe('queued');
    expect(second.outcome).toBe('queued');
    if (second.outcome === 'queued') {
      expect(second.deduped).toBe(true);
    }
    expect(run).not.toHaveBeenCalled();
    expect(get(app.queue.operations)).toHaveLength(1);

    app.destroy();
  });

  it('在线时成功直发；HTTP 级失败直接抛出且不入队', async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: 'bad' }), {
          status: 400,
          headers: { 'Content-Type': 'application/json' }
        })
      );

    const app = createApp({
      fetchImpl: fetchImpl as unknown as typeof fetch,
      connectivity: {
        probe: vi.fn(async () => 10),
        probeIntervalMs: 60_000
      }
    });

    const ok = await app.submit({
      key: 'GET /api/ok',
      label: '成功请求',
      method: 'GET',
      url: '/api/ok',
      run: () => app.http.request('/api/ok')
    });
    expect(ok.outcome).toBe('sent');

    await expect(
      app.submit({
        key: 'POST /api/bad',
        label: '失败请求',
        method: 'POST',
        url: '/api/bad',
        run: () =>
          app.http.request('/api/bad', {
            method: 'POST',
            body: '{}'
          })
      })
    ).rejects.toMatchObject({ kind: 'http', isGlobalOutage: false });

    expect(get(app.queue.operations)).toHaveLength(0);
    app.destroy();
  });
});
