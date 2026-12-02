import { loadPersist, saveBaselines } from './storage';
import type { Baseline, MetricKey, PerfRun } from './types';

function makeBaselineId(): string {
  return `base_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

/** 用一条测试记录创建本地基线，仅收录采集成功的指标数值 */
export function createBaselineFromRun(run: PerfRun, label: string): Baseline {
  const values: Baseline['values'] = {};
  for (const pageMetric of run.pages) {
    const pageValues: Partial<Record<MetricKey, number>> = {};
    for (const [key, metric] of Object.entries(pageMetric.metrics)) {
      if (metric.value !== null) {
        pageValues[key as MetricKey] = metric.value;
      }
    }
    values[pageMetric.page] = pageValues;
  }
  const baseline: Baseline = {
    id: makeBaselineId(),
    label,
    createdAt: Date.now(),
    sourceRunId: run.id,
    values,
    schemaVersion: 1
  };
  const data = loadPersist();
  data.baselines = [baseline, ...data.baselines].slice(0, 20);
  saveBaselines(data.baselines);
  return baseline;
}

export function listBaselines(): Baseline[] {
  return loadPersist().baselines;
}

export function deleteBaseline(id: string): void {
  const data = loadPersist();
  saveBaselines(data.baselines.filter((item) => item.id !== id));
}

export function getBaseline(id: string): Baseline | null {
  return loadPersist().baselines.find((item) => item.id === id) ?? null;
}
