import { CallLog } from './call-log.js';
import { LocalDataAdapter, type AdapterRuntimeConfig } from './local-data-adapter.js';
import type { AdapterMode } from './types.js';

export const DEFAULT_DELAY_MS = 1200;
export const MIN_DELAY_MS = 200;
export const MAX_DELAY_MS = 3000;

/**
 * 适配器管理器：持有当前 `LocalDataAdapter` 与“代际” AbortController。
 *
 * 切换模式时：
 * 1. abort 上一代控制器 —— 所有旧模式在途请求立即收到 AbortError，
 *    适配器在提交前退出，不会产生半写入；
 * 2. 生成新一代控制器与新模式配置；
 * 3. 不触碰 DOM、不刷新页面，组件通过 Store 状态变化自然重渲染。
 */
export class AdapterManager {
  readonly callLog: CallLog;
  readonly adapter: LocalDataAdapter;

  private generationController: AbortController;
  private currentMode: AdapterMode = 'sample';
  private currentDelayMs = DEFAULT_DELAY_MS;

  constructor(callLog: CallLog = new CallLog()) {
    this.callLog = callLog;
    const config: AdapterRuntimeConfig = {
      mode: 'sample',
      delayMs: DEFAULT_DELAY_MS,
      failDelayMs: 280,
      sampleLatencyMs: 24,
    };
    this.adapter = new LocalDataAdapter(config, callLog);
    this.generationController = new AbortController();
  }

  get mode(): AdapterMode {
    return this.currentMode;
  }

  get delayMs(): number {
    return this.currentDelayMs;
  }

  /** 当前代际信号；传给所有适配器调用。 */
  get signal(): AbortSignal {
    return this.generationController.signal;
  }

  setDelayMs(delayMs: number): void {
    const clamped = Math.min(MAX_DELAY_MS, Math.max(MIN_DELAY_MS, Math.round(delayMs)));
    this.currentDelayMs = clamped;
    this.adapter.setDelayMs(clamped);
  }

  /**
   * 切换适配器模式。返回被中止的在途请求无法在此精确计数
   * （结算发生在微任务中），调用方依据台账 pending 数量提示。
   */
  switchMode(mode: AdapterMode): void {
    if (mode === this.currentMode) return;
    this.generationController.abort();
    this.generationController = new AbortController();
    this.currentMode = mode;
    this.adapter.setMode(mode);
  }

  /** 自检/测试辅助：当前代际是否已中止。 */
  isCurrentGenerationAborted(): boolean {
    return this.generationController.signal.aborted;
  }
}
