import { isPlainObject } from './schema';
import { MIN_MIGRATABLE_VERSION, SCHEMA_VERSION } from './types';

export class UnsupportedVersionError extends Error {
  readonly version: number;
  constructor(version: number) {
    super(`Unsupported config schema version: ${version}`);
    this.name = 'UnsupportedVersionError';
    this.version = version;
  }
}

export interface MigrationResult {
  value: Record<string, unknown>;
  from: number;
  steps: string[];
}

export function detectVersion(raw: unknown): number | null {
  if (!isPlainObject(raw)) return null;
  const candidate = raw.schemaVersion ?? raw.version;
  if (typeof candidate === 'number' && Number.isFinite(candidate)) return candidate;
  if (typeof candidate === 'string' && candidate.trim() !== '') {
    const parsed = Number(candidate.trim());
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

/** Merge mapped canonical keys into a cloned section while preserving unknown keys. */
function upgradeSection(
  oldSection: unknown,
  mapped: Record<string, unknown>,
  legacyKeys: string[],
): Record<string, unknown> {
  const base = isPlainObject(oldSection) ? structuredClone(oldSection) : {};
  for (const key of legacyKeys) delete base[key];
  return { ...base, ...mapped };
}

const LANGUAGE_MAP: Record<string, string> = {
  zh: 'zh-CN',
  'zh-CN': 'zh-CN',
  zh_CN: 'zh-CN',
  en: 'en-US',
  'en-US': 'en-US',
  ja: 'ja-JP',
  'ja-JP': 'ja-JP',
};

/** v1 (flat/legacy naming) -> v2 (sectioned structure). */
export function migrateV1ToV2(raw: Record<string, unknown>): Record<string, unknown> {
  const out = structuredClone(raw);
  delete out.version;
  delete out.appName;
  delete out.env;
  out.schemaVersion = 2;

  const app = isPlainObject(raw.app) ? raw.app : {};
  out.app = upgradeSection(raw.app, {
    name: typeof raw.appName === 'string' ? raw.appName : (app.name ?? '未命名应用'),
    environment: typeof raw.env === 'string' ? raw.env : (app.environment ?? 'development'),
  }, []);

  const theme = isPlainObject(raw.theme) ? raw.theme : {};
  out.theme = upgradeSection(theme, {
    mode: typeof theme.dark === 'boolean' ? (theme.dark ? 'dark' : 'light') : (theme.mode ?? 'light'),
    primaryColor: theme.primary ?? theme.primaryColor ?? '#4f46e5',
    radius: typeof theme.radius === 'number' ? theme.radius : 8,
  }, ['primary', 'dark']);

  const features = isPlainObject(raw.features) ? raw.features : {};
  out.features = upgradeSection(features, {
    newDashboard: features.dashboard ?? features.newDashboard ?? false,
    betaSearch: features.search ?? features.betaSearch ?? false,
    maintenanceMode: features.maintenanceMode ?? false,
  }, ['dashboard', 'search']);

  const api = isPlainObject(raw.api) ? raw.api : {};
  out.api = upgradeSection(api, {
    baseUrl: api.endpoint ?? api.baseUrl ?? '',
    timeoutMs: api.timeout ?? api.timeoutMs ?? 3000,
    retries: api.retry ?? api.retries ?? 0,
  }, ['endpoint', 'timeout', 'retry']);

  const locale = isPlainObject(raw.locale) ? raw.locale : {};
  const rawLang = String(locale.lang ?? locale.language ?? 'zh-CN');
  out.locale = upgradeSection(locale, {
    language: LANGUAGE_MAP[rawLang] ?? 'zh-CN',
    timezone: locale.timezone ?? 'Asia/Shanghai',
  }, ['lang']);

  const dashboard = isPlainObject(raw.dashboard) ? raw.dashboard : {};
  out.dashboard = upgradeSection(dashboard, {
    pageSize: typeof dashboard.pageSize === 'number' ? dashboard.pageSize : 5,
    refreshIntervalMs: dashboard.refresh ?? dashboard.refreshIntervalMs ?? 0,
    widgets: Array.isArray(dashboard.widgets) ? dashboard.widgets : ['stats', 'feed'],
    showWelcome: dashboard.showWelcome ?? true,
  }, ['refresh']);

  return out;
}

const WIDGET_ID_MAP: Record<string, string> = {
  overview: 'stats',
  activity: 'feed',
  list: 'tasks',
};

/** v2 -> v3: forward-fill newly introduced fields and rename widget ids. */
export function migrateV2ToV3(raw: Record<string, unknown>): Record<string, unknown> {
  const out = structuredClone(raw);
  out.schemaVersion = SCHEMA_VERSION;

  const theme = isPlainObject(out.theme) ? out.theme : {};
  if (theme.density === undefined) theme.density = 'compact';
  out.theme = theme;

  const features = isPlainObject(out.features) ? out.features : {};
  if (features.maxRecentItems === undefined) features.maxRecentItems = 5;
  out.features = features;

  const api = isPlainObject(out.api) ? out.api : {};
  if (api.mock === undefined) api.mock = true;
  out.api = api;

  const locale = isPlainObject(out.locale) ? out.locale : {};
  if (locale.dateFormat === undefined) locale.dateFormat = 'YYYY-MM-DD';
  out.locale = locale;

  const dashboard = isPlainObject(out.dashboard) ? out.dashboard : {};
  if (Array.isArray(dashboard.widgets)) {
    dashboard.widgets = dashboard.widgets.map((item) =>
      typeof item === 'string' && WIDGET_ID_MAP[item] ? WIDGET_ID_MAP[item] : item,
    );
  }
  out.dashboard = dashboard;

  return out;
}

/** Run the full migration chain for a config of the given detected version. */
export function migrateConfig(raw: unknown): MigrationResult {
  if (!isPlainObject(raw)) {
    throw new UnsupportedVersionError(Number.NaN);
  }
  const version = detectVersion(raw);
  if (version === null || version < MIN_MIGRATABLE_VERSION || version > SCHEMA_VERSION) {
    throw new UnsupportedVersionError(version ?? -1);
  }

  let current = structuredClone(raw);
  let currentVersion = version;
  const steps: string[] = [];

  if (currentVersion === 1) {
    current = migrateV1ToV2(current);
    currentVersion = 2;
    steps.push('v1 → v2：扁平字段迁移为 app/theme/features/api/locale/dashboard 分段结构');
  }
  if (currentVersion === 2) {
    current = migrateV2ToV3(current);
    currentVersion = 3;
    steps.push('v2 → v3：补全 density/maxRecentItems/mock/dateFormat，更新 widgets 标识');
  }

  return { value: current, from: version, steps };
}
