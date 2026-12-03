import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { parseConfigText, processConfig } from './validator';
import { applyAllSafeFixes, applyIssueFix } from './fixes';
import { migrateConfig } from './migrations';
import { SAFE_DEFAULT_CONFIG } from './schema';

const here = dirname(fileURLToPath(import.meta.url));
const publicDir = join(here, '..', '..', 'public');

function readPreset(name: string): string {
  return readFileSync(join(publicDir, 'configs', `${name}.json`), 'utf8');
}

function readHealthy(): string {
  return readFileSync(join(publicDir, 'runtime-config.json'), 'utf8');
}

describe('processConfig - healthy baseline', () => {
  it('accepts the shipped runtime-config.json with zero errors', () => {
    const parsed = parseConfigText(readHealthy());
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) throw new Error('healthy config must parse');
    const result = processConfig(parsed.value);
    expect(result.report.errorCount).toBe(0);
    expect(result.report.warningCount).toBe(0);
    expect(result.report.unknownFields).toHaveLength(0);
    expect(result.resolved.theme.primaryColor).toBe('#6366f1');
    expect(result.resolved.api.timeoutMs).toBe(8000);
    expect(result.resolved.dashboard.widgets).toEqual(['stats', 'chart', 'feed', 'tasks']);
  });

  it('never throws on null, array or primitive roots', () => {
    for (const bad of [null, [], 'hello', 42]) {
      const result = processConfig(bad);
      expect(result.report.issues.some((i) => i.code === 'root-not-object')).toBe(true);
      expect(result.resolved).toEqual(SAFE_DEFAULT_CONFIG);
    }
  });
});

describe('processConfig - missing fields', () => {
  it('reports every missing required path and fills safe defaults', () => {
    const parsed = parseConfigText(readPreset('fault-missing'));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) throw new Error('fixture must parse');
    const result = processConfig(parsed.value);
    const missing = result.report.issues.filter((i) => i.code === 'missing-required');
    const paths = missing.map((i) => i.path).sort();
    expect(paths).toEqual([
      'dashboard.pageSize',
      'dashboard.refreshIntervalMs',
      'dashboard.showWelcome',
    ]);
    expect(result.report.sectionHealth.dashboard).toBe('defaulted');
    expect(result.resolved.dashboard.pageSize).toBe(SAFE_DEFAULT_CONFIG.dashboard.pageSize);
    expect(result.resolved.dashboard.refreshIntervalMs).toBe(0);
    // Valid sibling values survive field-level merge.
    expect(result.resolved.dashboard.widgets).toEqual(['stats', 'chart']);
    // Other sections stay healthy and keep their values.
    expect(result.report.sectionHealth.api).toBe('ok');
    expect(result.resolved.api.baseUrl).toBe('https://api.aurora.example.com/v2');
  });

  it('fix-all writes defaults back and yields a valid v3 config', () => {
    const raw = JSON.parse(readPreset('fault-missing')) as unknown;
    const first = processConfig(raw);
    const fixed = applyAllSafeFixes(first.effectiveRaw, first.report.issues);
    const reprocessed = processConfig(fixed.raw);
    expect(reprocessed.report.errorCount).toBe(0);
    expect(reprocessed.report.issues.some((i) => i.code === 'missing-required')).toBe(false);
    expect(reprocessed.resolved.dashboard.pageSize).toBe(5);
  });
});

describe('processConfig - type errors', () => {
  it('detects string-vs-number/boolean mismatches with coercible fixes', () => {
    const raw = JSON.parse(readPreset('fault-types')) as unknown;
    const result = processConfig(raw);
    const typeIssues = result.report.issues.filter((i) => i.code === 'type-mismatch');
    expect(typeIssues.map((i) => i.path).sort()).toEqual([
      'api.mock',
      'api.retries',
      'api.timeoutMs',
    ]);
    expect(result.report.sectionHealth.api).toBe('defaulted');
    // Runtime resolves malformed fields to safe defaults.
    expect(result.resolved.api.timeoutMs).toBe(3000);
    expect(result.resolved.api.mock).toBe(true);

    const fixed = applyAllSafeFixes(result.effectiveRaw, result.report.issues);
    const reprocessed = processConfig(fixed.raw);
    expect(reprocessed.report.errorCount).toBe(0);
    expect(reprocessed.resolved.api.timeoutMs).toBe(8000);
    expect(reprocessed.resolved.api.retries).toBe(2);
    expect(reprocessed.resolved.api.mock).toBe(true);
  });

  it('clamps out-of-range numbers and rejects bad colors/enums', () => {
    const result = processConfig({
      schemaVersion: 3,
      theme: { primaryColor: 'red', radius: 99, mode: 'neon', density: 'compact' },
      features: { maxRecentItems: 999 },
      api: { timeoutMs: 1, retries: 9, baseUrl: 'not-a-url', mock: true },
      locale: { language: 'fr-FR', timezone: 'Asia/Shanghai', dateFormat: 'YYYY-MM-DD' },
      dashboard: { pageSize: 1, refreshIntervalMs: 999999, widgets: ['stats', 'bogus'], showWelcome: true },
      app: { name: 'x', environment: 'production' },
    });
    const codes = result.report.issues.map((i) => i.code);
    expect(codes).toContain('format-invalid');
    expect(codes).toContain('enum-invalid');
    expect(codes).toContain('range-invalid');
    expect(result.resolved.theme.radius).toBe(24);
    expect(result.resolved.features.maxRecentItems).toBe(50);
    expect(result.resolved.api.timeoutMs).toBe(500);
    expect(result.resolved.dashboard.refreshIntervalMs).toBe(60000);
    expect(result.resolved.dashboard.widgets).toEqual(['stats']);
    expect(result.resolved.theme.primaryColor).toBe('#4f46e5');
  });
});

describe('processConfig - unknown fields', () => {
  it('keeps unknown fields as warnings/diagnostics without blocking startup', () => {
    const raw = JSON.parse(readPreset('fault-unknown')) as unknown;
    const result = processConfig(raw);
    const paths = result.report.unknownFields.map((f) => f.path).sort();
    expect(paths).toEqual([
      'analytics',
      'experimentFlags',
      'features.legacyBilling',
      'theme.legacyAccent',
    ]);
    expect(result.report.warningCount).toBeGreaterThanOrEqual(4);
    expect(result.report.errorCount).toBe(0);
    // Known sections still resolve to their configured values.
    expect(result.resolved.theme.primaryColor).toBe('#6366f1');
    expect(result.resolved.features.newDashboard).toBe(true);
    // Unknown values are retained on the raw document untouched.
    expect((raw as Record<string, unknown>).analytics).toEqual({ trackingId: 'UA-AURORA-2026', enabled: true });
  });

  it('remove fix deletes only the targeted unknown path', () => {
    const raw = JSON.parse(readPreset('fault-unknown')) as Record<string, unknown>;
    const result = processConfig(raw);
    const issue = result.report.issues.find((i) => i.path === 'theme.legacyAccent')!;
    const next = applyIssueFix(raw, issue) as Record<string, unknown>;
    const theme = next.theme as Record<string, unknown>;
    expect(theme.legacyAccent).toBeUndefined();
    expect(theme.primaryColor).toBe('#6366f1');
    expect(next.analytics).toBeDefined();
  });
});

describe('processConfig - version handling', () => {
  it('migrates stale v2 config and reports a stale warning + migration info', () => {
    const raw = JSON.parse(readPreset('fault-stale')) as unknown;
    const result = processConfig(raw);
    expect(result.report.migratedFrom).toBe(2);
    expect(result.report.issues.some((i) => i.code === 'version-stale' && i.severity === 'warning')).toBe(true);
    expect(result.report.issues.some((i) => i.code === 'migration-applied')).toBe(true);
    // Migrated widget ids were renamed.
    expect(result.resolved.dashboard.widgets).toEqual(['stats', 'feed']);
    expect(result.resolved.theme.density).toBe('compact');
    // Applying the migrate fix commits a clean v3 document.
    const migrated = applyIssueFix(raw, result.report.issues.find((i) => i.code === 'version-stale')!);
    const reprocessed = processConfig(migrated);
    expect(reprocessed.report.version).toBe(3);
    expect(reprocessed.report.warningCount).toBe(0);
    expect(reprocessed.report.errorCount).toBe(0);
  });

  it('migrates ancient v1 flat config through the full chain', () => {
    const raw = JSON.parse(readPreset('fault-ancient')) as unknown;
    const migrated = migrateConfig(raw);
    expect(migrated.from).toBe(1);
    expect(migrated.steps).toHaveLength(2);
    const result = processConfig(raw);
    expect(result.report.migratedFrom).toBe(1);
    expect(result.resolved.app.name).toBe('Aurora 旧版控制台');
    expect(result.resolved.theme.mode).toBe('dark');
    expect(result.resolved.theme.primaryColor).toBe('#0ea5e9');
    expect(result.resolved.features.newDashboard).toBe(true);
    expect(result.resolved.features.betaSearch).toBe(true);
    expect(result.resolved.api.baseUrl).toBe('https://old-api.aurora.example.com');
    expect(result.resolved.api.timeoutMs).toBe(5000);
    expect(result.resolved.api.retries).toBe(1);
    expect(result.resolved.locale.language).toBe('zh-CN');
    expect(result.resolved.dashboard.pageSize).toBe(10);
    expect(result.resolved.dashboard.refreshIntervalMs).toBe(3000);
    expect(result.resolved.dashboard.widgets).toEqual(['stats', 'feed']);
  });

  it('rejects unsupported future versions and falls back to defaults', () => {
    const raw = JSON.parse(readPreset('fault-unsupported')) as unknown;
    const result = processConfig(raw);
    expect(result.report.issues.some((i) => i.code === 'version-unsupported' && i.severity === 'error')).toBe(true);
    expect(result.resolved).toEqual(SAFE_DEFAULT_CONFIG);
  });

  it('flags missing version as a warning with a set-version fix', () => {
    const result = processConfig({ app: { name: 'x' } });
    expect(result.report.issues.some((i) => i.code === 'version-missing')).toBe(true);
    const fixIssue = result.report.issues.find((i) => i.code === 'version-missing')!;
    const next = applyIssueFix({ app: { name: 'x' } }, fixIssue) as Record<string, unknown>;
    expect(next.schemaVersion).toBe(3);
  });
});

describe('parse errors', () => {
  it('returns a friendly error for the corrupt fixture', () => {
    const parsed = parseConfigText(readPreset('fault-corrupt'));
    expect(parsed.ok).toBe(false);
    if (parsed.ok) throw new Error('corrupt fixture must fail parsing');
    expect(parsed.message).toContain('JSON 解析失败');
    expect(parsed.message).toMatch(/第 \d+ 行第 \d+ 列/);
  });
});
