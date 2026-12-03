import { useState } from 'react';
import { useConfigSection } from '../../config/useConfig';
import { PlayIcon } from '../icons';

interface ApiLogLine {
  id: number;
  ok: boolean;
  text: string;
}

let logSeq = 1;

export function ApiModule() {
  const api = useConfigSection('api');
  const [logs, setLogs] = useState<ApiLogLine[]>([]);
  const [pending, setPending] = useState(false);

  const pushLog = (ok: boolean, text: string) => {
    setLogs((previous) => [{ id: logSeq++, ok, text }, ...previous].slice(0, 6));
  };

  const sendRequest = () => {
    if (pending) return;
    setPending(true);
    const target = api.baseUrl || '(未配置 baseUrl)';

    if (!api.baseUrl) {
      window.setTimeout(() => {
        setPending(false);
        pushLog(false, `GET ${target} → 失败：baseUrl 为空，已被安全默认值拦截`);
      }, 200);
      return;
    }

    if (api.mock) {
      const started = performance.now();
      window.setTimeout(() => {
        setPending(false);
        pushLog(true, `GET ${target} → 200 OK（mock）${Math.round(performance.now() - started)}ms · 重试预算 ${api.retries}`);
      }, 320);
      return;
    }

    const simulatedLatency = Math.round(api.timeoutMs * 0.55 + Math.random() * 400);
    const timedOut = simulatedLatency > api.timeoutMs;
    const waitMs = timedOut ? api.timeoutMs : simulatedLatency;
    const started = performance.now();
    window.setTimeout(() => {
      setPending(false);
      const elapsed = Math.round(performance.now() - started);
      if (timedOut) {
        pushLog(false, `GET ${target} → 超时：${elapsed}ms > timeoutMs=${api.timeoutMs}（retries=${api.retries}）`);
      } else {
        pushLog(true, `GET ${target} → 200 OK ${elapsed}ms · 重试预算 ${api.retries}`);
      }
    }, Math.min(waitMs, 4000));
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div className="kv-grid">
        <span className="kv-key">Base URL</span>
        <span className="kv-val mono" title={api.baseUrl}>{api.baseUrl || <span style={{ color: 'var(--error)' }}>（空 · 安全默认）</span>}</span>
        <span className="kv-key">超时</span>
        <span className="kv-val mono">{api.timeoutMs} ms</span>
        <span className="kv-key">重试</span>
        <span className="kv-val mono">{api.retries} 次</span>
        <span className="kv-key">传输</span>
        <span className="kv-val"><span className={`tag ${api.mock ? 'ok' : 'warn'}`}>{api.mock ? 'mock 模拟' : '真实计时'}</span></span>
      </div>
      <div style={{ display: 'flex', gap: 8 }}>
        <button type="button" className="btn btn-primary btn-sm" onClick={sendRequest} disabled={pending}>
          <PlayIcon size={13} />
          {pending ? '请求中…' : '发起模拟请求'}
        </button>
      </div>
      <div className="mini-log" aria-live="polite">
        {logs.length === 0 && <span style={{ color: 'var(--text-faint)' }}>点击按钮发起请求；日志为模块本地状态，重载后清空。</span>}
        {logs.map((line) => (
          <span key={line.id} className={line.ok ? 'ok-line' : 'err-line'}>{line.text}</span>
        ))}
      </div>
    </div>
  );
}
