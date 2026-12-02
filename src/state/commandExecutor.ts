import type { Dispatch, SetStateAction } from 'react';
import { COMMAND_MAP } from '../keybinding/catalog';
import type { PageScopeId, ScopeId } from '../keybinding/types';
import { filterPaletteCommands, formatClock, type AppState, type RunEntry, type ToastMessage } from './store';

export interface CommandExecutorDeps {
  getState: () => AppState;
  setState: Dispatch<SetStateAction<AppState>>;
  nextId: () => number;
  pushToast: (kind: ToastMessage['kind'], title: string, message?: string) => void;
  focusSelector: (selector: string, label?: string) => void;
}

export type CommandExecutor = (commandId: string, sourceScope?: ScopeId) => void;

export function createCommandExecutor(deps: CommandExecutorDeps): CommandExecutor {
  const { getState, setState, nextId, pushToast, focusSelector } = deps;

  return function executeCommand(commandId: string, sourceScope?: ScopeId): void {
    const command = COMMAND_MAP[commandId];
    if (!command) {
      return;
    }

    const current = getState();
    const clock = formatClock();
    let patch: Partial<AppState> = {};
    let toastSpec: { kind: ToastMessage['kind']; title: string; message?: string } | null = null;
    let focusTarget: { selector: string; label: string } | null = null;
    let detail = '命令已执行';

    if (commandId === 'palette.confirm') {
      const filtered = filterPaletteCommands(current.palette.query);
      const target = filtered[current.palette.index] ?? filtered[0];
      if (target) {
        executeCommand(target.id, 'modal:palette');
        setState((previous) => ({ ...previous, openModalId: null }));
      }
      return;
    }

    if (commandId === 'palette.next' || commandId === 'palette.prev') {
      const filtered = filterPaletteCommands(current.palette.query);
      const count = Math.max(filtered.length, 1);
      const index =
        commandId === 'palette.next'
          ? (current.palette.index + 1) % count
          : (current.palette.index - 1 + count) % count;
      patch.palette = { ...current.palette, index };
      detail = `高亮项移动到 ${index + 1}`;
    } else if (commandId === 'global.palette') {
      if (current.openModalId === 'modal:palette') {
        patch.openModalId = null;
        toastSpec = { kind: 'info', title: '命令面板已关闭' };
        detail = '关闭面板';
      } else {
        patch.openModalId = 'modal:palette';
        patch.helpOpen = false;
        toastSpec = { kind: 'info', title: '命令面板已打开', message: '可搜索并执行已索引命令' };
        detail = '打开面板';
      }
    } else if (commandId === 'global.theme') {
      patch.theme = current.theme === 'light' ? 'dark' : 'light';
      toastSpec = {
        kind: 'success',
        title: '主题已切换',
        message: patch.theme === 'dark' ? '深色模式' : '浅色模式'
      };
      detail = patch.theme;
    } else if (commandId === 'global.help') {
      patch.helpOpen = !current.helpOpen;
      patch.openModalId = null;
      toastSpec = { kind: 'info', title: patch.helpOpen ? '快捷键帮助已打开' : '快捷键帮助已关闭' };
      detail = '打开快捷键帮助';
    } else if (commandId === 'global.focusConfigurator') {
      focusTarget = { selector: '[data-config-search]', label: '焦点移动到配置器搜索框' };
      detail = '聚焦命令索引搜索';
    } else if (commandId === 'editor.save') {
      const firstLine = current.editor.text.split('\n')[0]?.slice(0, 28) ?? '文档';
      const terminal = [...current.editor.terminal, `${clock} 已保存 ${firstLine}`].slice(-10);
      patch.editor = { ...current.editor, savedAt: clock, terminal };
      toastSpec = { kind: 'success', title: '文档已保存', message: `最近保存 ${clock}` };
      detail = `保存于 ${clock}`;
    } else if (commandId === 'editor.runChecks') {
      const checksRun = current.editor.checksRun + 1;
      const terminal = [...current.editor.terminal, `${clock} 检查完成：32 项通过，0 个错误`].slice(-10);
      patch.editor = { ...current.editor, checksRun, terminal };
      toastSpec = { kind: 'success', title: '文档检查通过', message: `第 ${checksRun} 次运行` };
      detail = `运行 ${checksRun} 次`;
    } else if (commandId === 'editor.focusTerminal') {
      focusTarget = { selector: '[data-editor-terminal-input]', label: '焦点移动到编辑器终端输入' };
      detail = '聚焦终端';
    } else if (commandId === 'editor.format') {
      const terminal = [...current.editor.terminal, `${clock} 文档格式化完成`].slice(-10);
      patch.editor = { ...current.editor, formatted: true, terminal };
      toastSpec = { kind: 'success', title: '文档已格式化' };
      detail = '格式化完成';
    } else if (commandId === 'dashboard.refresh') {
      const refreshes = current.dashboard.refreshes + 1;
      patch.dashboard = { ...current.dashboard, refreshes, updatedAt: clock };
      toastSpec = { kind: 'success', title: '看板指标已刷新', message: `第 ${refreshes} 次刷新 · ${clock}` };
      detail = `刷新 ${refreshes} 次`;
    } else if (commandId === 'dashboard.toggleChart') {
      patch.dashboard = {
        ...current.dashboard,
        chart: current.dashboard.chart === 'line' ? 'bar' : 'line'
      };
      detail = `切换为${patch.dashboard.chart === 'line' ? '折线图' : '柱状图'}`;
    } else if (commandId === 'dashboard.export') {
      const exports = current.dashboard.exports + 1;
      patch.dashboard = { ...current.dashboard, exports };
      toastSpec = { kind: 'success', title: '看板摘要已导出', message: `模拟导出第 ${exports} 份` };
      detail = `导出 ${exports} 份`;
    } else if (commandId === 'palette.close') {
      patch.openModalId = null;
      toastSpec = { kind: 'info', title: '命令面板已关闭', message: '焦点恢复到打开前元素' };
      detail = '关闭面板';
    } else if (commandId === 'settings.save') {
      patch.settings = { ...current.settings, savedAt: clock };
      toastSpec = { kind: 'success', title: '偏好设置已保存', message: `保存于 ${clock}` };
      detail = `保存于 ${clock}`;
    } else if (commandId === 'settings.close') {
      patch.openModalId = null;
      toastSpec = { kind: 'info', title: '偏好设置已关闭', message: '焦点恢复到触发按钮' };
      detail = '关闭设置';
    } else if (commandId === 'settings.resetBindings') {
      const overrides = { ...current.overrides };
      delete overrides['modal:settings'];
      patch.overrides = overrides;
      toastSpec = {
        kind: 'success',
        title: '已撤回设置弹窗覆盖',
        message: '设置弹窗默认快捷键已恢复'
      };
      detail = '撤回设置作用域覆盖';
    } else {
      detail = '命令已触发';
    }

    if (command.scopeId.startsWith('page:')) {
      patch.activePageId = command.scopeId as PageScopeId;
    }

    const runEntry: RunEntry = {
      id: nextId(),
      at: Date.now(),
      commandId: command.id,
      title: command.title,
      scopeId: sourceScope ?? command.scopeId,
      detail
    };
    setState((previous) => ({ ...previous, ...patch, runs: [runEntry, ...previous.runs].slice(0, 60) }));

    if (toastSpec) {
      pushToast(toastSpec.kind, toastSpec.title, toastSpec.message);
    }
    if (focusTarget) {
      focusSelector(focusTarget.selector, focusTarget.label);
    }
  };
}
