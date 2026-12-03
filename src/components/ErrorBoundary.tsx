import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertIcon, RefreshIcon } from './icons';

interface BoundaryProps {
  children: ReactNode;
  /** Label shown in the fallback, e.g. the module name. */
  scope: string;
  onRetry?: () => void;
  compact?: boolean;
}

interface BoundaryState {
  error: Error | null;
}

/**
 * Catches render errors inside a single module (or the whole app) so that
 * one bad config-driven module never blanks the page.
 */
export class ModuleErrorBoundary extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): BoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    // Diagnostics only; the UI keeps running.
    console.error(`[ConfigConsole] module "${this.props.scope}" render failed:`, error, info.componentStack);
  }

  reset = (): void => {
    this.setState({ error: null });
  };

  handleRetry = (): void => {
    this.props.onRetry?.();
    this.setState({ error: null });
  };

  render(): ReactNode {
    const { error } = this.state;
    if (!error) return this.props.children;
    return (
      <div className="module-fallback" role="alert">
        <h4>
          <AlertIcon size={16} />
          {this.props.scope} 渲染异常，已隔离
        </h4>
        <p>{error.message || String(error)}</p>
        <div className="actions">
          <button type="button" className="btn btn-primary btn-sm" onClick={this.handleRetry}>
            <RefreshIcon size={13} />
            重试该模块
          </button>
          <button type="button" className="btn btn-sm" onClick={this.reset}>
            收起错误
          </button>
        </div>
      </div>
    );
  }
}

export class RootErrorBoundary extends Component<{ children: ReactNode }, BoundaryState> {
  state: BoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): BoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[ConfigConsole] root render failed:', error, info);
  }

  render(): ReactNode {
    if (!this.state.error) return this.props.children;
    return (
      <div className="root-fallback">
        <div className="panel root-fallback-card">
          <div className="brand-mark" style={{ width: 56, height: 56 }}>
            <AlertIcon size={28} />
          </div>
          <h1 style={{ margin: 0, fontSize: 20 }}>应用遇到意外错误</h1>
          <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: 13, wordBreak: 'break-all' }}>
            {this.state.error.message}
          </p>
          <p style={{ margin: 0, color: 'var(--text-faint)', fontSize: 12 }}>
            配置加载与校验层已内置安全默认值；请刷新页面重试，或检查 runtime-config.json。
          </p>
          <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
            <RefreshIcon size={15} />
            刷新页面
          </button>
        </div>
      </div>
    );
  }
}
