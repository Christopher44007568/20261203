import { ErrorStore } from './store';
import type { ErrorType, InspectorOptions } from './types';

interface ResourceTarget {
  tagName?: string;
  src?: string | HTMLScriptElement;
  href?: string;
}

/**
 * 注册全局监听，采集三类前端错误：
 * 1. window.onerror —— 脚本异常
 * 2. 捕获阶段 error 事件 —— 资源加载失败（img/script/link/...）
 * 3. unhandledrejection —— 未处理的 Promise
 */
export class ErrorCollector {
  readonly store: ErrorStore;
  private started = false;

  private handleWindowError = (event: ErrorEvent): void => {
    const { message, filename, lineno, colno, error } = event;
    // 资源错误在部分浏览器也会冒泡到 window.onerror，但没有 Error 对象，
    // 统一交给捕获阶段的资源处理器，避免重复计数
    if (!error) return;
    this.store.add({
      type: 'script',
      message: String(message || error.message || 'script error'),
      filename: filename || undefined,
      lineno: lineno || undefined,
      colno: colno || undefined,
      stack: error.stack
    });
  };

  private handleResourceError = (event: Event): void => {
    const target = event.target as (ResourceTarget & Node) | null;
    if (!target || target.nodeType !== Node.ELEMENT_NODE || !target.tagName) return;
    const tagName = target.tagName.toLowerCase();
    const resourceUrl = this.readResourceUrl(target);
    this.store.add({
      type: 'resource',
      message: `${tagName} 资源加载失败`,
      tagName,
      resourceUrl,
      filename: resourceUrl
    });
  };

  private handleRejection = (event: PromiseRejectionEvent): void => {
    const reason = event.reason;
    const error = reason instanceof Error ? reason : undefined;
    this.store.add({
      type: 'promise',
      message: error?.message ?? this.describeReason(reason),
      stack: error?.stack,
      reason: this.describeReason(reason)
    });
  };

  constructor(options: InspectorOptions = {}) {
    this.store = new ErrorStore(options);
    if (options.autoStart ?? true) this.start();
  }

  start(): void {
    if (this.started || typeof window === 'undefined') return;
    this.started = true;
    window.addEventListener('error', this.handleWindowError);
    // 资源加载错误不冒泡，必须在捕获阶段监听
    window.addEventListener('error', this.handleResourceError, true);
    window.addEventListener('unhandledrejection', this.handleRejection);
  }

  stop(): void {
    if (!this.started || typeof window === 'undefined') return;
    this.started = false;
    window.removeEventListener('error', this.handleWindowError);
    window.removeEventListener('error', this.handleResourceError, true);
    window.removeEventListener('unhandledrejection', this.handleRejection);
  }

  get isStarted(): boolean {
    return this.started;
  }

  /** 手动上报，便于接入 try/catch 或框架错误边界 */
  report(type: ErrorType, message: string, extra: Record<string, unknown> = {}): void {
    this.store.add({ type, message, ...(extra as object) });
  }

  private readResourceUrl(target: ResourceTarget): string | undefined {
    const src = typeof target.src === 'string' ? target.src : target.src?.src;
    return src || target.href || undefined;
  }

  private describeReason(reason: unknown): string {
    if (reason === undefined) return 'Promise rejected (undefined)';
    if (reason === null) return 'Promise rejected (null)';
    if (typeof reason === 'object') {
      try {
        return JSON.stringify(reason);
      } catch {
        return String(reason);
      }
    }
    return String(reason);
  }
}
