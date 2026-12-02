import type { CommandDef, ScopeDef } from './types';

export const SCOPES: ScopeDef[] = [
  {
    id: 'global',
    kind: 'global',
    label: '全局作用域',
    shortLabel: 'Global',
    description: '浏览器页面内始终注册；用于命令面板、主题和帮助等跨上下文命令。',
    anchorSelector: '[data-scope-anchor="global"]'
  },
  {
    id: 'page:editor',
    kind: 'page',
    label: '页面作用域 · 文档编辑器',
    shortLabel: 'Editor',
    description: '切换到编辑器沙箱并让编辑器区域获得焦点后生效。',
    anchorSelector: '[data-scope-anchor="page:editor"]'
  },
  {
    id: 'page:dashboard',
    kind: 'page',
    label: '页面作用域 · 数据看板',
    shortLabel: 'Dashboard',
    description: '切换到数据看板沙箱并让看板区域获得焦点后生效。',
    anchorSelector: '[data-scope-anchor="page:dashboard"]'
  },
  {
    id: 'modal:palette',
    kind: 'modal',
    label: '弹窗作用域 · 命令面板',
    shortLabel: 'Palette',
    description: '命令面板打开且焦点位于弹窗内时，优先于底层页面作用域。',
    anchorSelector: '[data-scope-anchor="modal:palette"]'
  },
  {
    id: 'modal:settings',
    kind: 'modal',
    label: '弹窗作用域 · 偏好设置',
    shortLabel: 'Settings',
    description: '偏好设置弹窗打开时接管键盘语义，并在关闭后恢复触发元素焦点。',
    anchorSelector: '[data-scope-anchor="modal:settings"]'
  }
];

export const COMMANDS: CommandDef[] = [
  {
    id: 'global.palette',
    title: '打开或关闭命令面板',
    description: '在任意作用域唤起命令索引；面板已打开时再次触发会关闭。',
    scopeId: 'global',
    defaultCombo: 'Ctrl+K',
    keywords: ['command', 'palette', '⌘K', '搜索', '命令面板']
  },
  {
    id: 'global.theme',
    title: '切换明暗主题',
    description: '在浅色与深色工作台之间切换，设置会立即反映到沙箱。',
    scopeId: 'global',
    defaultCombo: 'Ctrl+Alt+T',
    keywords: ['theme', 'dark', 'light', '主题', '暗色']
  },
  {
    id: 'global.help',
    title: '打开快捷键帮助',
    description: '查看当前生效的键位、作用域栈和冲突规则。',
    scopeId: 'global',
    defaultCombo: 'Ctrl+/',
    keywords: ['help', 'shortcut', 'keys', '帮助', '快捷键']
  },
  {
    id: 'global.focusConfigurator',
    title: '聚焦配置器搜索框',
    description: '把键盘焦点移动到左侧命令索引搜索框。',
    scopeId: 'global',
    defaultCombo: 'Alt+C',
    keywords: ['focus', 'search', 'configurator', '聚焦', '搜索']
  },
  {
    id: 'editor.save',
    title: '保存文档',
    description: '在编辑器页面保存当前草稿，并记录最近保存时间。',
    scopeId: 'page:editor',
    defaultCombo: 'Ctrl+S',
    keywords: ['save', 'document', '保存', '文档']
  },
  {
    id: 'editor.runChecks',
    title: '运行文档检查',
    description: '执行一次模拟检查并增加运行计数。',
    scopeId: 'page:editor',
    defaultCombo: 'Ctrl+Enter',
    keywords: ['run', 'check', 'lint', '检查', '运行']
  },
  {
    id: 'editor.focusTerminal',
    title: '聚焦内置终端',
    description: '将焦点移动到编辑器页面的终端输入区域。',
    scopeId: 'page:editor',
    defaultCombo: 'Alt+T',
    keywords: ['terminal', 'focus', '终端', '聚焦']
  },
  {
    id: 'editor.format',
    title: '格式化文档',
    description: '为示例文档应用格式化标记并记录操作。',
    scopeId: 'page:editor',
    defaultCombo: 'Ctrl+Shift+F',
    keywords: ['format', 'prettier', '格式化']
  },
  {
    id: 'dashboard.refresh',
    title: '刷新看板指标',
    description: '重新生成模拟指标并更新刷新时间。',
    scopeId: 'page:dashboard',
    defaultCombo: 'Alt+R',
    keywords: ['refresh', 'reload', 'metrics', '刷新', '指标']
  },
  {
    id: 'dashboard.toggleChart',
    title: '切换图表视图',
    description: '在折线图与柱状图之间切换。',
    scopeId: 'page:dashboard',
    defaultCombo: 'Ctrl+Shift+C',
    keywords: ['chart', 'toggle', 'graph', '图表', '切换']
  },
  {
    id: 'dashboard.export',
    title: '导出看板摘要',
    description: '生成一份模拟导出记录，不会触发真实下载。',
    scopeId: 'page:dashboard',
    defaultCombo: 'Ctrl+E',
    keywords: ['export', 'download', 'csv', '导出']
  },
  {
    id: 'palette.confirm',
    title: '执行面板选中命令',
    description: '执行命令面板中当前高亮的命令。',
    scopeId: 'modal:palette',
    defaultCombo: 'Enter',
    keywords: ['confirm', 'execute', '执行', '确认']
  },
  {
    id: 'palette.close',
    title: '关闭命令面板',
    description: '关闭面板并把焦点恢复到打开前的元素。',
    scopeId: 'modal:palette',
    defaultCombo: 'Escape',
    keywords: ['close', 'cancel', 'dismiss', '关闭', '取消']
  },
  {
    id: 'palette.next',
    title: '选择下一条命令',
    description: '将命令面板高亮项向下移动。',
    scopeId: 'modal:palette',
    defaultCombo: 'ArrowDown',
    keywords: ['next', 'down', 'move', '下一项']
  },
  {
    id: 'palette.prev',
    title: '选择上一条命令',
    description: '将命令面板高亮项向上移动。',
    scopeId: 'modal:palette',
    defaultCombo: 'ArrowUp',
    keywords: ['previous', 'up', 'move', '上一项']
  },
  {
    id: 'settings.save',
    title: '保存偏好设置',
    description: '保存设置弹窗中的模拟偏好并显示成功提示。',
    scopeId: 'modal:settings',
    defaultCombo: 'Ctrl+Enter',
    keywords: ['save', 'preferences', 'settings', '保存', '偏好']
  },
  {
    id: 'settings.close',
    title: '关闭偏好设置',
    description: '关闭设置弹窗并恢复触发按钮焦点。',
    scopeId: 'modal:settings',
    defaultCombo: 'Escape',
    keywords: ['close', 'cancel', 'settings', '关闭']
  },
  {
    id: 'settings.resetBindings',
    title: '撤回本弹窗全部键位覆盖',
    description: '删除设置弹窗作用域中的所有覆盖并恢复默认键位。',
    scopeId: 'modal:settings',
    defaultCombo: 'Ctrl+Shift+R',
    keywords: ['reset', 'revoke', 'defaults', '撤回', '重置']
  }
];

export const SCOPE_MAP = Object.fromEntries(SCOPES.map((scope) => [scope.id, scope])) as Record<
  ScopeDef['id'],
  ScopeDef
>;

export const COMMAND_MAP = Object.fromEntries(COMMANDS.map((command) => [command.id, command])) as Record<
  CommandDef['id'],
  CommandDef
>;

export function commandsForScope(scopeId: ScopeDef['id']): CommandDef[] {
  return COMMANDS.filter((command) => command.scopeId === scopeId);
}
