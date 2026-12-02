import { flushSession, resumeSession, startSession, stopSession } from './session';
import {
  deleteRun as deleteRunStorage,
  loadPersist,
  saveBudget as persistBudget
} from './storage';
import { createBaselineFromRun, deleteBaseline as removeBaseline, listBaselines } from './baseline';
import type { CollectorDeps } from './collector';
import type { Baseline, BudgetConfig, PerfRun } from './types';
import { deepClone } from './json';

/**
 * 全局应用状态（Svelte 5 runes）。
 * 关键约束：切换 selectedRunId 后，视图只从 selectedRun 快照读取，
 * 实时采集缓冲独立存在，停止/落库前不会进入任何历史记录。
 */
class AppState {
  runs = $state<PerfRun[]>([]);
  baselines = $state<Baseline[]>([]);
  budget = $state<BudgetConfig>(loadPersist().budget);
  selectedRunId = $state<string | null>(null);
  activeRunId = $state<string | null>(null);
  selectedBaselineId = $state<string | null>(null);
  lastError = $state<string | null>(null);

  private collector: import('./collector').PerformanceCollector | null = null;
  private flushTimer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    const persisted = loadPersist();
    this.runs = persisted.runs;
    this.baselines = listBaselines();
    this.selectedRunId = persisted.runs[0]?.id ?? null;
  }

  get selectedRun(): PerfRun | null {
    if (!this.selectedRunId) {
      return null;
    }
    // 严格按 id 查找，视图永远不会读到其他会话的数据
    return this.runs.find((run) => run.id === this.selectedRunId) ?? null;
  }

  get selectedBaseline(): Baseline | null {
    if (!this.selectedBaselineId) {
      return null;
    }
    return this.baselines.find((item) => item.id === this.selectedBaselineId) ?? null;
  }

  get isRecording(): boolean {
    return this.collector !== null;
  }

  private browserDeps(): CollectorDeps {
    return {
      performance: window.performance,
      PerformanceObserver: window.PerformanceObserver,
      getPage: () => window.location.pathname || '/',
      now: () => performance.now()
    };
  }

  /** 页面加载时尝试恢复进行中的会话（整页重载场景） */
  tryResume(): void {
    try {
      const handle = resumeSession(this.budget, this.browserDeps());
      if (!handle) {
        return;
      }
      this.collector = handle.collector;
      this.activeRunId = handle.run.id;
      this.selectedRunId = handle.run.id;
      this.startFlushTimer(handle.run.label);
    } catch (error) {
      this.lastError = `恢复会话失败：${error instanceof Error ? error.message : String(error)}`;
    }
  }

  startRecording(label: string): void {
    try {
      if (this.collector) {
        return;
      }
      const handle = startSession(this.budget, label, this.browserDeps());
      this.collector = handle.collector;
      this.activeRunId = handle.run.id;
      this.selectedRunId = handle.run.id;
      this.runs = loadPersist().runs;
      this.startFlushTimer(label);
    } catch (error) {
      this.lastError = `启动采集失败：${error instanceof Error ? error.message : String(error)}`;
    }
  }

  stopRecording(): void {
    if (!this.collector) {
      return;
    }
    const label = this.runs.find((run) => run.id === this.activeRunId)?.label ?? '未命名测试';
    const run = stopSession(this.collector, label);
    this.collector = null;
    this.activeRunId = null;
    this.stopFlushTimer();
    this.runs = loadPersist().runs;
    this.selectedRunId = run.id;
  }

  /** 切换查看的测试记录；进行中的采集缓冲不会进入该视图 */
  selectRun(runId: string): void {
    this.selectedRunId = runId;
  }

  removeRun(runId: string): void {
    if (runId === this.activeRunId) {
      this.stopRecording();
    }
    deleteRunStorage(runId);
    this.runs = loadPersist().runs;
    if (this.selectedRunId === runId) {
      this.selectedRunId = this.runs[0]?.id ?? null;
    }
  }

  saveBudget(budget: BudgetConfig): void {
    try {
      persistBudget(budget);
      this.budget = deepClone(budget);
    } catch (error) {
      this.lastError = `预算保存失败：${error instanceof Error ? error.message : String(error)}`;
    }
  }

  saveAsBaseline(runId: string, label: string): void {
    const run = this.runs.find((item) => item.id === runId);
    if (!run) {
      return;
    }
    const baseline = createBaselineFromRun(run, label);
    this.baselines = listBaselines();
    this.selectedBaselineId = baseline.id;
  }

  removeBaseline(id: string): void {
    removeBaseline(id);
    this.baselines = listBaselines();
    if (this.selectedBaselineId === id) {
      this.selectedBaselineId = null;
    }
  }

  selectBaseline(id: string | null): void {
    this.selectedBaselineId = id;
  }

  /** 演示 / 自测：向当前活动会话注入一次交互 */
  demoPushInteraction(duration: number, page = '/demo'): void {
    if (!this.collector) {
      return;
    }
    this.collector.pushInteraction({
      page,
      type: 'click',
      startTime: performance.now(),
      processingDuration: duration * 0.6,
      interactionId: Math.floor(Math.random() * 100000) + 1,
      duration
    });
    this.flushNow();
  }

  demoPushLongTask(duration: number, page = '/demo'): void {
    if (!this.collector) {
      return;
    }
    this.collector.pushLongTask(page, duration, performance.now());
    this.flushNow();
  }

  demoPushLayoutShift(value: number, page = '/demo'): void {
    if (!this.collector) {
      return;
    }
    this.collector.pushLayoutShift(page, value, performance.now());
    this.flushNow();
  }

  /** 演示 / 自测：注入采集失败，验证 failed 与 missing 分区展示 */
  demoInjectFailure(source: 'longTask' | 'cls' | 'inp' | 'collector', page = '/demo'): void {
    if (!this.collector) {
      return;
    }
    this.collector.pushFailure(source, `模拟 ${source} 采集回调异常（演示注入）`, page);
    this.flushNow();
  }

  flushNow(): void {
    if (!this.collector || !this.activeRunId) {
      return;
    }
    const label = this.runs.find((run) => run.id === this.activeRunId)?.label ?? '未命名测试';
    const run = flushSession(this.collector, label);
    this.runs = loadPersist().runs;
    if (this.selectedRunId === run.id) {
      // 保持选中当前会话，仅更新该 id 对应快照
      this.selectedRunId = run.id;
    }
  }

  dismissError(): void {
    this.lastError = null;
  }

  private startFlushTimer(label: string): void {
    this.stopFlushTimer();
    this.flushTimer = setInterval(() => {
      if (this.collector) {
        try {
          flushSession(this.collector, label);
          this.runs = loadPersist().runs;
        } catch (error) {
          this.lastError = `采集数据落盘失败：${error instanceof Error ? error.message : String(error)}`;
        }
      }
    }, 2000);
  }

  private stopFlushTimer(): void {
    if (this.flushTimer !== null) {
      clearInterval(this.flushTimer);
      this.flushTimer = null;
    }
  }
}

export const appState = new AppState();
