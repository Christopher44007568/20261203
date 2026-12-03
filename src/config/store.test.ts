import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { ConfigStore } from './store';
import type { AppConfig } from './types';
import { SAFE_DEFAULT_CONFIG } from './schema';

const here = dirname(fileURLToPath(import.meta.url));
const publicDir = join(here, '..', '..', 'public');

function preset(name: string): unknown {
  return JSON.parse(readFileSync(join(publicDir, 'configs', `${name}.json`), 'utf8'));
}

function healthy(): AppConfig {
  return JSON.parse(readFileSync(join(publicDir, 'runtime-config.json'), 'utf8')) as AppConfig;
}

describe('ConfigStore targeted reload', () => {
  it('bumps only the changed section revision on editor apply', () => {
    const store = new ConfigStore();
    store.commitText(JSON.stringify(healthy()), { trigger: 'initial' });
    let state = store.getSnapshot();
    expect(state.revisions).toEqual({ app: 1, theme: 1, features: 1, api: 1, locale: 1, dashboard: 1 });

    const changed = structuredClone(healthy());
    changed.theme.primaryColor = '#ff0000';
    store.setEditorText(JSON.stringify(changed));
    expect(store.applyEditor()).toBe(true);

    state = store.getSnapshot();
    expect(state.revisions.theme).toBe(2);
    expect(state.revisions.app).toBe(1);
    expect(state.revisions.features).toBe(1);
    expect(state.revisions.api).toBe(1);
    expect(state.revisions.locale).toBe(1);
    expect(state.revisions.dashboard).toBe(1);

    const latest = state.events[0];
    expect(latest.trigger).toBe('editor-apply');
    expect(latest.sections).toEqual(['theme']);
  });

  it('does not reload any module when only unknown fields are added/removed', () => {
    const store = new ConfigStore();
    store.commitText(JSON.stringify(healthy()), { trigger: 'initial' });
    const before = { ...store.getSnapshot().revisions };

    const withUnknown = structuredClone(healthy()) as unknown as Record<string, unknown>;
    withUnknown.experimentFlags = ['a', 'b'];
    withUnknown.analytics = { trackingId: 'X' };
    store.setEditorText(JSON.stringify(withUnknown));
    store.applyEditor();

    let state = store.getSnapshot();
    expect(state.revisions).toEqual(before);
    expect(state.report.unknownFields.map((f) => f.path).sort()).toEqual(['analytics', 'experimentFlags']);
    expect(state.events[0].sections).toEqual([]);

    store.removeAllUnknowns();
    state = store.getSnapshot();
    expect(state.revisions).toEqual(before);
    expect(state.report.unknownFields).toHaveLength(0);
    expect(state.events[0].trigger).toBe('remove-all-unknown');
    expect(state.events[0].sections).toEqual([]);
  });

  it('nested unknown fields (theme.legacyAccent etc.) never bump module generations', () => {
    const store = new ConfigStore();
    store.commitText(JSON.stringify(healthy()), { trigger: 'initial' });
    const before = { ...store.getSnapshot().revisions };

    store.commitText(readPresetText('fault-unknown'), { trigger: 'preset' });
    let state = store.getSnapshot();
    expect(state.report.unknownFields).toHaveLength(4);
    expect(state.revisions).toEqual(before);
    expect(state.events[0].sections).toEqual([]);

    store.removeAllUnknowns();
    state = store.getSnapshot();
    expect(state.report.unknownFields).toHaveLength(0);
    expect(state.revisions).toEqual(before);
    expect(state.events[0].sections).toEqual([]);
  });

  it('fix-all on type faults reloads only the api module', () => {
    const store = new ConfigStore();
    store.commitText(JSON.stringify(preset('fault-types')), { trigger: 'preset' });
    expect(store.getSnapshot().report.errorCount).toBe(3);

    store.applyAllFixes();
    const state = store.getSnapshot();
    expect(state.report.errorCount).toBe(0);
    expect(state.resolved.api.timeoutMs).toBe(8000);
    expect(state.revisions.api).toBe(2);
    expect(state.revisions.theme).toBe(1);
    expect(state.revisions.dashboard).toBe(1);
    const apiEvent = state.events.find((e) => e.trigger === 'fix-all' && e.sections.includes('api'));
    expect(apiEvent).toBeDefined();
    expect(state.events.filter((e) => e.trigger === 'fix-all').map((e) => e.sections)).toEqual([['api']]);
  });

  it('fix-all on missing dashboard fields reloads only dashboard', () => {
    const store = new ConfigStore();
    store.commitText(JSON.stringify(preset('fault-missing')), { trigger: 'preset' });
    store.applyAllFixes();
    const state = store.getSnapshot();
    expect(state.report.errorCount).toBe(0);
    expect(state.revisions.dashboard).toBe(2);
    expect(state.revisions.api).toBe(1);
    expect(state.revisions.theme).toBe(1);
  });

  it('migrating the stale preset reloads exactly the migrated sections', () => {
    const store = new ConfigStore();
    store.commitText(JSON.stringify(preset('fault-stale')), { trigger: 'preset' });
    expect(store.getSnapshot().report.migratedFrom).toBe(2);

    const staleIssue = store.getSnapshot().report.issues.find((i) => i.code === 'version-stale')!;
    store.applyIssue(staleIssue.id);
    const state = store.getSnapshot();
    expect(state.report.version).toBe(3);
    expect(state.report.warningCount).toBe(0);
    // v2->v3 forward-fills theme/features/api/locale and rewrites widgets.
    expect(state.revisions.theme).toBe(2);
    expect(state.revisions.features).toBe(2);
    expect(state.revisions.api).toBe(2);
    expect(state.revisions.locale).toBe(2);
    expect(state.revisions.dashboard).toBe(2);
    // app section was unchanged by the migration.
    expect(state.revisions.app).toBe(1);
  });

  it('manual module reload bumps a single revision and logs it', () => {
    const store = new ConfigStore();
    store.commitText(JSON.stringify(healthy()), { trigger: 'initial' });
    store.reloadModule('locale');
    const state = store.getSnapshot();
    expect(state.revisions.locale).toBe(2);
    expect(state.revisions.api).toBe(1);
    expect(state.events[0].trigger).toBe('module-manual');
    expect(state.events[0].sections).toEqual(['locale']);
  });

  it('invalid editor draft sets editorError and keeps the running config', () => {
    const store = new ConfigStore();
    store.commitText(JSON.stringify(healthy()), { trigger: 'initial' });
    const revisionsBefore = { ...store.getSnapshot().revisions };
    store.setEditorText('{ "schemaVersion": 3, broken ');
    expect(store.applyEditor()).toBe(false);
    const state = store.getSnapshot();
    expect(state.editorError).toContain('JSON 解析失败');
    expect(state.revisions).toEqual(revisionsBefore);
    expect(state.report.errorCount).toBe(0);
  });

  it('corrupt ingestion falls back to defaults and records parse issues', () => {
    const store = new ConfigStore();
    store.commitText(readPresetText('fault-corrupt'), { trigger: 'preset' });
    const state = store.getSnapshot();
    expect(state.report.issues.some((i) => i.code === 'parse-error')).toBe(true);
    expect(state.editorError).toContain('JSON 解析失败');
    expect(state.resolved).toEqual(SAFE_DEFAULT_CONFIG);
    expect(state.revisions.dashboard).toBe(1);
  });
});

function readPresetText(name: string): string {
  return readFileSync(join(publicDir, 'configs', `${name}.json`), 'utf8');
}
