import { COMMANDS } from '../keybinding/catalog';
import { sanitizeOverrides } from '../keybinding/binding';
import type {
  KeyEventRecord,
  ModalScopeId,
  OverrideMap,
  PageScopeId,
  ScopeId
} from '../keybinding/types';

export const OVERRIDE_STORAGE_KEY = 'shortcut-scope-studio:overrides:v1';
export const THEME_STORAGE_KEY = 'shortcut-scope-studio:theme:v1';

export interface ToastMessage {
  id: number;
  kind: 'success' | 'error' | 'info';
  title: string;
  message?: string;
}

export interface RunEntry {
  id: number;
  at: number;
  commandId: string;
  title: string;
  scopeId: ScopeId;
  detail: string;
}

export interface FocusEventRecord {
  id: number;
  at: number;
  label: string;
  selector?: string;
}

export interface EditorSandboxState {
  text: string;
  savedAt: string | null;
  checksRun: number;
  formatted: boolean;
  terminal: string[];
}

export interface DashboardSandboxState {
  refreshes: number;
  updatedAt: string | null;
  chart: 'line' | 'bar';
  exports: number;
}

export interface PaletteState {
  query: string;
  index: number;
}

export interface SettingsState {
  desktopNotifications: boolean;
  compactMode: boolean;
  autoSave: boolean;
  savedAt: string | null;
}

export interface AppState {
  overrides: OverrideMap;
  configScopeId: ScopeId;
  search: string;
  activePageId: PageScopeId;
  openModalId: ModalScopeId | null;
  helpOpen: boolean;
  theme: 'light' | 'dark';
  toasts: ToastMessage[];
  runs: RunEntry[];
  keyEvents: KeyEventRecord[];
  focusEvents: FocusEventRecord[];
  editor: EditorSandboxState;
  dashboard: DashboardSandboxState;
  palette: PaletteState;
  settings: SettingsState;
}

export const DEFAULT_EDITOR_TEXT = `// Shortcut Scope Studio
function greet(name: string): string {
  return \`Hello, \${name}!\`;
}

console.log(greet('keyboard'));
`;

export function loadOverrides(): OverrideMap {
  try {
    const raw = window.localStorage.getItem(OVERRIDE_STORAGE_KEY);
    return sanitizeOverrides(raw ? JSON.parse(raw) : {});
  } catch {
    return {};
  }
}

export function loadTheme(): 'light' | 'dark' {
  try {
    return window.localStorage.getItem(THEME_STORAGE_KEY) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export function createInitialState(): AppState {
  return {
    overrides: loadOverrides(),
    configScopeId: 'global',
    search: '',
    activePageId: 'page:editor',
    openModalId: null,
    helpOpen: false,
    theme: loadTheme(),
    toasts: [],
    runs: [],
    keyEvents: [],
    focusEvents: [],
    editor: {
      text: DEFAULT_EDITOR_TEXT,
      savedAt: null,
      checksRun: 0,
      formatted: false,
      terminal: ['终端就绪：试试 Ctrl+S、Ctrl+Enter 或 Alt+T。']
    },
    dashboard: {
      refreshes: 0,
      updatedAt: null,
      chart: 'line',
      exports: 0
    },
    palette: { query: '', index: 0 },
    settings: {
      desktopNotifications: true,
      compactMode: false,
      autoSave: true,
      savedAt: null
    }
  };
}

export function filterPaletteCommands(query: string) {
  const normalizedQuery = query.trim().toLowerCase();
  return COMMANDS.filter((command) => !command.id.startsWith('palette.')).filter((command) => {
    if (!normalizedQuery) {
      return true;
    }
    return (
      command.title.toLowerCase().includes(normalizedQuery) ||
      command.id.toLowerCase().includes(normalizedQuery) ||
      command.defaultCombo.toLowerCase().includes(normalizedQuery) ||
      command.keywords.some((keyword) => keyword.toLowerCase().includes(normalizedQuery))
    );
  });
}

export function formatClock(date = new Date()): string {
  return date.toLocaleTimeString('zh-CN', { hour12: false });
}
