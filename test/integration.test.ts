import { describe, expect, it, afterEach, vi } from 'vitest';
import '../src/index';
import { DRAWER_TAG, INSPECTOR_TAG } from '../src/index';
import type { ErrorDrawerElement, ErrorInspectorElement } from '../src/index';

function nextFrame(): Promise<void> {
  return new Promise((resolve) => requestAnimationFrame(() => resolve()));
}

describe('<error-inspector> 端到端集成', () => {
  afterEach(() => {
    document.body.innerHTML = '';
    localStorage.clear();
  });

  it('采集 → 角标 → 打开抽屉 → 清理错误，业务草稿不受影响', async () => {
    localStorage.setItem('demo:business-draft', JSON.stringify({ title: '重要草稿' }));

    const inspector = document.createElement(INSPECTOR_TAG) as ErrorInspectorElement;
    inspector.dataset.storageKey = 'error-inspector:records';
    document.body.appendChild(inspector);
    await nextFrame();

    // 1. 全局脚本异常被自动采集
    window.dispatchEvent(new ErrorEvent('error', {
      message: 'boom',
      filename: '/app.ts',
      error: new Error('boom')
    }));
    await nextFrame();

    const launcher = inspector.querySelector('error-launcher');
    const badge = launcher?.shadowRoot?.querySelector('.badge') as HTMLElement;
    expect(badge.hidden).toBe(false);
    expect(badge.textContent).toBe('1');

    // 2. 点击触发按钮，抽屉以非模态方式打开
    (launcher?.shadowRoot?.querySelector('button') as HTMLElement).click();
    await nextFrame();

    const drawer = document.querySelector(DRAWER_TAG) as ErrorDrawerElement | null;
    expect(drawer?.open).toBe(true);
    const panel = drawer?.shadowRoot?.querySelector('.panel') as HTMLElement;
    expect(panel.classList.contains('is-open')).toBe(true);
    expect(panel.getAttribute('aria-modal')).toBe('false');
    expect(drawer?.shadowRoot?.querySelectorAll('.group')).toHaveLength(1);

    // 3. 抽屉打开期间主页面表单仍可输入（非模态、无遮罩拦截）
    const input = document.createElement('input');
    input.id = 'business-input';
    document.body.appendChild(input);
    input.value = '继续编辑';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    expect(input.value).toBe('继续编辑');

    // 4. 清理全部错误
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    (drawer?.shadowRoot?.querySelector('[data-action="clear-all"]') as HTMLElement).click();
    await nextFrame();

    expect(inspector.store?.getGroups()).toHaveLength(0);
    expect(drawer?.shadowRoot?.querySelectorAll('.group')).toHaveLength(0);

    // 5. 业务草稿与页面输入完好无损
    expect(JSON.parse(localStorage.getItem('demo:business-draft') as string).title)
      .toBe('重要草稿');
    expect(input.value).toBe('继续编辑');

    // 6. 移除组件后停止采集
    inspector.remove();
    const groupCountAfterRemove = inspector.store?.getGroups().length;
    window.dispatchEvent(new ErrorEvent('error', { message: 'after remove' }));
    expect(inspector.store?.getGroups().length).toBe(groupCountAfterRemove);
    expect(document.querySelector('error-drawer')).toBeNull();
  });
});
