import { METRIC_META, type MetricKey, type MetricValue } from './types';

/** 按指标单位格式化数值 */
export function formatMetric(key: MetricKey, value: number | null): string {
  if (value === null) {
    return '—';
  }
  const meta = METRIC_META[key];
  if (meta.unit === 'score') {
    return value.toFixed(3);
  }
  return `${Math.round(value)} ms`;
}

export function formatBudget(key: MetricKey, value: number): string {
  return METRIC_META[key].unit === 'score' ? value.toFixed(2) : `${value} ms`;
}

export function formatTime(timestamp: number | null): string {
  if (timestamp === null) {
    return '进行中';
  }
  return new Date(timestamp).toLocaleString('zh-CN', { hour12: false });
}

export function formatDuration(ms: number): string {
  if (ms < 1000) {
    return `${Math.round(ms)} ms`;
  }
  return `${(ms / 1000).toFixed(2)} s`;
}

export function statusLabel(status: MetricValue['status']): string {
  switch (status) {
    case 'ok':
      return '达标';
    case 'exceeded':
      return '预算超标';
    case 'missing':
      return '缺少采集';
    case 'failed':
      return '采集失败';
  }
}

export function deltaText(deltaPct: number): string {
  if (!Number.isFinite(deltaPct)) {
    return '新增';
  }
  const sign = deltaPct > 0 ? '+' : '';
  return `${sign}${deltaPct.toFixed(1)}%`;
}
