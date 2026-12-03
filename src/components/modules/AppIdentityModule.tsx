import { useConfigSection } from '../../config/useConfig';
import { CheckIcon } from '../icons';

const ENV_META = {
  development: { label: '开发环境', cls: 'tag' },
  staging: { label: '预发环境', cls: 'tag warn' },
  production: { label: '生产环境', cls: 'tag ok' },
} as const;

export function AppIdentityModule() {
  const app = useConfigSection('app');
  const env = ENV_META[app.environment];
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div className="kv-grid">
        <span className="kv-key">应用名称</span>
        <span className="kv-val" style={{ fontWeight: 700, fontSize: 15 }}>{app.name || '（未命名）'}</span>
        <span className="kv-key">运行环境</span>
        <span className="kv-val"><span className={env.cls}>{env.label}</span></span>
        <span className="kv-key">Schema 版本</span>
        <span className="kv-val mono">v3 · current schema</span>
      </div>
      <div className="health-note" style={{ margin: 0 }}>
        <CheckIcon size={14} style={{ color: 'var(--ok)', flex: 'none', marginTop: 2 }} />
        <span>该模块订阅 `app` 配置分片；仅当 `app.*` 修正后才会重挂载。</span>
      </div>
    </div>
  );
}
