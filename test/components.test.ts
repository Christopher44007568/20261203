import { describe, expect, it, beforeEach, vi } from 'vitest';
import { ErrorStore } from '../src/core/store';
import { defineErrorInspector, DRAWER_TAG, LAUNCHER_TAG } from '../src/index';
import type { ErrorDrawerElement, ErrorLauncherElement } from '../src/index';

function nextFrame(): Promise<void> {
  return new Promise((resolve) => requestAnimationFrame(() => resolve()));
}

function memoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (key: string) => map.get(key) ?? null,
    key: (index: number) => [...map.keys()][index] ?? null,
    removeItem: (key: string) => void map.delete(key),
    setItem: (key: string, value: string) => void map.set(key, value)
  };
}

describe('错误审阅抽屉组件', () => {
  beforeEach(() => {
    defineErrorInspector();
    document.body.innerHTML = '';
  });

  function mount(): { store: ErrorStore; drawer: ErrorDrawerElement } {
    const store = new ErrorStore({ storage: memoryStorage() });
    const drawer = document.createElement(DRAWER_TAG) as ErrorDrawerElement;
    document.body.appendChild(drawer);
    drawer.store = store;
    return { store, drawer };
  }

  it('渲染合并分组并展示累计次数', async () => {
    const { store, drawer } = mount();
    store.add({ type: 'script', message: 'same error', filename: '/a.ts' });
    store.add({ type: 'script', message: 'same error', filename: '/a.ts' });
    store.add({ type: 'promise', message: 'rejected' });
    drawer.open = true;
    await nextFrame();

    const groups = drawer.shadowRoot?.querySelectorAll('.group');
    expect(groups).toHaveLength(2);
    expect(drawer.shadowRoot?.querySelector('.count')?.textContent).toBe('×2');
    drawer.remove();
  });

  it('类型筛选只显示匹配分组', async () => {
    const { store, drawer } = mount();
    store.add({ type: 'script', message: 's' });
    store.add({ type: 'promise', message: 'p' });
    drawer.open = true;

    const select = drawer.shadowRoot?.querySelector(
      '[data-filter="type"]'
    ) as HTMLSelectElement;
    select.value = 'promise';
    select.dispatchEvent(new Event('change', { bubbles: true }));
    await nextFrame();

    expect(drawer.shadowRoot?.querySelectorAll('.group')).toHaveLength(1);
    expect(drawer.shadowRoot?.querySelector('.badge')?.textContent).toBe('未处理 Promise');
    drawer.remove();
  });

  it('时间预设筛选基于最近发生时间', async () => {
    const { store, drawer } = mount();
    const fixedNow = new Date('2026-12-03T08:00:00Z').getTime();
    vi.spyOn(Date, 'now').mockReturnValue(fixedNow);
    store.add({ type: 'script', message: 'fresh', timestamp: fixedNow });
    store.add({
      type: 'script',
      message: 'ancient',
      timestamp: fixedNow - 2 * 60 * 60 * 1000
    });
    drawer.open = true;
    await nextFrame();

    const select = drawer.shadowRoot?.querySelector(
      '[data-filter="time"]'
    ) as HTMLSelectElement;
    select.value = '1h';
    select.dispatchEvent(new Event('change', { bubbles: true }));
    await nextFrame();

    const messages = [...drawer.shadowRoot?.querySelectorAll('.message') ?? []]
      .map((node) => node.textContent);
    expect(messages).toEqual(['fresh']);
    vi.restoreAllMocks();
    drawer.remove();
  });

  it('清理全部后列表为空且发出 clear 事件', async () => {
    const { store, drawer } = mount();
    let cleared = false;
    store.on('clear', () => {
      cleared = true;
    });
    store.add({ type: 'script', message: 'x' });
    const confirmSpy = vi_spyConfirm();
    drawer.open = true;

    (drawer.shadowRoot?.querySelector('[data-action="clear-all"]') as HTMLElement).click();
    await nextFrame();

    expect(cleared).toBe(true);
    expect(store.getGroups()).toHaveLength(0);
    expect(drawer.shadowRoot?.querySelectorAll('.group')).toHaveLength(0);
    confirmSpy.mockRestore();
    drawer.remove();
  });

  it('展开分组可查看原始样本与堆栈', async () => {
    const { store, drawer } = mount();
    store.add({
      type: 'script',
      message: 'x',
      stack: 'Error: x\n  at fn (/a.ts:1:1)'
    });
    drawer.open = true;
    await nextFrame();

    expect(drawer.shadowRoot?.querySelector('.samples')).toBeNull();
    (drawer.shadowRoot?.querySelector('[data-action="toggle-group"]') as HTMLElement).click();
    expect(drawer.shadowRoot?.querySelector('.stack')?.textContent).toContain('at fn');
    drawer.remove();
  });

  it('抽屉为非模态：host 与 backdrop 不拦截页面点击', () => {
    const { drawer } = mount();
    drawer.open = true;

    expect(drawer.shadowRoot?.host.hasAttribute('open')).toBe(true);
    const backdrop = drawer.shadowRoot?.querySelector('.backdrop') as HTMLElement;
    expect(backdrop.hidden).toBe(true);

    const panel = drawer.shadowRoot?.querySelector('.panel') as HTMLElement;
    expect(panel.getAttribute('aria-modal')).toBe('false');
    expect(getComputedStyle(panel).pointerEvents).toBe('auto');
    // 面板未占满视口，其余区域没有遮罩层接管事件 → 主页面可继续操作
    expect(panel.getBoundingClientRect().width).toBeLessThan(window.innerWidth);
    drawer.remove();
  });

  it('ESC 关闭抽屉', () => {
    const { drawer } = mount();
    drawer.open = true;
    drawer.shadowRoot?.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })
    );
    expect(drawer.open).toBe(false);
    drawer.remove();
  });

  it('抽屉打开时不阻塞主页面元素的点击', async () => {
    const { drawer } = mount();
    const pageButton = document.createElement('button');
    let clicked = false;
    pageButton.addEventListener('click', () => {
      clicked = true;
    });
    document.body.appendChild(pageButton);

    drawer.open = true;
    await nextFrame();
    pageButton.click();

    expect(clicked).toBe(true);
    expect(drawer.open).toBe(true);
    pageButton.remove();
    drawer.remove();
  });
});

describe('错误触发按钮组件', () => {
  it('点击按钮派发打开事件，未读角标随 store 更新', () => {
    const store = new ErrorStore({ storage: memoryStorage() });
    const launcher = document.createElement(LAUNCHER_TAG) as ErrorLauncherElement;
    document.body.appendChild(launcher);
    launcher.store = store;

    let opened = false;
    document.addEventListener('error-inspector-open', () => {
      opened = true;
    }, { once: true });
    (launcher.shadowRoot?.querySelector('button') as HTMLElement).click();
    expect(opened).toBe(true);

    store.add({ type: 'script', message: 'new' });
    const badge = launcher.shadowRoot?.querySelector('.badge') as HTMLElement;
    expect(badge.hidden).toBe(false);
    expect(badge.textContent).toBe('1');

    store.markRead();
    expect(badge.hidden).toBe(true);
    launcher.remove();
  });
});

function vi_spyConfirm() {
  return vi.spyOn(window, 'confirm').mockReturnValue(true);
}
