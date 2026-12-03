import type {
  CommandEntry,
  CommandOutcome,
  CommandPreview,
  PaletteContext,
} from './model';

export interface DemoActions {
 createDocument(): CommandOutcome;
 duplicateActiveDocument(): CommandOutcome;
 deleteActiveDocument(): CommandOutcome;
 undo(): CommandOutcome;
 redo(): CommandOutcome;
 toggleSidebar(): CommandOutcome;
 toggleFocusMode(): CommandOutcome;
 toggleSortMode(): CommandOutcome;
 exportActiveDocument(): Promise<CommandOutcome>;
 copyActiveDocument(): Promise<CommandOutcome>;
 clearRecentRecords(): CommandOutcome;
 resetFocusLayout(): CommandOutcome;
}

const activeDocument = (context: PaletteContext) =>
  context.documents.find((document) => document.id === context.activeDocumentId);

const noActiveDocument = {
  available: false,
  reason: '请先打开一篇文档',
} as const;

export function createDemoCommands(actions: DemoActions): CommandEntry[] {
  return [
    {
      kind: 'command',
      id: 'command:new-document',
      title: '新建文档',
      subtitle: '创建一篇空白文档并立即开始书写',
      aliases: ['new', 'create', '新建', '创建文档', '空白文档'],
      keywords: ['document', 'draft', 'write', '草稿'],
      shortcut: 'Ctrl+N',
      scope: 'documents',
      preview: {
        summary: '创建一篇新的本地文档。',
        effects: ['生成一篇未命名草稿', '切换编辑器到新文档', '加入最近记录'],
        reversible: '可通过删除文档撤销',
      },
      run: () => actions.createDocument(),
    },
    {
      kind: 'command',
      id: 'command:duplicate-document',
      title: '复制当前文档',
      subtitle: '基于当前内容创建独立副本',
      aliases: ['duplicate', 'copy doc', '复制', '副本'],
      keywords: ['clone', 'backup', '备份'],
      scope: 'documents',
      availability: (context) =>
        activeDocument(context) ? { available: true } : noActiveDocument,
      preview: (context) => {
        const document = activeDocument(context);
        return {
          summary: document
            ? `复制「${document.title}」的全部内容。`
            : '复制当前文档的全部内容。',
          effects: ['创建独立文档副本', '保留原文标题与别名', '自动切换到副本'],
          reversible: '删除副本即可恢复原状',
        };
      },
      run: () => actions.duplicateActiveDocument(),
    },
    {
      kind: 'command',
      id: 'command:delete-document',
      title: '删除当前文档',
      subtitle: '从本地工作区永久移除当前文档',
      aliases: ['delete', 'remove', '删除', '移除'],
      keywords: ['trash', 'destructive', '清空'],
      scope: 'workspace',
      availability: (context) => {
        if (!activeDocument(context)) return noActiveDocument;
        if (context.documents.length <= 1) {
          return { available: false, reason: '工作区至少需要保留一篇文档' };
        }
        return { available: true };
      },
      preview: (context): CommandPreview => ({
        summary: activeDocument(context)
          ? `删除「${activeDocument(context)?.title}」及其本地内容。`
          : '删除当前文档及其本地内容。',
        effects: ['从文档列表移除当前文档', '切换到相邻文档', '清理本地阅读状态'],
        warning: '此操作不会同步到云端，且无法通过撤销恢复。',
      }),
      run: () => actions.deleteActiveDocument(),
    },
    {
      kind: 'command',
      id: 'command:undo',
      title: '撤销上一次变更',
      subtitle: '回退最近的文档或布局修改',
      aliases: ['undo', 'revert', '撤销', '回退'],
      keywords: ['history', 'back', '恢复'],
      shortcut: 'Ctrl+Z',
      scope: 'history',
      availability: (context) => ({
        available: context.canUndo,
        reason: context.canUndo ? undefined : '没有可撤销的变更',
      }),
      preview: {
        summary: '回到上一个稳定的工作区状态。',
        effects: ['撤销最近一次内容或布局变更', '更新撤销与重做栈'],
        reversible: '可立即重做',
      },
      run: () => actions.undo(),
    },
    {
      kind: 'command',
      id: 'command:redo',
      title: '重做上一次撤销',
      subtitle: '重新应用刚刚回退的变更',
      aliases: ['redo', 'forward', '重做', '前进'],
      keywords: ['history', 'restore'],
      shortcut: 'Ctrl+Shift+Z',
      scope: 'history',
      availability: (context) => ({
        available: context.canRedo,
        reason: context.canRedo ? undefined : '没有可重做的变更',
      }),
      preview: {
        summary: '重新应用上一次被撤销的变更。',
        effects: ['恢复最近一次回退的内容', '更新撤销与重做栈'],
        reversible: '可再次撤销',
      },
      run: () => actions.redo(),
    },
    {
      kind: 'command',
      id: 'command:toggle-sidebar',
      title: '切换侧边栏',
      subtitle: '显示或隐藏左侧文档导航',
      aliases: ['sidebar', 'nav', '侧栏', '导航'],
      keywords: ['layout', 'toggle', 'panel'],
      shortcut: 'Ctrl+B',
      scope: 'view',
      preview: (context) => ({
        summary: context.sidebarVisible ? '隐藏左侧文档导航栏。' : '显示左侧文档导航栏。',
        effects: [
          '调整编辑器可用宽度',
          '保留当前文档和滚动位置',
          '只影响本机布局偏好',
        ],
        reversible: '再次执行即可切换回来',
      }),
      run: () => actions.toggleSidebar(),
    },
    {
      kind: 'command',
      id: 'command:toggle-focus',
      title: '切换专注模式',
      subtitle: '收起导航与活动栏，只保留当前文档',
      aliases: ['focus', 'zen', '专注', '沉浸'],
      keywords: ['layout', 'minimal', '写作'],
      shortcut: 'Ctrl+Shift+F',
      scope: 'view',
      preview: (context) => ({
        summary: context.focusMode ? '退出专注模式并恢复工作台。' : '进入无干扰的专注写作模式。',
        effects: [
          '隐藏左侧导航和右侧活动栏',
          '保留当前文档的正文与光标上下文',
          '布局偏好保存在本机',
        ],
        reversible: '再次执行即可退出专注模式',
      }),
      run: () => actions.toggleFocusMode(),
    },
    {
      kind: 'command',
      id: 'command:toggle-sort',
      title: '切换文档排序',
      subtitle: '在最近更新与标题顺序之间切换',
      aliases: ['sort', 'order', '排序', '排列'],
      keywords: ['updated', 'title', '列表'],
      scope: 'view',
      preview: (context) => ({
        summary:
          context.sortMode === 'updated'
            ? '将文档列表改为按标题字母顺序排列。'
            : '将文档列表改为按最近更新时间排列。',
        effects: ['重新排列侧边栏文档', '保留当前打开的文档', '更新本机排序偏好'],
        reversible: '再次执行即可切回',
      }),
      run: () => actions.toggleSortMode(),
    },
    {
      kind: 'command',
      id: 'command:export-markdown',
      title: '导出当前文档为 Markdown',
      subtitle: '下载保留标题层级的本地 .md 文件',
      aliases: ['export', 'download', 'markdown', '导出', '下载'],
      keywords: ['md', 'file', 'backup'],
      scope: 'workspace',
      availability: (context) =>
        activeDocument(context) ? { available: true } : noActiveDocument,
      preview: (context) => ({
        summary: activeDocument(context)
          ? `下载「${activeDocument(context)?.title}」的 Markdown 副本。`
          : '下载当前文档的 Markdown 副本。',
        effects: ['在浏览器中生成 .md 文件', '包含标题、状态和正文', '不修改原文档'],
        reversible: '导出是只读操作',
      }),
      run: () => actions.exportActiveDocument(),
    },
    {
      kind: 'command',
      id: 'command:copy-content',
      title: '复制当前文档正文',
      subtitle: '把正文放入剪贴板，保留段落结构',
      aliases: ['copy', 'clipboard', '复制正文', '剪贴板'],
      keywords: ['text', 'paste', 'markdown'],
      scope: 'workspace',
      availability: (context) =>
        activeDocument(context) ? { available: true } : noActiveDocument,
      preview: {
        summary: '将当前文档正文复制为 Markdown 文本。',
        effects: ['写入系统剪贴板', '不改变文档内容', '可用于其他编辑器或聊天窗口'],
        reversible: '不会修改任何本地内容',
      },
      run: () => actions.copyActiveDocument(),
    },
    {
      kind: 'command',
      id: 'command:clear-recents',
      title: '清空最近记录',
      subtitle: '移除命令面板中的本地最近使用列表',
      aliases: ['clear recent', 'history clear', '清空最近', '清除历史'],
      keywords: ['privacy', 'local', '记录'],
      scope: 'history',
      preview: {
        summary: '删除保存在本机的最近使用记录。',
        effects: ['清空命令面板最近分组', '不移除任何文档或命令', '不影响撤销历史'],
        warning: '最近记录清除后无法恢复。',
      },
      run: () => actions.clearRecentRecords(),
    },
    {
      kind: 'command',
      id: 'command:reset-focus',
      title: '重置专注布局',
      subtitle: '恢复侧边栏与活动栏的默认可见状态',
      aliases: ['reset focus', 'reset layout', '重置专注', '恢复布局'],
      keywords: ['focus', 'layout', 'restore'],
      scope: 'view',
      hiddenWhenUnavailable: true,
      availability: (context) => ({
        available: context.focusMode,
        reason: '仅在专注模式中可执行',
      }),
      preview: {
        summary: '退出专注模式，并恢复默认的侧边栏与活动栏布局。',
        effects: ['关闭专注模式', '显示侧边栏与活动栏', '保留当前文档'],
        reversible: '可再次进入专注模式',
      },
      run: () => actions.resetFocusLayout(),
    },
  ];
}
