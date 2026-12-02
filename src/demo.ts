import './index.js';
import type { SplitWorkspace } from './split-workspace.js';

const workspace = document.querySelector<SplitWorkspace>('#main-workspace');
const status = document.querySelector<HTMLElement>('#status');

function announce(message: string): void {
  if (status) {
    status.textContent = message;
  }
}

document.querySelector('#save-button')?.addEventListener('click', () => {
  workspace?.save();
  announce('布局已保存到 localStorage');
});

document.querySelector('#reset-button')?.addEventListener('click', () => {
  workspace?.resetLayout();
  announce('全部面板已均分复位');
});

document.querySelector('#clear-button')?.addEventListener('click', () => {
  workspace?.clearSavedLayout();
  announce('已清除保存的布局，刷新后恢复默认');
});

workspace?.addEventListener('split-layout-saved', () => {
  announce('布局已自动保存');
});

workspace?.addEventListener('split-divider-reset-done', () => {
  announce('相邻面板已均分复位');
});
