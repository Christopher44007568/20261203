import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/svelte';
import ErrorPanel from './ErrorPanel.svelte';
import {
  ForbiddenError,
  ModuleLoadError,
  ResourceNotFoundError,
  UnknownRouteError,
} from '../lib/errors/types';
import type { ErrorView } from '../lib/router/types';

function makeView(
  kind: ErrorView['error']['kind'],
  overrides: Partial<ErrorView> = {},
): ErrorView {
  const error =
    kind === 'module-load'
      ? new ModuleLoadError('Failed to fetch dynamically imported module: /assets/x.js', {
          details: { injected: true },
        })
      : kind === 'forbidden'
        ? new ForbiddenError('管理控制台仅对管理员开放（当前身份：访客）')
        : kind === 'not-found'
          ? new ResourceNotFoundError('项目 #999 不存在或已被删除')
          : new UnknownRouteError('Cannot read properties of undefined (reading "board")');

  return {
    kind: 'error',
    episode: 1,
    url: '/demo',
    route: null,
    params: {},
    error,
    retriesUsed: 0,
    maxRetries: 3,
    exhausted: false,
    retrying: false,
    source: 'push',
    ...overrides,
  };
}

function renderPanel(view: ErrorView) {
  const onRetry = vi.fn();
  const onBack = vi.fn();
  const onHome = vi.fn();
  const onReload = vi.fn();
  const utils = render(ErrorPanel, {
    props: { view, onRetry, onBack, onHome, onReload },
  });
  return { ...utils, onRetry, onBack, onHome, onReload };
}

describe('ErrorPanel 分类呈现', () => {
  it('模块加载失败：展示分类标题、技术详情入口与重试按钮，且面板挂载即聚焦', () => {
    const { container } = renderPanel(makeView('module-load', { url: '/lab/module-retry' }));

    const panel = container.querySelector('[data-error-panel]') as HTMLElement;
    expect(panel).toBeInTheDocument();
    expect(panel.dataset.kind).toBe('module-load');
    expect(panel.getAttribute('role')).toBe('alert');

    expect(screen.getByText('模块加载失败')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '失败模块未能加载' })).toBeInTheDocument();
    const message = container.querySelector('.error-message') as HTMLElement;
    expect(message).toHaveTextContent(/Failed to fetch dynamically imported module/);
    expect(screen.getByText('技术详情（ChunkLoadError）')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /重试/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '回退' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '回到首页' })).toBeInTheDocument();

    expect(document.activeElement).toBe(panel);
  });

  it('权限不足：展示 403 与切换身份提示', () => {
    renderPanel(makeView('forbidden', { url: '/admin' }));
    expect(screen.getByText('权限不足')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '你没有访问该页面的权限' })).toBeInTheDocument();
    expect(screen.getByText('HTTP 403')).toBeInTheDocument();
    expect(screen.getByText(/切换为「管理员」/)).toBeInTheDocument();
  });

  it('资源缺失：展示 404 与资源消息', () => {
    const { container } = renderPanel(makeView('not-found', { url: '/projects/999' }));
    expect(screen.getByText('资源缺失')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '请求的资源不存在' })).toBeInTheDocument();
    expect(screen.getByText('HTTP 404')).toBeInTheDocument();
    expect(container.querySelector('.error-message')).toHaveTextContent(/项目 #999 不存在/);
  });

  it('未知异常：展示兜底标题与原始消息', () => {
    const { container } = renderPanel(makeView('unknown'));
    expect(screen.getByText('未知异常')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '页面遇到了未预期的问题' })).toBeInTheDocument();
    expect(container.querySelector('.error-message')).toHaveTextContent(/reading "board"/);
  });
});

describe('ErrorPanel 操作与重试预算', () => {
  it('点击重试 / 回退 / 首页分别触发对应回调', async () => {
    const { onRetry, onBack, onHome } = renderPanel(makeView('module-load'));

    await fireEvent.click(screen.getByRole('button', { name: /^重试/ }));
    expect(onRetry).toHaveBeenCalledTimes(1);

    await fireEvent.click(screen.getByRole('button', { name: '回退' }));
    expect(onBack).toHaveBeenCalledTimes(1);

    await fireEvent.click(screen.getByRole('button', { name: '回到首页' }));
    expect(onHome).toHaveBeenCalledTimes(1);
  });

  it('重试中展示内联进度并以 aria-disabled 阻止重复触发', () => {
    renderPanel(makeView('module-load', { retrying: true, retriesUsed: 1 }));
    expect(screen.getByRole('status')).toHaveTextContent(/正在重新加载失败模块/);
    const retryButton = screen.getByRole('button', { name: /正在重试/ });
    expect(retryButton).toHaveAttribute('aria-busy', 'true');
    expect(retryButton).toHaveAttribute('aria-disabled', 'true');
  });

  it('已用 1 次重试时按钮显示剩余次数', () => {
    renderPanel(makeView('module-load', { retriesUsed: 1 }));
    expect(screen.getByRole('button', { name: /剩余 2 次/ })).toBeInTheDocument();
    expect(screen.getByText('重试：1/3')).toBeInTheDocument();
  });

  it('封顶后显示停止循环说明与“重新加载整个应用”，重试按钮进入 aria-disabled', async () => {
    const { container, onRetry, onReload } = renderPanel(
      makeView('module-load', { retriesUsed: 3, exhausted: true }),
    );
    const panel = container.querySelector('[data-error-panel]') as HTMLElement;
    expect(panel.dataset.exhausted).toBe('true');
    expect(screen.getByText(/已连续重试 3 次仍未恢复/)).toBeInTheDocument();

    const reloadButton = screen.getByRole('button', { name: /重新加载整个应用/ });
    await fireEvent.click(reloadButton);
    expect(onReload).toHaveBeenCalledTimes(1);

    const retryButton = screen.getByRole('button', { name: /重试次数已用完/ });
    expect(retryButton).toHaveAttribute('aria-disabled', 'true');
    await fireEvent.click(retryButton);
    expect(onRetry).not.toHaveBeenCalled();

    await vi.waitFor(() => {
      expect(document.activeElement).toBe(reloadButton);
    });
  });
});
