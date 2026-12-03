import { useEffect, useState } from 'react';
import { useConfigSection } from '../../config/useConfig';
import { RefreshIcon } from '../icons';

const WIDGET_LABELS: Record<string, string> = {
  stats: '统计卡片',
  chart: '趋势图表',
  feed: '动态流',
  tasks: '任务列表',
};

export function DashboardModule() {
  const dashboard = useConfigSection('dashboard');
  const [refreshCount, setRefreshCount] = useState(0);

  useEffect(() => {
    if (dashboard.refreshIntervalMs <= 0) return undefined;
    const timer = window.setInterval(() => setRefreshCount((count) => count + 1), dashboard.refreshIntervalMs);
    return () => window.clearInterval(timer);
  }, [dashboard.refreshIntervalMs]);

  const visibleRows = Math.min(dashboard.pageSize, 6);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {dashboard.showWelcome && (
        <div className="health-note" style={{ margin: 0, color: 'var(--ok)', borderColor: 'rgba(52,211,153,0.3)', background: 'var(--ok-soft)' }}>
          <span>欢迎回来！`dashboard.showWelcome` 已开启。</span>
        </div>
      )}
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {dashboard.widgets.length === 0 && <span className="tag warn">未启用任何小组件</span>}
        {dashboard.widgets.map((widget) => (
          <span key={widget} className="widget-chip">{WIDGET_LABELS[widget] ?? widget}</span>
        ))}
      </div>
      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
          <span className="tick-line">
            pageSize={dashboard.pageSize} · 自动刷新 {dashboard.refreshIntervalMs === 0 ? '关闭' : `${dashboard.refreshIntervalMs}ms`} · 本地刷新 #{refreshCount}
          </span>
          <button
            type="button"
            className="icon-btn"
            title="手动刷新数据（本地状态）"
            onClick={() => setRefreshCount((count) => count + 1)}
          >
            <RefreshIcon size={13} />
          </button>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
          {Array.from({ length: visibleRows }, (_, index) => (
            <div className="fake-row" key={`${refreshCount}-${index}`}>
              <span className="skeleton-dot" style={{ background: index % 3 === 0 ? 'var(--ok)' : 'var(--accent)' }} />
              <span style={{ flex: 1 }}>
                数据行 {index + 1} · 序号 {String((refreshCount * 7 + index) % 900 + 100)}
              </span>
              <span className="mono tick-line">{(index + 1) * 128 + refreshCount}</span>
            </div>
          ))}
          {dashboard.pageSize > visibleRows && (
            <div className="tick-line">… 共 {dashboard.pageSize} 条，卡片内仅预览前 {visibleRows} 条</div>
          )}
        </div>
      </div>
    </div>
  );
}
