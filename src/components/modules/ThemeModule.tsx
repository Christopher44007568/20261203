import type { CSSProperties } from 'react';
import { useConfigSection } from '../../config/useConfig';

export function ThemeModule() {
  const theme = useConfigSection('theme');
  const systemDark = typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches;
  const dark = theme.mode === 'dark' || (theme.mode === 'system' && systemDark);

  const previewStyle = {
    '--tp-primary': theme.primaryColor,
    '--tp-radius': `${theme.radius}px`,
  } as CSSProperties;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div className={`theme-preview${dark ? ' is-dark' : ''}`} style={previewStyle}>
        <div className="theme-preview-row" style={{ marginBottom: 10 }}>
          <span className="theme-swatch" style={{ background: theme.primaryColor }} title={theme.primaryColor} />
          <span className="theme-swatch" style={{ background: dark ? '#e8ecf8' : '#0f172a' }} />
          <span className="theme-swatch" style={{ background: '#94a3b8' }} />
          <span className="mono" style={{ fontSize: 11, marginLeft: 'auto' }}>{theme.primaryColor}</span>
        </div>
        <div className="theme-preview-row">
          <button type="button" className="theme-demo-btn" style={{ borderRadius: theme.radius }}>
            主按钮
          </button>
          <span className="theme-demo-chip" style={{ borderRadius: theme.radius }}>标签</span>
          <span className="theme-demo-chip" style={{ borderRadius: theme.radius, borderStyle: 'dashed' }}>
            {theme.density === 'compact' ? '紧凑密度' : '舒适密度'}
          </span>
        </div>
      </div>
      <div className="kv-grid">
        <span className="kv-key">模式</span>
        <span className="kv-val"><span className="tag accent">{theme.mode}{theme.mode === 'system' ? ` → ${dark ? 'dark' : 'light'}` : ''}</span></span>
        <span className="kv-key">圆角</span>
        <span className="kv-val mono">{theme.radius}px</span>
        <span className="kv-key">密度</span>
        <span className="kv-val">{theme.density}</span>
      </div>
    </div>
  );
}
