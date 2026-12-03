import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/svelte';
import App from './App.svelte';
import { router } from './lib/router/router.svelte';
import { auth } from './lib/demo/auth.svelte';

/**
 * 全应用集成测试：真实挂载 App + 单例路由 + 懒加载 Svelte 页面，
 * 验证导航、分类面板、重试恢复与历史地址在 jsdom 下的完整链路。
 * 焦点 / 真实浏览器历史的深度行为由 scripts/browser-smoke.mjs 在 Chrome 中覆盖。
 */
describe('App 路由错误恢复集成', () => {
  beforeEach(() => {
    auth.setRole('viewer');
    router.stop();
    window.history.pushState({}, '', '/');
  });

  afterEach(() => {
    router.stop();
  });

  it('首页可渲染，项目 #999 展示 404 面板，回到首页恢复', async () => {
    render(App);
    await screen.findByRole('heading', { name: /路由级错误恢复/ });

    await fireEvent.click(screen.getByRole('link', { name: '项目列表' }));
    await screen.findByRole('heading', { name: '项目列表' });

    await fireEvent.click(screen.getByRole('link', { name: '打开不存在的项目 999' }));
    await screen.findByRole('heading', { name: '请求的资源不存在' });
    expect(
      document.querySelector('[data-error-panel]')?.getAttribute('data-kind'),
    ).toBe('not-found');

    await fireEvent.click(screen.getByRole('button', { name: '回到首页' }));
    await screen.findByRole('heading', { name: /路由级错误恢复/ });
    expect(window.location.pathname).toBe('/');
    expect(document.querySelector('[data-error-panel]')).toBeNull();
  });

  it('访客访问管理后台得到 403，切换管理员后重试进入页面', async () => {
    render(App);
    await screen.findByRole('heading', { name: /路由级错误恢复/ });

    await fireEvent.click(screen.getByRole('link', { name: '管理后台' }));
    await screen.findByRole('heading', { name: '你没有访问该页面的权限' });
    expect(
      document.querySelector('[data-error-panel]')?.getAttribute('data-kind'),
    ).toBe('forbidden');

    await fireEvent.click(screen.getByRole('button', { name: '管理员' }));
    await fireEvent.click(screen.getByRole('button', { name: /重试/ }));

    await screen.findByRole('heading', { name: '管理控制台' });
    expect(document.querySelector('table.admin-table')).not.toBeNull();
  });

  it('模块加载失败场景两次重试后恢复，且重试计数可见', async () => {
    render(App);
    await screen.findByRole('heading', { name: /路由级错误恢复/ });

    await fireEvent.click(screen.getByRole('link', { name: '故障演练' }));
    await screen.findByRole('heading', { name: '故障演练场' });

    await fireEvent.click(screen.getByRole('link', { name: '重试只刷新失败模块' }));
    await screen.findByRole('heading', { name: '失败模块未能加载' });
    expect(
      document.querySelector('[data-error-panel]')?.getAttribute('data-kind'),
    ).toBe('module-load');

    await fireEvent.click(screen.getByRole('button', { name: /重试/ }));
    await waitFor(() => {
      expect(
        document.querySelector('[data-error-panel]')?.getAttribute('data-retries'),
      ).toBe('1');
    });

    await fireEvent.click(screen.getByRole('button', { name: /剩余 2 次/ }));
    await screen.findByRole('heading', { name: '失败模块已重新加载' });
    expect(document.querySelector('[data-call-log] li.ok')).not.toBeNull();
  });
});
