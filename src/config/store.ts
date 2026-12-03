import {
  SAFE_DEFAULT_CONFIG,
  FIELD_SPECS,
  getPath,
  jsonEqual,
} from './schema';
import {
  applyAllSafeFixes,
  applyIssueFix,
  canonicalJson,
  removeAllUnknownFields,
} from './fixes';
import {
  buildLoadErrorReport,
  buildParseErrorReport,
  parseConfigText,
  processConfig,
} from './validator';
import {
  clearLocalOverride,
  defaultConfigUrl,
  fetchConfigText,
  readLocalOverride,
  resolveInitialFileSource,
  writeLocalOverride,
  faultPresetUrl,
} from './loader';
import { SECTION_META } from './schema';
import type {
  ConfigState,
  ReloadEvent,
  SectionId,
  SourceInfo,
  Trigger,
} from './types';
import { SECTION_IDS } from './types';

export const TRIGGER_LABELS: Record<Trigger, string> = {
  initial: '首次加载',
  refetch: '重新拉取',
  preset: '故障预设',
  'editor-apply': '编辑器应用',
  'fix-one': '单项修复',
  'fix-all': '全部修复',
  'remove-unknown': '移除未知字段',
  'remove-all-unknown': '移除全部未知字段',
  'reset-defaults': '重置默认',
  'local-save': '本地保存',
  'local-clear': '清除本地覆盖',
  'module-manual': '手动重载模块',
};

function initialRevisions(): Record<SectionId, number> {
  return { app: 0, theme: 0, features: 0, api: 0, locale: 0, dashboard: 0 };
}

function createInitialState(): ConfigState {
  const processed = processConfig(SAFE_DEFAULT_CONFIG);
  return {
    phase: 'loading',
    source: null,
    raw: null,
    effectiveRaw: processed.effectiveRaw,
    report: processed.report,
    resolved: processed.resolved,
    revisions: initialRevisions(),
    events: [],
    editorText: canonicalJson(SAFE_DEFAULT_CONFIG),
    editorError: null,
    fetching: false,
    loadError: null,
    faults: {},
    lastCommit: null,
  };
}

let eventSeq = 1;
const MAX_EVENTS = 60;

export interface CommitOptions {
  source?: SourceInfo;
  trigger: Trigger;
  note?: string;
}

/**
 * Framework-agnostic config store. React binds via useSyncExternalStore;
 * tests can instantiate it directly. Every commit computes the sections whose
 * raw or resolved slice changed and bumps only their revision counters, so
 * only those module hosts remount / reload.
 */
export class ConfigStore {
  private state: ConfigState = createInitialState();
  private listeners = new Set<() => void>();
  private bootPromise: Promise<void> | null = null;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getSnapshot = (): ConfigState => this.state;

  private set(patch: Partial<ConfigState>): void {
    this.state = { ...this.state, ...patch };
    for (const listener of this.listeners) listener();
  }

  private pushEvents(trigger: Trigger, sections: SectionId[], note: string): ReloadEvent[] {
    const now = Date.now();
    const created: ReloadEvent[] = sections.map((section) => ({
      id: eventSeq++,
      at: now,
      trigger,
      triggerLabel: TRIGGER_LABELS[trigger],
      sections: [section],
      note: sections.length === 1
        ? note || `仅重载 ${SECTION_META[section].moduleName}`
        : note,
    }));
    if (sections.length === 0) {
      created.push({
        id: eventSeq++,
        at: now,
        trigger,
        triggerLabel: TRIGGER_LABELS[trigger],
        sections: [],
        note: note || '配置已更新，但没有任何模块配置段发生变化，业务模块无需重载',
      });
    }
    return [...created.reverse(), ...this.state.events].slice(0, MAX_EVENTS);
  }

  /**
   * Sections that actually changed for modules: any known schema field path
   * under the section changed, or the sanitized resolved slice changed.
   * Unknown-field churn never counts — it stays diagnostics only.
   */
  private computeAffected(nextRaw: unknown, nextResolved: ConfigState['resolved'], isFirst: boolean): SectionId[] {
    if (isFirst) return [...SECTION_IDS];
    const prevRaw = this.state.raw;
    const prevResolved = this.state.resolved;
    return SECTION_IDS.filter((section) => {
      const knownPathChanged = FIELD_SPECS
        .filter((spec) => spec.section === section)
        .some((spec) => !jsonEqual(getPath(prevRaw, spec.path), getPath(nextRaw, spec.path)));
      const resolvedChanged = !jsonEqual(prevResolved[section], nextResolved[section]);
      return knownPathChanged || resolvedChanged;
    });
  }

  private commitRaw(raw: unknown, options: CommitOptions): void {
    const result = processConfig(raw);
    const isFirst = this.state.phase === 'loading';
    const affected = this.computeAffected(raw, result.resolved, isFirst);
    const revisions = { ...this.state.revisions };
    for (const section of affected) revisions[section] += 1;

    const note = options.note
      ?? (affected.length > 0
        ? `配置已应用，定向重载 ${affected.length} 个模块：${affected.map((s) => SECTION_META[s].moduleName).join('、')}`
        : '配置已应用，受影响模块为 0');
    const events = this.pushEvents(options.trigger, affected, note);

    this.set({
      phase: 'ready',
      source: options.source ?? this.state.source,
      raw,
      effectiveRaw: result.effectiveRaw,
      report: result.report,
      resolved: result.resolved,
      revisions,
      events,
      editorText: canonicalJson(raw),
      editorError: null,
      fetching: false,
      loadError: null,
      lastCommit: { trigger: options.trigger, at: Date.now(), note },
    });
  }

  private commitParseFailure(text: string, message: string, source: SourceInfo, trigger: Trigger): void {
    const report = buildParseErrorReport(message);
    const resolved = structuredClone(SAFE_DEFAULT_CONFIG);
    const isFirst = this.state.phase === 'loading';
    const affected = isFirst
      ? [...SECTION_IDS]
      : SECTION_IDS.filter((section) => !jsonEqual(this.state.resolved[section], resolved[section]));
    const revisions = { ...this.state.revisions };
    for (const section of affected) revisions[section] += 1;
    const events = this.pushEvents(
      trigger,
      affected,
      `配置解析失败，${affected.length > 0 ? `以下模块回退安全默认值并重载：${affected.map((s) => SECTION_META[s].moduleName).join('、')}` : '当前模块继续使用现有有效配置'}`,
    );
    this.set({
      phase: 'ready',
      source,
      raw: null,
      effectiveRaw: SAFE_DEFAULT_CONFIG,
      report,
      resolved,
      revisions,
      events,
      editorText: text,
      editorError: message,
      fetching: false,
      loadError: null,
      lastCommit: { trigger, at: Date.now(), note: 'JSON 解析失败，已启用安全默认值' },
    });
  }

  /** Initial startup: localStorage override wins, otherwise fetch the file. */
  bootstrap(): Promise<void> {
    if (this.bootPromise) return this.bootPromise;
    this.bootPromise = (async () => {
      const override = readLocalOverride();
      if (override !== null) {
        this.commitText(override, {
          source: { kind: 'local', label: 'localStorage 本地覆盖', loadedAt: Date.now() },
          trigger: 'initial',
        });
        return;
      }
      const source = resolveInitialFileSource();
      await this.loadUrl(source.url, source.label, 'initial');
    })();
    return this.bootPromise;
  }

  commitText(text: string, options: CommitOptions): void {
    const parsed = parseConfigText(text);
    if (!parsed.ok) {
      this.commitParseFailure(text, parsed.message, options.source ?? {
        kind: 'file', label: '未命名配置', loadedAt: Date.now(),
      }, options.trigger);
      return;
    }
    this.commitRaw(parsed.value, options);
  }

  async loadUrl(url: string, label: string, trigger: Trigger): Promise<void> {
    this.set({ fetching: true, loadError: null });
    try {
      const text = await fetchConfigText(url);
      this.commitText(text, {
        source: { kind: 'file', label, url, loadedAt: Date.now() },
        trigger,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (this.state.source === null) {
        const report = buildLoadErrorReport(message);
        const resolved = structuredClone(SAFE_DEFAULT_CONFIG);
        this.set({
          phase: 'ready',
          source: { kind: 'file', label, url, loadedAt: Date.now() },
          raw: null,
          effectiveRaw: SAFE_DEFAULT_CONFIG,
          report,
          resolved,
          editorText: canonicalJson(SAFE_DEFAULT_CONFIG),
          editorError: null,
          fetching: false,
          loadError: message,
          lastCommit: { trigger, at: Date.now(), note: '加载失败，已启用安全默认值' },
        });
      } else {
        this.set({ fetching: false, loadError: message });
      }
    }
  }

  loadPreset(name: string): Promise<void> {
    const labels: Record<string, string> = {
      healthy: 'runtime-config.json',
      missing: 'configs/fault-missing.json',
      types: 'configs/fault-types.json',
      unknown: 'configs/fault-unknown.json',
      stale: 'configs/fault-stale.json',
      ancient: 'configs/fault-ancient.json',
      corrupt: 'configs/fault-corrupt.json',
      unsupported: 'configs/fault-unsupported.json',
    };
    if (name === 'healthy') {
      return this.loadUrl(defaultConfigUrl(), labels.healthy, 'preset');
    }
    return this.loadUrl(faultPresetUrl(name), labels[name] ?? `configs/fault-${name}.json`, 'preset');
  }

  refetch(): Promise<void> {
    const url = this.state.source?.url ?? defaultConfigUrl();
    const label = this.state.source?.label ?? 'runtime-config.json';
    return this.loadUrl(url, label, 'refetch');
  }

  setEditorText(text: string): void {
    this.set({ editorText: text, editorError: null });
  }

  /** Validate the draft without committing; surfaces parse errors in the editor. */
  validateDraft(): boolean {
    const parsed = parseConfigText(this.state.editorText);
    if (!parsed.ok) {
      this.set({ editorError: parsed.message });
      return false;
    }
    this.set({ editorError: null });
    return true;
  }

  applyEditor(): boolean {
    const parsed = parseConfigText(this.state.editorText);
    if (!parsed.ok) {
      this.set({ editorError: parsed.message });
      return false;
    }
    const previousSource = this.state.source;
    const source: SourceInfo = {
      kind: 'editor',
      label: '配置中心编辑器',
      url: previousSource?.url,
      loadedAt: Date.now(),
    };
    this.commitRaw(parsed.value, { source, trigger: 'editor-apply' });
    return true;
  }

  applyIssue(issueId: string): void {
    const issue = this.state.report.issues.find((item) => item.id === issueId);
    if (!issue?.fix) return;
    const next = applyIssueFix(this.state.effectiveRaw, issue);
    this.commitRaw(next, {
      trigger: 'fix-one',
      note: `单项修复：${issue.title}`,
    });
  }

  applyAllFixes(): void {
    const result = applyAllSafeFixes(this.state.effectiveRaw, this.state.report.issues);
    this.commitRaw(result.raw, {
      trigger: 'fix-all',
      note: `已应用 ${result.applied.length} 项安全修复${result.skipped.length > 0 ? `，跳过 ${result.skipped.length} 项（需人工处理或默认保留）` : ''}`,
    });
  }

  removeUnknown(path: string): void {
    const next = removeAllUnknownFields(this.state.effectiveRaw, [path]);
    this.commitRaw(next, {
      trigger: 'remove-unknown',
      note: `已移除未知字段 ${path}；业务配置段未变化，模块不重载`,
    });
  }

  removeAllUnknowns(): void {
    const paths = this.state.report.unknownFields.map((field) => field.path);
    if (paths.length === 0) return;
    const next = removeAllUnknownFields(this.state.effectiveRaw, paths);
    this.commitRaw(next, {
      trigger: 'remove-all-unknown',
      note: `已移除 ${paths.length} 个未知字段；业务配置段未变化，模块不重载`,
    });
  }

  resetToDefaults(): void {
    this.commitRaw(structuredClone(SAFE_DEFAULT_CONFIG), {
      trigger: 'reset-defaults',
      note: '已重置为安全默认配置',
    });
  }

  saveLocalOverride(): boolean {
    const text = canonicalJson(this.state.raw ?? SAFE_DEFAULT_CONFIG);
    const ok = writeLocalOverride(text);
    if (ok) {
      this.set({
        source: { kind: 'local', label: 'localStorage 本地覆盖', loadedAt: Date.now() },
        events: this.pushEvents('local-save', [], '配置已保存到 localStorage，刷新页面后将优先加载该覆盖配置'),
        lastCommit: { trigger: 'local-save', at: Date.now(), note: '已保存本地覆盖' },
      });
    }
    return ok;
  }

  async clearLocalOverrideAndReload(): Promise<void> {
    clearLocalOverride();
    const source = resolveInitialFileSource();
    await this.loadUrl(source.url, source.label, 'local-clear');
  }

  /** Force-remount exactly one module (card) and log the targeted reload. */
  reloadModule(section: SectionId): void {
    const revisions = { ...this.state.revisions };
    revisions[section] += 1;
    this.set({
      revisions,
      events: this.pushEvents('module-manual', [section], `手动触发 ${SECTION_META[section].moduleName} 定向重载`),
    });
  }

  setModuleFault(section: SectionId, message: string): void {
    this.set({ faults: { ...this.state.faults, [section]: message } });
  }

  clearModuleFault(section: SectionId): void {
    const faults = { ...this.state.faults };
    delete faults[section];
    this.set({ faults });
  }

  clearAllFaults(): void {
    this.set({ faults: {} });
  }

  dismissLoadError(): void {
    this.set({ loadError: null });
  }
}

export const configStore = new ConfigStore();
