export type MockServiceMode = 'normal' | 'slow' | 'down' | 'offline';

export interface MockServer {
  mode: MockServiceMode;
  setMode: (mode: MockServiceMode) => void;
  fetch: typeof fetch;
  calls: () => MockCall[];
  resetCalls: () => void;
}

export interface MockCall {
  method: string;
  url: string;
  at: number;
}

interface StoredMessage {
  id: number;
  text: string;
  createdAt: number;
}

const delay = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener('abort', () => {
      clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    });
  });

function jsonResponse(body: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(body), {
    ...init,
    headers: { 'Content-Type': 'application/json' }
  });
}

/**
 * 内存模拟服务：
 * - normal  50~150ms 成功
 * - slow    3.5~5s 延迟后成功（触发慢网络状态）
 * - down    请求 reject，模拟服务不可达
 * - offline 同 down，配合演示全局断网
 */
export function createMockServer(): MockServer {
  let mode: MockServiceMode = 'normal';
  const callLog: MockCall[] = [];
  const messages: StoredMessage[] = [
    { id: 1, text: '欢迎使用网络状态演示', createdAt: Date.now() }
  ];
  let nextId = 2;

  const record = (method: string, url: string) => {
    callLog.push({ method, url, at: Date.now() });
  };

  const mockFetch: typeof fetch = async (input, init) => {
    const url =
      typeof input === 'string'
        ? input
        : input instanceof URL
          ? input.href
          : input.url;
    const method = (init?.method ?? 'GET').toUpperCase();
    record(method, url);

    if (mode === 'offline' || mode === 'down') {
      await delay(50, init?.signal ?? undefined);
      throw new TypeError(
        mode === 'offline'
          ? 'Failed to fetch: network offline'
          : 'Failed to fetch: service unavailable'
      );
    }

    const latency =
      mode === 'slow'
        ? 3500 + Math.round(Math.random() * 1500)
        : 50 + Math.round(Math.random() * 100);
    await delay(latency, init?.signal ?? undefined);

    if (url.includes('/api/messages')) {
      if (method === 'GET') {
        return jsonResponse({ messages });
      }
      if (method === 'POST') {
        const payload = JSON.parse(String(init?.body ?? '{}')) as {
          text?: string;
        };
        if (!payload.text) {
          return jsonResponse({ error: 'text 必填' }, { status: 400 });
        }
        const created: StoredMessage = {
          id: nextId++,
          text: payload.text,
          createdAt: Date.now()
        };
        messages.push(created);
        return jsonResponse({ message: created }, { status: 201 });
      }
    }

    if (url.includes('/api/echo') && method === 'POST') {
      return jsonResponse({ received: JSON.parse(String(init?.body ?? '{}')) });
    }

    return jsonResponse({ ok: true });
  };

  return {
    get mode() {
      return mode;
    },
    setMode(next) {
      mode = next;
    },
    fetch: mockFetch,
    calls: () => [...callLog],
    resetCalls: () => callLog.splice(0, callLog.length)
  };
}
