import type { AppConfig, SectionId } from './types';
import { SCHEMA_VERSION } from './types';

/**
 * Safe defaults. They are deliberately conservative and self-contained:
 * every module must render meaningfully with this config alone.
 */
export const SAFE_DEFAULT_CONFIG: AppConfig = {
  schemaVersion: SCHEMA_VERSION,
  app: {
    name: '安全默认配置',
    environment: 'development',
  },
  theme: {
    mode: 'light',
    primaryColor: '#4f46e5',
    radius: 8,
    density: 'compact',
  },
  features: {
    newDashboard: false,
    betaSearch: false,
    maintenanceMode: false,
    maxRecentItems: 5,
  },
  api: {
    baseUrl: '',
    timeoutMs: 3000,
    retries: 0,
    mock: true,
  },
  locale: {
    language: 'zh-CN',
    timezone: 'Asia/Shanghai',
    dateFormat: 'YYYY-MM-DD',
  },
  dashboard: {
    pageSize: 5,
    refreshIntervalMs: 0,
    widgets: ['stats', 'feed'],
    showWelcome: false,
  },
};

export interface SectionMeta {
  id: SectionId;
  moduleName: string;
  title: string;
  description: string;
  configPath: string;
}

export const SECTION_META: Record<SectionId, SectionMeta> = {
  app: {
    id: 'app',
    moduleName: 'AppIdentityModule',
    title: '应用身份',
    description: '应用名称与运行环境',
    configPath: 'app',
  },
  theme: {
    id: 'theme',
    moduleName: 'ThemeModule',
    title: '主题外观',
    description: '配色、圆角、模式与密度',
    configPath: 'theme',
  },
  features: {
    id: 'features',
    moduleName: 'FeaturesModule',
    title: '功能开关',
    description: '特性旗帜与最近项数量',
    configPath: 'features',
  },
  api: {
    id: 'api',
    moduleName: 'ApiModule',
    title: 'API 接入',
    description: '端点、超时、重试与模拟',
    configPath: 'api',
  },
  locale: {
    id: 'locale',
    moduleName: 'LocaleModule',
    title: '语言区域',
    description: '语言、时区与日期格式',
    configPath: 'locale',
  },
  dashboard: {
    id: 'dashboard',
    moduleName: 'DashboardModule',
    title: '仪表盘',
    description: '分页、刷新与小组件',
    configPath: 'dashboard',
  },
};

export type FieldType =
  | 'string'
  | 'number'
  | 'boolean'
  | 'enum'
  | 'color'
  | 'url'
  | 'stringArray';

export interface FieldSpec {
  path: string;
  section: SectionId;
  label: string;
  type: FieldType;
  required: boolean;
  defaultValue: unknown;
  enumValues?: readonly unknown[];
  min?: number;
  max?: number;
  patternHint?: string;
  /** Safe coercion from an incompatible raw value to the expected type. */
  coerce?: (value: unknown) => unknown;
}

const numericString = (value: unknown): unknown => {
  if (typeof value === 'string' && value.trim() !== '') {
    const n = Number(value.trim());
    if (Number.isFinite(n)) return n;
  }
  return undefined;
};

const booleanString = (value: unknown): unknown => {
  if (value === 'true') return true;
  if (value === 'false') return false;
  return undefined;
};

const WIDGET_VALUES = ['stats', 'chart', 'feed', 'tasks'] as const;

export const FIELD_SPECS: FieldSpec[] = [
  { path: 'app.name', section: 'app', label: '应用名称', type: 'string', required: true, defaultValue: SAFE_DEFAULT_CONFIG.app.name },
  { path: 'app.environment', section: 'app', label: '运行环境', type: 'enum', required: true, defaultValue: 'development', enumValues: ['development', 'staging', 'production'] },

  { path: 'theme.mode', section: 'theme', label: '外观模式', type: 'enum', required: true, defaultValue: 'light', enumValues: ['light', 'dark', 'system'] },
  { path: 'theme.primaryColor', section: 'theme', label: '主色', type: 'color', required: true, defaultValue: '#4f46e5', patternHint: '#RRGGBB' },
  { path: 'theme.radius', section: 'theme', label: '圆角半径', type: 'number', required: true, defaultValue: 8, min: 0, max: 24, coerce: numericString },
  { path: 'theme.density', section: 'theme', label: '密度', type: 'enum', required: true, defaultValue: 'compact', enumValues: ['compact', 'comfortable'] },

  { path: 'features.newDashboard', section: 'features', label: '新版仪表盘', type: 'boolean', required: true, defaultValue: false, coerce: booleanString },
  { path: 'features.betaSearch', section: 'features', label: 'Beta 搜索', type: 'boolean', required: true, defaultValue: false, coerce: booleanString },
  { path: 'features.maintenanceMode', section: 'features', label: '维护模式', type: 'boolean', required: true, defaultValue: false, coerce: booleanString },
  { path: 'features.maxRecentItems', section: 'features', label: '最近项数量', type: 'number', required: true, defaultValue: 5, min: 1, max: 50, coerce: numericString },

  { path: 'api.baseUrl', section: 'api', label: 'API 基址', type: 'url', required: true, defaultValue: '' },
  { path: 'api.timeoutMs', section: 'api', label: '超时(毫秒)', type: 'number', required: true, defaultValue: 3000, min: 500, max: 30000, coerce: numericString },
  { path: 'api.retries', section: 'api', label: '重试次数', type: 'number', required: true, defaultValue: 0, min: 0, max: 5, coerce: numericString },
  { path: 'api.mock', section: 'api', label: '模拟请求', type: 'boolean', required: true, defaultValue: true, coerce: booleanString },

  { path: 'locale.language', section: 'locale', label: '语言', type: 'enum', required: true, defaultValue: 'zh-CN', enumValues: ['zh-CN', 'en-US', 'ja-JP'] },
  { path: 'locale.timezone', section: 'locale', label: '时区', type: 'string', required: true, defaultValue: 'Asia/Shanghai' },
  { path: 'locale.dateFormat', section: 'locale', label: '日期格式', type: 'enum', required: true, defaultValue: 'YYYY-MM-DD', enumValues: ['YYYY-MM-DD', 'DD/MM/YYYY', 'MM/DD/YYYY'] },

  { path: 'dashboard.pageSize', section: 'dashboard', label: '每页条数', type: 'number', required: true, defaultValue: 5, min: 5, max: 100, coerce: numericString },
  { path: 'dashboard.refreshIntervalMs', section: 'dashboard', label: '刷新间隔(毫秒,0 关闭)', type: 'number', required: true, defaultValue: 0, min: 0, max: 60000, coerce: numericString },
  { path: 'dashboard.widgets', section: 'dashboard', label: '启用的小组件', type: 'stringArray', required: true, defaultValue: ['stats', 'feed'], enumValues: WIDGET_VALUES },
  { path: 'dashboard.showWelcome', section: 'dashboard', label: '显示欢迎语', type: 'boolean', required: true, defaultValue: false, coerce: booleanString },
];

/** Every valid dotted path, including container nodes and root version. */
export const KNOWN_PATHS: ReadonlySet<string> = (() => {
  const paths = new Set<string>(['schemaVersion']);
  for (const spec of FIELD_SPECS) {
    paths.add(spec.path);
    const parts = spec.path.split('.');
    for (let i = 1; i < parts.length; i += 1) {
      paths.add(parts.slice(0, i).join('.'));
    }
  }
  return paths;
})();

export function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function getPath(source: unknown, path: string): unknown {
  if (path === '') return source;
  let current: unknown = source;
  for (const part of path.split('.')) {
    if (!isPlainObject(current)) return undefined;
    current = current[part];
  }
  return current;
}

export function hasPath(source: unknown, path: string): boolean {
  if (path === '') return true;
  let current: unknown = source;
  for (const part of path.split('.')) {
    if (!isPlainObject(current) || !Object.prototype.hasOwnProperty.call(current, part)) {
      return false;
    }
    current = current[part];
  }
  return true;
}

export function setPath(target: Record<string, unknown>, path: string, value: unknown): void {
  const parts = path.split('.');
  let current: Record<string, unknown> = target;
  for (let i = 0; i < parts.length - 1; i += 1) {
    const key = parts[i];
    const next = current[key];
    if (!isPlainObject(next)) {
      current[key] = {};
    }
    current = current[key] as Record<string, unknown>;
  }
  current[parts[parts.length - 1]] = value;
}

export function removePath(target: Record<string, unknown>, path: string): void {
  const parts = path.split('.');
  let current: Record<string, unknown> = target;
  for (let i = 0; i < parts.length - 1; i += 1) {
    const next = current[parts[i]];
    if (!isPlainObject(next)) return;
    current = next;
  }
  delete current[parts[parts.length - 1]];
}

export function jsonEqual(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

export function previewValue(value: unknown, max = 80): string {
  let text: string;
  try {
    text = typeof value === 'string' ? JSON.stringify(value) : JSON.stringify(value);
  } catch {
    text = String(value);
  }
  if (text.length > max) return `${text.slice(0, max)}…`;
  return text;
}
