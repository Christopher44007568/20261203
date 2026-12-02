import { METRIC_KEYS, type BudgetConfig, type MetricKey, type MetricStatus, type MetricValue } from './types';

/** 默认性能预算（可在 UI 中修改并持久化） */
export const DEFAULT_BUDGET: BudgetConfig = {
  defaults: {
    navDuration: 3000,
    longTask: 200,
    cls: 0.1,
    inp: 200
  },
  overrides: {}
};

/** 取得某页面某指标的预算值（页面覆盖优先于默认值） */
export function budgetFor(budget: BudgetConfig, page: string, key: MetricKey): number {
  return budget.overrides[page]?.[key] ?? budget.defaults[key];
}

export function emptyMetric(reason = '尚未采集'): MetricValue {
  return { value: null, status: 'missing', reason, samples: 0 };
}

export function emptyMetricsMap(): Record<MetricKey, MetricValue> {
  return {
    navDuration: emptyMetric(),
    longTask: emptyMetric(),
    cls: emptyMetric(),
    inp: emptyMetric()
  };
}

/**
 * 依据预算判定单个指标状态。
 * - 无值时保留 missing / failed，不在此处改写；
 * - 有值且严格大于预算 => exceeded；
 * - 有值且在预算内 => ok。
 */
export function evaluateAgainstBudget(
  metric: MetricValue,
  limit: number
): MetricValue {
  if (metric.value === null) {
    return metric;
  }
  if (metric.value > limit) {
    return {
      ...metric,
      status: 'exceeded',
      reason: `数值 ${formatMetricRaw(metric.value)} 超过预算 ${formatMetricRaw(limit)}`
    };
  }
  return {
    ...metric,
    status: 'ok',
    reason: `数值 ${formatMetricRaw(metric.value)} 在预算 ${formatMetricRaw(limit)} 内`
  };
}

export function isMissing(metric: MetricValue): boolean {
  return metric.status === 'missing';
}

export function isFailed(metric: MetricValue): boolean {
  return metric.status === 'failed';
}

export function isExceeded(metric: MetricValue): boolean {
  return metric.status === 'exceeded';
}
/** 与本地基线的对比结果 */
export interface BaselineDelta {
  baselineValue: number;
  currentValue: number;
  /** 当前值 - 基线值，正数表示劣化 */
  delta: number;
  /** 相对变化百分比（劣化为正） */
  deltaPct: number;
  /** 相对基线是否劣化（数值越大越差的指标统一按 delta > 0 判定） */
  regressed: boolean;
}

/** 与本地基线比较；基线缺该页/该指标或当前无值时返回 null */
export function compareWithBaseline(
  baselineValues: Record<string, Partial<Record<MetricKey, number>>> | undefined,
  page: string,
  key: MetricKey,
  current: MetricValue
): BaselineDelta | null {
  const baselineValue = baselineValues?.[page]?.[key];
  if (baselineValue === undefined || current.value === null) {
    return null;
  }
  const delta = current.value - baselineValue;
  const deltaPct = baselineValue === 0 ? (delta === 0 ? 0 : Infinity) : (delta / baselineValue) * 100;
  return {
    baselineValue,
    currentValue: current.value,
    delta,
    deltaPct,
    regressed: delta > 0
  };
}

/** 汇总一条记录中各状态的指标数量，用于顶部统计卡片 */
export function summarizeStatuses(pages: { metrics: Record<MetricKey, MetricValue> }[]): Record<MetricStatus, number> {
  const summary: Record<MetricStatus, number> = { ok: 0, exceeded: 0, missing: 0, failed: 0 };
  for (const page of pages) {
    for (const key of METRIC_KEYS) {
      summary[page.metrics[key].status] += 1;
    }
  }
  return summary;
}

export function formatMetricRaw(value: number): string {
  if (Number.isInteger(value)) {
    return String(value);
  }
  return value.toFixed(3);
}
