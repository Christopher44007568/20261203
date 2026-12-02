/**
 * 性能预算分析器核心领域类型。
 * 所有持久化数据都保存在浏览器 localStorage 中。
 */

/** 四类受预算管控的指标键 */
export type MetricKey = 'navDuration' | 'longTask' | 'cls' | 'inp';

export const METRIC_KEYS: MetricKey[] = ['navDuration', 'longTask', 'cls', 'inp'];

/** 指标元信息（展示名 / 单位 / 描述） */
export interface MetricMeta {
  key: MetricKey;
  label: string;
  unit: 'ms' | 'score' | 'count';
  description: string;
}

export const METRIC_META: Record<MetricKey, MetricMeta> = {
  navDuration: {
    key: 'navDuration',
    label: '导航耗时',
    unit: 'ms',
    description: 'Navigation Timing 采集的页面加载导航耗时（loadEventEnd - startTime）'
  },
  longTask: {
    key: 'longTask',
    label: '长任务',
    unit: 'ms',
    description: 'PerformanceObserver 采集的单个长任务（>50ms）最大耗时'
  },
  cls: {
    key: 'cls',
    label: '布局偏移',
    unit: 'score',
    description: 'Cumulative Layout Shift，页面生命周期内布局偏移分数总和'
  },
  inp: {
    key: 'inp',
    label: '输入延迟',
    unit: 'ms',
    description: 'Interaction to Next Paint，交互到下一帧绘制的最差耗时'
  }
};

/**
 * 指标判定状态（需求要求三类问题分别展示）：
 * - ok       采集成功且在预算内
 * - exceeded 采集成功但超过预算
 * - missing  缺少采集：浏览器不支持对应 API 或整个会话没有任何条目
 * - failed   采集失败：API 存在但观测过程中抛错 / 回调报错
 */
export type MetricStatus = 'ok' | 'exceeded' | 'missing' | 'failed';

export interface MetricValue {
  /** 指标原始数值；missing / failed 时为 null */
  value: number | null;
  status: MetricStatus;
  /** 状态原因，便于 UI 展示与排查 */
  reason: string;
  /** 参与汇总的原始条目数 */
  samples: number;
}

export type MetricsMap = Record<MetricKey, MetricValue>;

/** 一次交互（Event Timing）记录，用于按交互查看输入延迟 */
export interface InteractionSample {
  id: string;
  /** 交互发生时所在页面（路由） */
  page: string;
  /** 交互类型，如 click / pointerdown / keydown */
  type: string;
  /** performance.now() 时间戳 */
  startTime: number;
  /** 事件处理耗时（processingStart - startTime） */
  processingDuration: number;
  /** interactionId，同一次用户手势的多个事件共享 */
  interactionId: number;
  /** 完整的交互到下一帧耗时，作为 INP 候选 */
  duration: number;
}

/** 单条采集失败记录（API 抛错 / 观察者回调异常等） */
export interface FailureRecord {
  id: string;
  source: MetricKey | 'collector';
  page: string;
  message: string;
  at: number;
}

/** 按页面聚合的指标 */
export interface PageMetric {
  page: string;
  metrics: MetricsMap;
  /** 该页面上发生的交互数量 */
  interactionCount: number;
  /** 该页面上发生的长任务数量 */
  longTaskCount: number;
}

export type RunStatus = 'running' | 'stopped' | 'failed';

/** 一次测试记录（会话）。切换记录时 UI 只读取本对象，杜绝旧会话混入。 */
export interface PerfRun {
  id: string;
  label: string;
  startedAt: number;
  endedAt: number | null;
  status: RunStatus;
  /** 采集过程中发生的失败（与指标级 failed 互补，单独成区展示） */
  failures: FailureRecord[];
  /** 按页面聚合的指标 */
  pages: PageMetric[];
  /** 全部交互明细 */
  interactions: InteractionSample[];
  /** 采集结束时使用的预算快照（ms/score），保证历史记录可复现判定 */
  budgetSnapshot: BudgetConfig;
  schemaVersion: 1;
}

/** 预算配置：默认预算 + 按页面覆盖 */
export interface BudgetConfig {
  defaults: Record<MetricKey, number>;
  overrides: Record<string, Partial<Record<MetricKey, number>>>;
}

/** 本地基线：保存某条记录的页面指标数值，作为后续对比基准 */
export interface Baseline {
  id: string;
  label: string;
  createdAt: number;
  sourceRunId: string | null;
  /** page -> MetricKey -> 基线数值（仅保存采集成功的数值） */
  values: Record<string, Partial<Record<MetricKey, number>>>;
  schemaVersion: 1;
}

/** localStorage 持久化根结构 */
export interface PersistShape {
  runs: PerfRun[];
  budget: BudgetConfig;
  baselines: Baseline[];
  activeRunId: string | null;
  schemaVersion: 1;
}
