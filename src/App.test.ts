import { cleanup, fireEvent, render, screen, within } from '@testing-library/svelte';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import App from './App.svelte';

const STORAGE_KEY = 'vista.table-view-manager.v1';

function storedState() {
  return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
}

function sidebar() {
  return screen.getByRole('navigation', { name: '已保存的表格视图' });
}

describe('table view manager', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => {
    cleanup();
    localStorage.clear();
  });

  it('protects an unsaved draft before switching views', async () => {
    render(App);
    expect(screen.getByRole('heading', { level: 1, name: '客户营收总览' })).toBeInTheDocument();

    await fireEvent.click(screen.getByRole('button', { name: '紧凑' }));
    expect(screen.getByText('未保存')).toBeInTheDocument();

    await fireEvent.click(within(sidebar()).getByRole('button', { name: /续约风险/ }));
    const dialog = screen.getByRole('dialog', { name: '有未保存的视图设置' });
    expect(within(dialog).getByText('密度')).toBeInTheDocument();

    let state = storedState();
    expect(state.views.find((view: { id: string }) => view.id === 'view-overview').config.density).toBe(
      'comfortable',
    );
    expect(state.draft.density).toBe('compact');

    await fireEvent.click(within(dialog).getByRole('button', { name: '保存并切换' }));
    expect(screen.getByRole('heading', { level: 1, name: '续约风险' })).toBeInTheDocument();

    state = storedState();
    const overview = state.views.find((view: { id: string }) => view.id === 'view-overview');
    expect(overview.config.density).toBe('compact');
    expect(overview.version).toBe(8);
  });

  it('marks stale references for repair and unlocks saving after repair', async () => {
    render(App);
    await fireEvent.click(within(sidebar()).getByRole('button', { name: /活动转化复盘/ }));

    expect(screen.getByText('此视图引用了已删除的列')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /待修复/ })).toBeDisabled();

    await fireEvent.click(screen.getByRole('button', { name: '修复视图' }));
    const dialog = screen.getByRole('dialog', { name: '修复失效视图' });
    expect(within(dialog).getAllByText('已删除').length).toBeGreaterThan(0);
    await fireEvent.click(within(dialog).getByRole('button', { name: '移除失效引用' }));

    expect(screen.queryByText('此视图引用了已删除的列')).not.toBeInTheDocument();
    await fireEvent.click(screen.getByRole('button', { name: '保存更改' }));

    const state = storedState();
    const campaign = state.views.find((view: { id: string }) => view.id === 'view-campaign');
    expect(campaign.version).toBe(3);
    expect(campaign.config.sort).toBeNull();
    expect(campaign.config.columnOrder).not.toContain('campaign');
    expect(campaign.config.filters).toHaveLength(0);
  });

  it('copies, renames, and persists undo history locally', async () => {
    render(App);
    await fireEvent.click(screen.getByRole('button', { name: /复制视图/ }));

    expect(screen.getByRole('heading', { level: 1, name: '客户营收总览 副本' })).toBeInTheDocument();
    let state = storedState();
    expect(state.views).toHaveLength(5);
    expect(state.undoStack).toHaveLength(1);

    await fireEvent.click(screen.getByRole('button', { name: '重命名' }));
    const dialog = screen.getByRole('dialog', { name: '重命名视图' });
    const input = within(dialog).getByLabelText('视图名称');
    await fireEvent.input(input, { target: { value: '重点客户' } });
    await fireEvent.click(within(dialog).getByRole('button', { name: '保存名称' }));
    expect(screen.getByRole('heading', { level: 1, name: '重点客户' })).toBeInTheDocument();

    await fireEvent.click(screen.getByRole('button', { name: '撤销' }));
    expect(screen.getByRole('heading', { level: 1, name: '客户营收总览 副本' })).toBeInTheDocument();

    await fireEvent.click(screen.getByRole('button', { name: '重做' }));
    expect(screen.getByRole('heading', { level: 1, name: '重点客户' })).toBeInTheDocument();

    state = storedState();
    expect(state.undoStack.length).toBeGreaterThan(0);
    expect(state.views.some((view: { name: string }) => view.name === '重点客户')).toBe(true);
  });

  it('restores the default config as a saveable draft', async () => {
    render(App);
    await fireEvent.click(screen.getByRole('button', { name: '恢复默认' }));
    const dialog = screen.getByRole('dialog', { name: '恢复默认配置？' });
    await fireEvent.click(within(dialog).getByRole('button', { name: '恢复默认' }));

    expect(screen.getByText('未保存')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '保存更改' })).toBeEnabled();
    await fireEvent.click(screen.getByRole('button', { name: '保存更改' }));

    const state = storedState();
    const overview = state.views.find((view: { id: string }) => view.id === 'view-overview');
    expect(overview.version).toBe(8);
    expect(overview.config.filters).toHaveLength(0);
    expect(overview.config.sort).toBeNull();
    expect(overview.config.density).toBe('comfortable');
  });

  it('flags referencing views when a column is deleted and can undo it', async () => {
    render(App);
    await fireEvent.click(screen.getByRole('button', { name: /列与顺序/ }));

    const columnsDialog = screen.getByRole('dialog', { name: '列与顺序' });
    await fireEvent.click(
      within(columnsDialog).getByRole('button', { name: '删除 地区 列' }),
    );
    const deleteDialog = screen.getByRole('dialog', { name: '删除「地区」列？' });
    await fireEvent.click(within(deleteDialog).getByRole('button', { name: '删除列' }));

    expect(screen.getByText('此视图引用了已删除的列')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /待修复/ })).toBeDisabled();

    await fireEvent.click(screen.getByRole('button', { name: '撤销' }));
    expect(screen.queryByText('此视图引用了已删除的列')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: '已保存' })).toBeDisabled();
  });
});
