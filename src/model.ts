export type ScopeId = 'documents' | 'editor' | 'view' | 'workspace' | 'history';
export type ScopeFilter = 'all' | ScopeId;
export type PaletteItemKind = 'command' | 'document';
export type OutcomeTone = 'success' | 'info' | 'warning';

export interface ScopeDefinition {
  id: ScopeId;
  label: string;
  description: string;
  aliases: string[];
  shortcut: string;
}

export const SCOPES: readonly ScopeDefinition[] = [
  {
    id: 'documents',
    label: '文档',
    description: '打开或创建文档',
    aliases: ['doc', 'docs', 'document', 'documents', '文档', '文件'],
    shortcut: 'Alt+2',
  },
  {
    id: 'editor',
    label: '编辑',
    description: '修改当前内容',
    aliases: ['edit', 'editor', 'format', '编辑', '格式化'],
    shortcut: 'Alt+3',
  },
  {
    id: 'view',
    label: '视图',
    description: '调整界面布局',
    aliases: ['view', 'layout', '视图', '布局'],
    shortcut: 'Alt+4',
  },
  {
    id: 'workspace',
    label: '工作区',
    description: '管理文件与工作区',
    aliases: ['workspace', 'file', '工作区', '文件'],
    shortcut: 'Alt+5',
  },
  {
    id: 'history',
    label: '历史',
    description: '撤销、重做和恢复',
    aliases: ['history', 'undo', '历史', '撤销'],
    shortcut: 'Alt+6',
  },
] as const;

export const SCOPE_BY_ID = Object.fromEntries(
  SCOPES.map((scope) => [scope.id, scope]),
) as Record<ScopeId, ScopeDefinition>;

export interface PaletteDocument {
  id: string;
  title: string;
  subtitle: string;
  body?: string;
  aliases?: string[];
  keywords?: string[];
}

export interface RecentRecord {
  itemId: string;
  at: number;
}

export interface PaletteContext {
  documents: readonly PaletteDocument[];
  activeDocumentId?: string;
  canUndo: boolean;
  canRedo: boolean;
  sidebarVisible: boolean;
  focusMode: boolean;
  sortMode: 'updated' | 'title';
  selectedCount: number;
}

export interface CommandAvailability {
  available: boolean;
  reason?: string;
  hidden?: boolean;
}

export interface CommandPreview {
  summary: string;
  effects: readonly string[];
  reversible?: string;
  warning?: string;
}

export interface CommandOutcome {
  message: string;
  tone: OutcomeTone;
}

interface PaletteEntryBase {
  id: string;
  title: string;
  subtitle: string;
  aliases: readonly string[];
  keywords: readonly string[];
  shortcut?: string;
  preview: CommandPreview | ((context: PaletteContext) => CommandPreview);
  availability?: (context: PaletteContext) => CommandAvailability;
  hiddenWhenUnavailable?: boolean;
}

export interface CommandEntry extends PaletteEntryBase {
  kind: 'command';
  scope: ScopeId;
  run: (context: PaletteContext) => CommandOutcome | Promise<CommandOutcome>;
}

export interface DocumentEntry extends PaletteEntryBase {
  kind: 'document';
  scope: 'documents';
  documentId: string;
}

export type PaletteEntry = CommandEntry | DocumentEntry;

export interface SearchHit {
  entry: PaletteEntry;
  preview: CommandPreview;
  availability: CommandAvailability;
  score: number;
  matchedOn: 'title' | 'alias' | 'keyword' | 'subtitle' | 'recent';
  recentAt?: number;
  wasHidden: boolean;
}

export interface SearchSnapshot {
  query: string;
  rawQuery: string;
  scope: ScopeFilter;
  hits: SearchHit[];
  unavailableCount: number;
  hiddenCount: number;
  revision: number;
}

export type MatchedOn = SearchHit['matchedOn'];
