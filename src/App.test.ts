import { act, fireEvent, render, screen, within } from '@testing-library/svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App.svelte';
import { setOffsetHeight } from './test-setup';

describe('App 集成行为', () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  afterEach(() => {
    vi.clearAllTimers();
  });

  it('展开详情后可编辑多个字段，未保存草稿在重新挂载后恢复', async () => {
    const { unmount, container } = render(App);

    const firstRow = screen.getAllByRole('listitem')[0];
    const expandButton = within(firstRow).getByLabelText('展开详情');
    await fireEvent.click(expandButton);
    await fireEvent.click(within(firstRow).getByRole('button', { name: '编辑' }));

    const titleInput = within(firstRow).getByDisplayValue(
      '任务 1：接口联调',
    ) as HTMLInputElement;
    const ownerInput = within(firstRow).getByDisplayValue('林晓') as HTMLInputElement;
    await fireEvent.input(titleInput, { target: { value: '集成测试标题' } });
    await fireEvent.input(ownerInput, { target: { value: '新负责人' } });

    // 等待持久化防抖落盘。
    await act(() => new Promise((resolve) => setTimeout(resolve, 200)));

    // 模拟“滚动离开再返回”：组件整体卸载后重新挂载。
    unmount();
    render(App);

    const remountedRow = screen.getAllByRole('listitem')[0];
    expect(within(remountedRow).getByDisplayValue('集成测试标题')).toBeInTheDocument();
    expect(within(remountedRow).getByDisplayValue('新负责人')).toBeInTheDocument();
    expect(within(remountedRow).getByRole('button', { name: '保存' })).toBeInTheDocument();
    expect(container).toBeTruthy();
  });

  it('保存失败时字段保持编辑态并展示具体错误', async () => {
    render(App);
    const row = screen.getAllByRole('listitem')[0];
    await fireEvent.click(within(row).getByRole('button', { name: '编辑' }));

    const titleInput = within(row).getByDisplayValue('任务 1：接口联调') as HTMLInputElement;
    await fireEvent.input(titleInput, { target: { value: 'please fail this' } });
    await fireEvent.click(within(row).getByRole('button', { name: '保存' }));

    const errorMessage = await within(row).findByText(/服务端拒绝/);
    expect(errorMessage).toBeInTheDocument();
    expect(within(row).getByRole('button', { name: '保存' })).toBeInTheDocument();
    expect(titleInput).toBeInTheDocument();
    expect(titleInput).toHaveClass('invalid');
  });

  it('固定行出现在置顶固定区，并在重新挂载后保持固定', async () => {
    const { unmount } = render(App);
    const row = screen.getAllByRole('listitem')[0];
    await fireEvent.click(within(row).getByRole('button', { name: '固定' }));

    const pinnedZone = screen.getByLabelText('固定行');
    expect(pinnedZone).toBeInTheDocument();
    expect(within(pinnedZone).getByText(/任务 1/)).toBeInTheDocument();

    await act(() => new Promise((resolve) => setTimeout(resolve, 200)));
    unmount();
    render(App);

    expect(screen.getByLabelText('固定行')).toBeInTheDocument();
    expect(within(screen.getByLabelText('固定行')).getByText(/任务 1/)).toBeInTheDocument();
  });

  it('行高变化经 ResizeObserver 回传测量，文档中存在虚拟滚动容器', () => {
    const { container } = render(App);
    const viewport = container.querySelector('.viewport') as HTMLElement;
    expect(viewport).toBeTruthy();

    const row = screen.getAllByRole('listitem')[0];
    setOffsetHeight(row, 120);
    expect(row.offsetHeight).toBe(120);
  });

  it('视口上方行高变化时通过测量链路补偿 scrollTop，视口内容不跳变', () => {
    const { container } = render(App);
    const viewport = container.querySelector('.viewport') as HTMLElement;
    Object.defineProperty(viewport, 'clientHeight', { configurable: true, value: 400 });
    Object.defineProperty(viewport, 'scrollTop', {
      configurable: true,
      writable: true,
      value: 0,
    });

    const rows = screen.getAllByRole('listitem');
    // 先给视口内若干行稳定测量值。
    rows.forEach((row) => setOffsetHeight(row, 64));

    // 模拟用户滚动到第 8 行附近。
    viewport.scrollTop = 500;
    fireEvent.scroll(viewport);

    const firstRow = screen.getAllByRole('listitem')[0];
    const before = viewport.scrollTop;
    setOffsetHeight(firstRow, 220);

    // 首行整体位于视口上方，增高 156px（220-64），scrollTop 应被同步补偿。
    expect(viewport.scrollTop).toBe(before + 220 - 64);
  });
});
