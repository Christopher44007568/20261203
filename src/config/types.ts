// Runtime configuration domain types.

export const SCHEMA_VERSION = 3;
/** Versions below this cannot be migrated and fall back to safe defaults. */
export const MIN_MIGRATABLE_VERSION = 1;

export type Severity = 'error' | 'warning' | 'info';

/** Each config section maps to exactly one reloadable frontend module. */
export type SectionId =
  | 'app'
  | 'theme'
  | 'features'
  | 'api'
  | 'locale'
  | 'dashboard';

export const SECTION_IDS: readonly SectionId[] = [
  'app',
  'theme',
  'features',
  'api',
  'locale',
  'dashboard',
];

export type IssueCode =
  | 'parse-error'
  | 'load-error'
  | 'root-not-object'
  | 'version-missing'
  | 'version-stale'
  | 'version-unsupported'
  | 'missing-required'
  | 'type-mismatch'
  | 'enum-invalid'
  | 'range-invalid'
  | 'format-invalid'
  | 'unknown-field'
  | 'migration-applied';

export type FixKind =
  | { kind: 'set'; path: string; value: unknown; label: string }
  | { kind: 'remove'; path: string; label: string }
  | { kind: 'migrate'; label: string }
  | { kind: 'reset-defaults'; label: string };

export interface ConfigIssue {
  id: string;
  code: IssueCode;
  severity: Severity;
  /** Dotted path inside the config, e.g. "api.timeoutMs"; "" for root. */
  path: string;
  section: SectionId | 'meta' | 'diagnostics';
  title: string;
  message: string;
  expected?: string;
  actual?: string;
  suggestion: string;
  fix?: FixKind;
  /** Whether "apply all safe fixes" is allowed to touch this issue. */
  autoFixable: boolean;
}

export interface UnknownField {
  path: string;
  valuePreview: string;
  value: unknown;
}

export type SectionHealth = 'ok' | 'warning' | 'defaulted';

export interface ValidationReport {
  issues: ConfigIssue[];
  unknownFields: UnknownField[];
  /** Version detected in the loaded source (null when absent/unparseable). */
  version: number | null;
  currentVersion: number;
  /** Source version before migration, when a migration ran. */
  migratedFrom: number | null;
  migrationSteps: string[];
  sectionHealth: Record<SectionId, SectionHealth>;
  errorCount: number;
  warningCount: number;
  infoCount: number;
}

export interface AppConfig {
  schemaVersion: number;
  app: {
    name: string;
    environment: 'development' | 'staging' | 'production';
  };
  theme: {
    mode: 'light' | 'dark' | 'system';
    primaryColor: string;
    radius: number;
    density: 'compact' | 'comfortable';
  };
  features: {
    newDashboard: boolean;
    betaSearch: boolean;
    maintenanceMode: boolean;
    maxRecentItems: number;
  };
  api: {
    baseUrl: string;
    timeoutMs: number;
    retries: number;
    mock: boolean;
  };
  locale: {
    language: 'zh-CN' | 'en-US' | 'ja-JP';
    timezone: string;
    dateFormat: 'YYYY-MM-DD' | 'DD/MM/YYYY' | 'MM/DD/YYYY';
  };
  dashboard: {
    pageSize: number;
    refreshIntervalMs: number;
    widgets: Array<'stats' | 'chart' | 'feed' | 'tasks'>;
    showWelcome: boolean;
  };
}

export type Trigger =
  | 'initial'
  | 'refetch'
  | 'preset'
  | 'editor-apply'
  | 'fix-one'
  | 'fix-all'
  | 'remove-unknown'
  | 'remove-all-unknown'
  | 'reset-defaults'
  | 'local-save'
  | 'local-clear'
  | 'module-manual';

export interface ReloadEvent {
  id: number;
  at: number;
  trigger: Trigger;
  triggerLabel: string;
  /** Modules (sections) that were actually reloaded; empty = no module reload. */
  sections: SectionId[];
  note: string;
}

export interface SourceInfo {
  kind: 'file' | 'local' | 'editor';
  label: string;
  url?: string;
  loadedAt: number;
}

export interface ConfigState {
  phase: 'loading' | 'ready';
  source: SourceInfo | null;
  /** Parsed committed configuration (original shape; may be pre-migration). */
  raw: unknown;
  /** The validated/migrated document that the report was produced from. */
  effectiveRaw: unknown;
  report: ValidationReport;
  /** Fully sanitized, always-valid config consumed by modules. */
  resolved: AppConfig;
  /** Per-section generation counter; bumping remounts only that module. */
  revisions: Record<SectionId, number>;
  events: ReloadEvent[];
  /** Textarea draft in the config center. */
  editorText: string;
  editorError: string | null;
  fetching: boolean;
  loadError: string | null;
  /** Injected runtime render faults keyed by section (demo resilience). */
  faults: Partial<Record<SectionId, string>>;
  lastCommit: { trigger: Trigger; at: number; note: string } | null;
}
