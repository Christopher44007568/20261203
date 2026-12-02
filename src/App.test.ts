import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import App from './App.svelte';

function currentRow(): HTMLElement {
  const row = document.querySelector('tbody tr[data-current="true"]');
  if (!row) throw new Error('未找到当前差异行');
  return row as HTMLElement;
}

function counterValues(): { current: number; total: number } {
  return {
    current: Number(screen.getByTestId('diff-index-current').textContent),
    total: Number(screen.getByTestId('diff-index-total').textContent),
  };
}

function headerOrder(): string[] {
  return Array.from(document.querySelectorAll('thead th[data-column-key]')).map((th) =>
    th.getAttribute('data-column-key'),
  ) as string[];
}

async function click(testId: string): Promise<void> {
  await fireEvent.click(screen.getByTestId(testId));
}

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe('数据差异网格 App', () => {
  it('渲染两个版本与完整网格，初始定位到第一处差异 1/13', () => {
    render(App);

    expect(screen.getByRole('heading', { level: 1, name: '数据差异网格' })).toBeInTheDocument();
    expect(screen.getByTestId('version-a-card').textContent).toContain('12 行');
    expect(screen.getByTestId('version-b-card').textContent).toContain('13 行');
    expect(screen.getByTestId('diff-table')).toBeInTheDocument();

    expect(counterValues()).toEqual({ current: 1, total: 13 });
    expect(currentRow().getAttribute('data-row-id')).toBe('SO-2026-001');
    expect(currentRow().getAttribute('data-diff-index')).toBe('0');
    expect(screen.getByTestId('detail-row-id').textContent).toBe('SO-2026-001');
  });

  it('下一处/上一处按钮与行点击都让索引和高亮位置匹配', async () => {
    render(App);

    await click('next-diff');
    expect(counterValues()).toEqual({ current: 2, total: 13 });
    expect(currentRow().getAttribute('data-row-id')).toBe('SO-2026-002');
    expect(currentRow().getAttribute('data-diff-index')).toBe('1');
    expect(screen.getByTestId('detail-row-id').textContent).toBe('SO-2026-002');

    await click('prev-diff');
    expect(counterValues()).toEqual({ current: 1, total: 13 });
    expect(currentRow().getAttribute('data-row-id')).toBe('SO-2026-001');

    await fireEvent.click(document.querySelector('tr[data-row-id="SO-2026-007"]') as HTMLElement);
    expect(counterValues()).toEqual({ current: 6, total: 13 });
    expect(currentRow().getAttribute('data-row-id')).toBe('SO-2026-007');
    expect(currentRow().getAttribute('data-diff-index')).toBe('5');
  });

  it('单元格详情展示旧值到新值', () => {
    render(App);
    expect(screen.getByTestId('detail-change-amount')).toBeInTheDocument();
    expect(screen.getByTestId('detail-old-amount').textContent).toContain('128,000');
    expect(screen.getByTestId('detail-new-amount').textContent).toContain('138,000');
    expect(screen.getByTestId('detail-state-amount').textContent).toBe('修改');
  });

  it('“只显示冲突”过滤后索引、高亮与行类型一致，并可切回全部', async () => {
    render(App);

    await click('conflict-only-toggle');
    const toggle = screen.getByTestId('conflict-only-toggle');
    expect(toggle.getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByTestId('filter-conflict').getAttribute('aria-pressed')).toBe('true');

    expect(counterValues()).toEqual({ current: 1, total: 8 });
    expect(currentRow().getAttribute('data-row-id')).toBe('SO-2026-001');
    const renderedRowKinds = Array.from(document.querySelectorAll('tbody tr[data-row-id]')).map((tr) =>
      tr.getAttribute('data-row-kind'),
    );
    expect(renderedRowKinds).toHaveLength(8);
    expect(renderedRowKinds.every((kind) => kind === 'modified')).toBe(true);

    await click('next-diff');
    await click('next-diff');
    await click('next-diff');
    expect(counterValues()).toEqual({ current: 4, total: 8 });
    expect(currentRow().getAttribute('data-row-id')).toBe('SO-2026-004');
    expect(currentRow().getAttribute('data-diff-index')).toBe('3');
    expect(screen.getByTestId('detail-row-id').textContent).toBe('SO-2026-004');

    await click('filter-all');
    expect(screen.getByTestId('conflict-only-toggle').getAttribute('aria-pressed')).toBe('false');
    // 同一差异 SO-2026-004 在全部列表中下标为 3（第 4 处），身份保留、索引重算
    expect(counterValues()).toEqual({ current: 4, total: 13 });
    expect(currentRow().getAttribute('data-row-id')).toBe('SO-2026-004');
    expect(currentRow().getAttribute('data-diff-index')).toBe('3');
  });

  it('“冲突”筛选按钮与“只显示冲突”开关双向同步', async () => {
    render(App);

    await click('filter-conflict');
    expect(counterValues()).toEqual({ current: 1, total: 8 });
    expect(screen.getByTestId('conflict-only-toggle').getAttribute('aria-pressed')).toBe('true');

    await click('conflict-only-toggle');
    expect(counterValues()).toEqual({ current: 1, total: 13 });
    expect(screen.getByTestId('filter-conflict').getAttribute('aria-pressed')).toBe('false');
  });

  it('切换过滤条件后跳转位置始终与差异索引匹配', async () => {
    render(App);

    // 先定位到全部列表第 8 处 SO-2026-010
    await fireEvent.click(document.querySelector('tr[data-row-id="SO-2026-010"]') as HTMLElement);
    expect(counterValues().current).toBe(8);

    // 切到“新增”：当前行不在新列表，落到第一项 SO-2026-013，索引必须是 1/3
    await click('filter-added');
    expect(counterValues()).toEqual({ current: 1, total: 3 });
    expect(currentRow().getAttribute('data-row-id')).toBe('SO-2026-013');
    expect(currentRow().getAttribute('data-diff-index')).toBe('0');

    await click('next-diff');
    expect(counterValues()).toEqual({ current: 2, total: 3 });
    expect(currentRow().getAttribute('data-row-id')).toBe('SO-2026-014');
    expect(currentRow().getAttribute('data-diff-index')).toBe('1');

    // 切到“删除”：落到第一项 SO-2026-011
    await click('filter-removed');
    expect(counterValues()).toEqual({ current: 1, total: 2 });
    expect(currentRow().getAttribute('data-row-id')).toBe('SO-2026-011');
    expect(currentRow().getAttribute('data-diff-index')).toBe('0');

    // 上一处循环到最后一条 SO-2026-012
    await click('prev-diff');
    expect(counterValues()).toEqual({ current: 2, total: 2 });
    expect(currentRow().getAttribute('data-row-id')).toBe('SO-2026-012');
    expect(currentRow().getAttribute('data-diff-index')).toBe('1');

    // 每次跳转后详情面板与计数一致
    expect(screen.getByTestId('detail-row-id').textContent).toBe('SO-2026-012');
    expect(screen.getByTestId('detail-index').textContent).toContain('第 2 / 2 处差异');
  });

  it('列重排不改变差异定位与索引，稳定列键仍指向同一单元格', async () => {
    render(App);
    await click('filter-added');
    await click('next-diff'); // SO-2026-014，第 2/3 处
    expect(currentRow().getAttribute('data-row-id')).toBe('SO-2026-014');

    // 把标识列 id 右移一格（与 customer 交换）
    await fireEvent.click(screen.getByTestId('col-move-right-id'));
    expect(headerOrder().slice(0, 2)).toEqual(['customer', 'id']);
    expect(screen.getByTestId('column-order-preview').children[0].getAttribute('data-testid')).toBe(
      'order-tag-customer',
    );

    // 定位不变
    expect(counterValues()).toEqual({ current: 2, total: 3 });
    expect(currentRow().getAttribute('data-row-id')).toBe('SO-2026-014');
    expect(currentRow().getAttribute('data-diff-index')).toBe('1');

    // 稳定列键的单元格内容仍正确（只是视觉位置移动）
    const idCell = screen.getByTestId('cell-SO-2026-014-id');
    expect(idCell.getAttribute('data-column-key')).toBe('id');
    expect(idCell.textContent).toContain('SO-2026-014');
    expect(idCell.className).toContain('col-id');

    // 继续重排金额列，再跳转，身份依旧正确
    await fireEvent.click(screen.getByTestId('col-move-left-amount'));
    expect(counterValues()).toEqual({ current: 2, total: 3 });
    await click('next-diff');
    expect(counterValues()).toEqual({ current: 3, total: 3 });
    expect(currentRow().getAttribute('data-row-id')).toBe('SO-2026-015');
    expect(screen.getByTestId('cell-SO-2026-015-id').textContent).toContain('SO-2026-015');

    // 重置列顺序后定位仍在
    await click('reset-columns');
    expect(headerOrder()).toEqual([
      'id', 'customer', 'region', 'product', 'amount', 'quantity', 'status', 'owner', 'updatedAt',
    ]);
    expect(counterValues()).toEqual({ current: 3, total: 3 });
    expect(currentRow().getAttribute('data-row-id')).toBe('SO-2026-015');
  });

  it('固定标识列开关切换粘性样式', async () => {
    render(App);
    const table = screen.getByTestId('diff-table');
    expect(table.className).not.toContain('pin-off');

    await fireEvent.click(screen.getByTestId('pin-toggle-input'));
    expect(table.className).toContain('pin-off');

    await fireEvent.click(screen.getByTestId('pin-toggle-input'));
    expect(table.className).not.toContain('pin-off');
  });

  it('关键字搜索收敛导航并在清空后恢复身份', async () => {
    render(App);
    const input = screen.getByTestId('search-input') as HTMLInputElement;

    input.value = '深圳';
    await fireEvent.input(input);
    expect(counterValues()).toEqual({ current: 1, total: 1 });
    expect(currentRow().getAttribute('data-row-id')).toBe('SO-2026-003');
    expect(document.querySelectorAll('tbody tr[data-row-id]')).toHaveLength(1);

    input.value = '';
    await fireEvent.input(input);
    // SO-2026-003 在全部列表下标为 2（第 3 处），身份保留
    expect(counterValues()).toEqual({ current: 3, total: 13 });
    expect(currentRow().getAttribute('data-row-id')).toBe('SO-2026-003');
  });

  it('无匹配时显示空状态并禁用跳转按钮', async () => {
    render(App);
    const input = screen.getByTestId('search-input') as HTMLInputElement;
    input.value = '完全不存在的关键字xyz';
    await fireEvent.input(input);

    expect(counterValues()).toEqual({ current: 0, total: 0 });
    expect(screen.getByTestId('grid-empty')).toBeInTheDocument();
    expect(screen.getByTestId('prev-diff')).toBeDisabled();
    expect(screen.getByTestId('next-diff')).toBeDisabled();
  });

  it('Alt+方向键快捷键跳转差异', async () => {
    render(App);
    await fireEvent.keyDown(window, { key: 'ArrowRight', altKey: true });
    expect(counterValues()).toEqual({ current: 2, total: 13 });
    await fireEvent.keyDown(window, { key: 'ArrowLeft', altKey: true });
    expect(counterValues()).toEqual({ current: 1, total: 13 });
  });
});
