import {
  budgetFor,
  emptyMetric,
  emptyMetricsMap,
  evaluateAgainstBudget
} from './budget';
import { deepClone } from './json';
import {
  METRIC_KEYS,
  type BudgetConfig,
  type FailureRecord,
  type InteractionSample,
  type MetricKey,
  type MetricsMap,
  type PageMetric,
  type PerfRun
} from './types';

/** 长任务阈值（W3C Long Tasks 规范固定为 50ms） */
export const LONG_TASK_THRESHOLD_MS = 50;

export interface CollectorDeps {
  performance: Performance;
  PerformanceObserver?: typeof PerformanceObserver;
  now?: () => number;
  getPage?: () => string;
}

export interface LiveBuffer {
  runId: string;
  /** page -> 最近一次导航耗时（ms），重载后同页取最新值 */
  navByPage: Record<string, number>;
  /** page -> 长任务条目 */
  longTasksByPage: Record<string, { duration: number; startTime: number }[]>;
  /** page -> 布局偏移条目（hadRecentInput 的不计入 CLS） */
  shiftsByPage: Record<string, { value: number; startTime: number }[]>;
  /** 全部交互条目（含 interactionId=0 的兜底条目） */
  interactions: InteractionSample[];
  /** 采集过程中的失败 */
  failures: FailureRecord[];
  /** 成功建立观察的指标来源 */
  observedSources: MetricKey[];
  /** 尝试过但浏览器不支持的指标来源（=> missing） */
  unsupportedSources: MetricKey[];
}

export function createLiveBuffer(runId: string): LiveBuffer {
  return {
    runId,
    navByPage: {},
    longTasksByPage: {},
    shiftsByPage: {},
    interactions: [],
    failures: [],
    observedSources: [],
    unsupportedSources: []
  };
}

function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export class PerformanceCollector {
  readonly runId: string;
  private buffer: LiveBuffer;
  private readonly budget: BudgetConfig;
  private readonly deps: CollectorDeps;
  private observers: PerformanceObserver[] = [];
  private disposed = false;

  constructor(runId: string, budget: BudgetConfig, deps: CollectorDeps, buffer?: LiveBuffer) {
    if (buffer && buffer.runId !== runId) {
      throw new Error('LiveBuffer 属于其他测试会话，拒绝混入当前会话');
    }
    this.runId = runId;
    this.budget = budget;
    this.deps = deps;
    this.buffer = buffer ? deepClone(buffer) : createLiveBuffer(runId);
  }

  getBuffer(): LiveBuffer {
    return deepClone(this.buffer);
  }

  private get page(): string {
    return (this.deps.getPage?.() ?? '/').split('?')[0] || '/';
  }

  private recordFailure(source: FailureRecord['source'], message: string, pageOverride?: string): void {
    this.buffer.failures.push({
      id: makeId('fail'),
      source,
      page: pageOverride ?? this.page,
      message,
      at: this.deps.now ? this.deps.now() : this.deps.performance.now()
    });
  }

  /** 建立全部观察器；单个来源失败不影响其他来源 */
  start(): void {
    if (this.disposed) {
      throw new Error('采集器已销毁，不能重新启动');
    }
    this.captureNavigation();
    this.observe('longtask', (entries) => {
      const list = this.ensureList(this.buffer.longTasksByPage, this.page);
      for (const entry of entries) {
        list.push({ duration: entry.duration, startTime: entry.startTime });
      }
    });
    this.observe('layout-shift', (entries) => {
      const list = this.ensureList(this.buffer.shiftsByPage, this.page);
      for (const entry of entries) {
        const shift = entry as PerformanceEntry & { hadRecentInput?: boolean; value?: number };
        if (shift.hadRecentInput) {
          continue;
        }
        list.push({ value: shift.value ?? 0, startTime: entry.startTime });
      }
    });
    this.observe('event', (entries) => {
      for (const entry of entries) {
        const event = entry as PerformanceEventTiming;
        this.buffer.interactions.push({
          id: makeId('int'),
          page: this.page,
          type: event.name,
          startTime: event.startTime,
          processingDuration: event.processingStart - event.startTime,
          interactionId: event.interactionId,
          duration: event.duration
        });
      }
    });
  }

  /** 导航耗时来自 Navigation Timing，无需观察器；不可用时记为 missing */
  private captureNavigation(): void {
    try {
      const navEntry = this.deps.performance
        .getEntriesByType('navigation')
        .at(-1) as PerformanceNavigationTiming | undefined;
      if (navEntry && navEntry.loadEventEnd > 0) {
        this.buffer.navByPage[this.page] = navEntry.loadEventEnd - navEntry.startTime;
      } else if (navEntry) {
        this.recordFailure('navDuration', 'loadEventEnd 尚未产生，导航耗时暂不可用');
      } else {
        this.buffer.unsupportedSources.push('navDuration');
      }
    } catch (error) {
      this.recordFailure('navDuration', error instanceof Error ? error.message : String(error));
    }
  }

  /** 主动补采导航（页面 load 事件后调用，解决 loadEventEnd 尚未产生的时序问题） */
  refreshNavigation(): void {
    this.captureNavigation();
  }

  private observe(type: string, onEntries: (entries: PerformanceEntryList) => void): void {
    const ObserverCtor = this.deps.PerformanceObserver;
    if (!ObserverCtor || !ObserverCtor.supportedEntryTypes?.includes(type)) {
      this.buffer.unsupportedSources.push(sourceForEntryType(type));
      return;
    }
    try {
      const observer = new ObserverCtor((list) => {
        try {
          onEntries(list.getEntries());
        } catch (error) {
          this.recordFailure(sourceForEntryType(type), error instanceof Error ? error.message : String(error));
        }
      });
      observer.observe({ type, buffered: true, durationThreshold: type === 'event' ? 40 : undefined } as PerformanceObserverInit);
      this.observers.push(observer);
      this.buffer.observedSources.push(sourceForEntryType(type));
    } catch (error) {
      this.recordFailure(sourceForEntryType(type), error instanceof Error ? error.message : String(error));
    }
  }

  private ensureList<T>(map: Record<string, T[]>, page: string): T[] {
    if (!map[page]) {
      map[page] = [];
    }
    return map[page];
  }

  /** 测试工具 / 演示用：手动注入一次交互 */
  pushInteraction(sample: Omit<InteractionSample, 'id'>): void {
    this.buffer.interactions.push({ ...sample, id: makeId('int') });
  }

  /** 测试工具 / 演示用：手动注入一次布局偏移 */
  pushLayoutShift(page: string, value: number, startTime: number): void {
    this.ensureList(this.buffer.shiftsByPage, page).push({ value, startTime });
  }

  /** 测试工具 / 演示用：手动注入一个长任务 */
  pushLongTask(page: string, duration: number, startTime: number): void {
    this.ensureList(this.buffer.longTasksByPage, page).push({ duration, startTime });
  }

  /** 测试工具 / 演示用：模拟某来源采集失败 */
  pushFailure(source: MetricKey | 'collector', message: string, page?: string): void {
    this.recordFailure(source, message, page);
  }

  /** 将缓冲按页面聚合，并用预算快照判定 ok / exceeded / missing / failed */
  aggregate(label: string, endedAt: number | null, status: PerfRun['status']): PerfRun {
    const pages = this.collectPages();
    const run: PerfRun = {
      id: this.runId,
      label,
      startedAt: 0,
      endedAt,
      status,
      failures: deepClone(this.buffer.failures),
      pages,
      interactions: deepClone(this.buffer.interactions),
      budgetSnapshot: deepClone(this.budget),
      schemaVersion: 1
    };
    return run;
  }

  private collectPages(): PageMetric[] {
    const pageSet = new Set<string>([
      ...Object.keys(this.buffer.navByPage),
      ...Object.keys(this.buffer.longTasksByPage),
      ...Object.keys(this.buffer.shiftsByPage),
      ...this.buffer.interactions.map((item) => item.page),
      ...this.buffer.failures.map((item) => item.page)
    ]);
    return [...pageSet].sort().map((page) => this.aggregatePage(page));
  }

  private aggregatePage(page: string): PageMetric {
    const metrics = emptyMetricsMap();
    const failuresOnPage = this.buffer.failures.filter((item) => item.page === page);

    const nav = this.buffer.navByPage[page];
    metrics.navDuration = this.resolveMetric(
      'navDuration',
      page,
      nav === undefined ? null : nav,
      1,
      failuresOnPage
    );

    const longTasks = this.buffer.longTasksByPage[page] ?? [];
    metrics.longTask = this.resolveMetric(
      'longTask',
      page,
      longTasks.length === 0 ? null : Math.max(...longTasks.map((item) => item.duration)),
      longTasks.length,
      failuresOnPage
    );

    const shifts = this.buffer.shiftsByPage[page] ?? [];
    metrics.cls = this.resolveMetric(
      'cls',
      page,
      shifts.length === 0 ? null : shifts.reduce((sum, item) => sum + item.value, 0),
      shifts.length,
      failuresOnPage
    );

    const interactionsOnPage = this.buffer.interactions.filter((item) => item.page === page);
    metrics.inp = this.resolveMetric(
      'inp',
      page,
      interactionsOnPage.length === 0 ? null : computeInp(interactionsOnPage),
      interactionsOnPage.length,
      failuresOnPage
    );

    return {
      page,
      metrics,
      interactionCount: interactionsOnPage.length,
      longTaskCount: longTasks.length
    };
  }

  /**
   * 指标状态优先级：
   * 1. 该来源在本页采集时抛错 => failed
   * 2. 浏览器不支持该来源 => missing（带不支持原因）
   * 3. 没有任何条目 => missing（带缺少采集原因，与失败严格区分）
   * 4. 有值 => 与预算比较得到 ok / exceeded
   */
  private resolveMetric(
    key: MetricKey,
    page: string,
    value: number | null,
    samples: number,
    failuresOnPage: FailureRecord[]
  ): MetricsMap[MetricKey] {
    const sourceFailure = failuresOnPage.find((item) => item.source === key);
    if (sourceFailure) {
      return {
        value: null,
        status: 'failed',
        reason: `采集失败：${sourceFailure.message}`,
        samples: 0
      };
    }
    if (value === null) {
      if (this.buffer.unsupportedSources.includes(key)) {
        return {
          value: null,
          status: 'missing',
          reason: `当前浏览器不支持 ${sourceLabel(key)} 采集 API，本会话无该指标数据`,
          samples: 0
        };
      }
      return emptyMetric(`本会话在页面 ${page} 未采集到 ${sourceLabel(key)} 数据`);
    }
    const metric: MetricsMap[MetricKey] = {
      value,
      status: 'ok',
      reason: '',
      samples
    };
    return evaluateAgainstBudget(metric, budgetFor(this.budget, page, key));
  }

  dispose(): void {
    for (const observer of this.observers) {
      try {
        observer.disconnect();
      } catch {
        /* 忽略断开异常 */
      }
    }
    this.observers = [];
    this.disposed = true;
  }
}

function sourceForEntryType(type: string): MetricKey {
  switch (type) {
    case 'longtask':
      return 'longTask';
    case 'layout-shift':
      return 'cls';
    case 'event':
      return 'inp';
    default:
      return 'longTask';
  }
}

function sourceLabel(key: MetricKey): string {
  const labels: Record<MetricKey, string> = {
    navDuration: '导航耗时',
    longTask: '长任务',
    cls: '布局偏移',
    inp: '输入延迟'
  };
  return labels[key];
}

/**
 * INP 计算：按 interactionId 聚合同一次手势的事件，
 * 取最大 duration；interactionId=0 的条目各自独立参与。
 */
export function computeInp(samples: InteractionSample[]): number {
  const grouped = new Map<number, number>();
  for (const sample of samples) {
    if (sample.interactionId === 0) {
      grouped.set(sample.interactionId + grouped.size + 1, sample.duration);
      continue;
    }
    const previous = grouped.get(sample.interactionId);
    grouped.set(sample.interactionId, previous === undefined ? sample.duration : Math.max(previous, sample.duration));
  }
  const durations = [...grouped.values()];
  return durations.length === 0 ? 0 : Math.max(...durations);
}

export function allMetricKeys(): MetricKey[] {
  return [...METRIC_KEYS];
}
