import { useEffect, useState } from 'react';
import { useConfigSection } from '../../config/useConfig';

const LANGUAGE_LABEL: Record<string, string> = {
  'zh-CN': '简体中文',
  'en-US': 'English (US)',
  'ja-JP': '日本語',
};

function useNow(intervalMs: number): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), intervalMs);
    return () => window.clearInterval(timer);
  }, [intervalMs]);
  return now;
}

function formatDate(date: Date, pattern: string, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    year: 'numeric', month: '2-digit', day: '2-digit', timeZone,
  }).formatToParts(date);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? '';
  const y = get('year');
  const m = get('month');
  const d = get('day');
  if (pattern === 'DD/MM/YYYY') return `${d}/${m}/${y}`;
  if (pattern === 'MM/DD/YYYY') return `${m}/${d}/${y}`;
  return `${y}-${m}-${d}`;
}

function formatClock(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('zh-CN', {
    hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false, timeZone,
  }).format(date);
}

export function LocaleModule() {
  const locale = useConfigSection('locale');
  const now = useNow(1000);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div className="kv-grid">
        <span className="kv-key">语言</span>
        <span className="kv-val"><span className="tag accent">{locale.language}</span> {LANGUAGE_LABEL[locale.language]}</span>
        <span className="kv-key">时区</span>
        <span className="kv-val mono">{locale.timezone}</span>
        <span className="kv-key">日期格式</span>
        <span className="kv-val mono">{locale.dateFormat}</span>
      </div>
      <div className="theme-preview" style={{ background: 'rgba(0,0,0,0.25)', borderColor: 'var(--border)' }}>
        <div style={{ fontSize: 22, fontWeight: 800, fontFamily: 'var(--mono)', letterSpacing: 1 }}>
          {formatClock(now, locale.timezone)}
        </div>
        <div className="mono" style={{ fontSize: 12.5, opacity: 0.85, marginTop: 4 }}>
          {formatDate(now, locale.dateFormat, locale.timezone)} · {locale.timezone}
        </div>
      </div>
      <p className="tick-line" style={{ margin: 0 }}>
        时钟与日期格式由 `locale` 分片驱动；修正语言/时区后仅本模块重挂载。
      </p>
    </div>
  );
}
