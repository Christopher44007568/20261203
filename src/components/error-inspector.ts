import { ErrorCollector } from '../core/collector';
import type { InspectorOptions, MergeRule } from '../core/types';
export { ErrorDrawerElement } from './error-drawer';
export { ErrorLauncherElement } from './error-launcher';
import { ErrorDrawerElement } from './error-drawer';
import { ErrorLauncherElement } from './error-launcher';

export const DRAWER_TAG = 'error-drawer';
export const LAUNCHER_TAG = 'error-launcher';
export const INSPECTOR_TAG = 'error-inspector';

let registered = false;

export function defineErrorInspector(): void {
  if (registered) return;
  customElements.define(LAUNCHER_TAG, ErrorLauncherElement);
  customElements.define(DRAWER_TAG, ErrorDrawerElement);
  customElements.define(INSPECTOR_TAG, ErrorInspectorElement);
  registered = true;
}

/**
 * 门面组件：创建采集器，串联触发按钮与审阅抽屉。
 * <error-inspector></error-inspector> 即可获得完整能力。
 */
export class ErrorInspectorElement extends HTMLElement {
  private collector: ErrorCollector | null = null;
  private drawer: ErrorDrawerElement | null = null;
  private launcher: ErrorLauncherElement | null = null;
  private pendingRules: MergeRule[] | undefined;

  connectedCallback(): void {
    defineErrorInspector();
    if (this.collector) return;
    this.collector = new ErrorCollector(this.readOptions());

    this.drawer = document.createElement(DRAWER_TAG) as ErrorDrawerElement;
    this.drawer.store = this.collector.store;
    document.body.appendChild(this.drawer);

    this.launcher = document.createElement(LAUNCHER_TAG) as ErrorLauncherElement;
    this.launcher.store = this.collector.store;
    this.appendChild(this.launcher);

    this.addEventListener('error-inspector-open', () => {
      if (this.drawer) this.drawer.open = true;
    });
  }

  disconnectedCallback(): void {
    this.collector?.stop();
    this.drawer?.remove();
    this.launcher?.remove();
    this.collector = null;
    this.drawer = null;
    this.launcher = null;
  }

  get store() {
    return this.collector?.store ?? null;
  }

  /** 供 demo / 业务代码手动上报 */
  report(...args: Parameters<ErrorCollector['report']>): void {
    this.collector?.report(...args);
  }

  /** 以编程方式注入自定义合并规则（函数无法用属性表达），需在连接前调用 */
  setMergeRules(rules: MergeRule[]): void {
    this.pendingRules = rules;
  }

  private readOptions(): InspectorOptions {
    const options: InspectorOptions = {};
    const maxGroups = Number(this.dataset.maxGroups);
    const maxSamples = Number(this.dataset.maxSamples);
    const storageKey = this.dataset.storageKey;
    if (Number.isFinite(maxGroups) && maxGroups > 0) options.maxGroups = maxGroups;
    if (Number.isFinite(maxSamples) && maxSamples > 0) options.maxSamples = maxSamples;
    if (storageKey) options.storageKey = storageKey;
    if (this.pendingRules) options.mergeRules = this.pendingRules;
    return options;
  }
}

defineErrorInspector();
