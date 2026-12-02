import { computed, reactive, type ComputedRef } from 'vue';
import { FLAG_CATALOG } from '../data/catalog';
import type {
  DecisionChoice,
  FlagEvaluation,
  ImportPlan,
  OverrideMap,
  PersistedConfig,
  ScopeId,
} from '../types';
import {
  applyImportDecisions,
  buildImportPlan,
  defaultChoices,
  downloadJsonFile,
  parseImportText,
  readFileAsText,
  serializeExport,
  timestampFileName,
} from './configIO';
import { evaluateAll, resolveScopeLayerValue } from './engine';
import {
  createMemoryStorage,
  getBrowserStorage,
  loadPersisted,
  savePersisted,
  type KeyValueStorage,
} from './storage';

export interface ToastMessage {
  id: number;
  type: 'success' | 'error' | 'info';
  text: string;
}

export interface FlagStore {
  state: {
    activeScope: ScopeId;
    overrides: OverrideMap;
    hydrated: boolean;
    toasts: ToastMessage[];
    importOpen: boolean;
    importPlan: ImportPlan | null;
    importChoices: Record<string, DecisionChoice>;
    importError: string | null;
    entryModalId: string | null;
    resetArmed: boolean;
  };
  evaluations: ComputedRef<Map<string, FlagEvaluation>>;
  toast(type: ToastMessage['type'], text: string): void;
  dismissToast(id: number): void;
  setScope(scope: ScopeId): void;
  toggleFlag(key: string): boolean;
  setLayerValue(key: string, value: boolean): void;
  clearScopeOverride(key: string): void;
  resetFlagAllScopes(key: string): void;
  armResetAll(): void;
  resetAll(): void;
  exportConfig(): void;
  openImportDialog(): void;
  closeImportDialog(): void;
  handleImportFile(file: File): Promise<void>;
  setImportChoice(id: string, choice: DecisionChoice): void;
  applyImport(): { applied: number; conflicts: number } | null;
  openEntry(id: string): void;
  closeEntry(): void;
  resetForTest(): void;
}

let toastSeq = 0;

export function createFlagStore(storage: KeyValueStorage | null = getBrowserStorage()): FlagStore {
  const persisted = loadPersisted(storage, FLAG_CATALOG);

  const state = reactive({
    activeScope: (persisted?.activeScope ?? 'global') as ScopeId,
    overrides: (persisted?.overrides ?? {
      global: {},
      project: {},
      user: {},
    }) as OverrideMap,
    hydrated: true,
    toasts: [] as ToastMessage[],
    importOpen: false,
    importPlan: null as ImportPlan | null,
    importChoices: {} as Record<string, DecisionChoice>,
    importError: null as string | null,
    entryModalId: null as string | null,
    resetArmed: false,
  });

  const evaluations = computed(() => evaluateAll(FLAG_CATALOG, state.overrides, state.activeScope));

  function persist(): void {
    const config: PersistedConfig = {
      app: 'nebula-local-flag-panel',
      version: 1,
      activeScope: state.activeScope,
      overrides: state.overrides,
      updatedAt: new Date().toISOString(),
    };
    savePersisted(storage, config);
  }

  function toast(type: ToastMessage['type'], text: string): void {
    const id = (toastSeq += 1);
    state.toasts.push({ id, type, text });
    window.setTimeout(() => dismissToast(id), 3600);
  }

  function dismissToast(id: number): void {
    const index = state.toasts.findIndex((item) => item.id === id);
    if (index >= 0) state.toasts.splice(index, 1);
  }

  function setScope(scope: ScopeId): void {
    if (state.activeScope === scope) return;
    state.activeScope = scope;
    state.resetArmed = false;
    persist();
  }

  function toggleFlag(key: string): boolean {
    const evaluation = evaluations.value.get(key);
    if (!evaluation) return false;
    if (!evaluation.available) {
      toast('error', `「${evaluation.def.name}」被依赖关系锁定，需先恢复上游开关`);
      return false;
    }
    const layer = resolveScopeLayerValue(evaluation.def, state.overrides, state.activeScope);
    state.overrides[state.activeScope][key] = !layer.value;
    persist();
    return true;
  }

  function setLayerValue(key: string, value: boolean): void {
    const evaluation = evaluations.value.get(key);
    if (!evaluation || !evaluation.available) return;
    state.overrides[state.activeScope][key] = value;
    persist();
  }

  function clearScopeOverride(key: string): void {
    delete state.overrides[state.activeScope][key];
    persist();
    toast('info', `已清除「${FLAG_CATALOG.find((f) => f.key === key)?.name ?? key}」在当前作用域的覆盖`);
  }

  function resetFlagAllScopes(key: string): void {
    (Object.keys(state.overrides) as ScopeId[]).forEach((scope) => {
      delete state.overrides[scope][key];
    });
    persist();
    toast('success', `「${FLAG_CATALOG.find((f) => f.key === key)?.name ?? key}」已恢复目录默认值`);
  }

  function armResetAll(): void {
    if (state.resetArmed) {
      resetAll();
      return;
    }
    state.resetArmed = true;
    window.setTimeout(() => {
      state.resetArmed = false;
    }, 3000);
  }

  function resetAll(): void {
    state.overrides.global = {};
    state.overrides.project = {};
    state.overrides.user = {};
    state.resetArmed = false;
    persist();
    toast('success', '全部开关已恢复目录默认值');
  }

  function exportConfig(): void {
    const config: PersistedConfig = {
      app: 'nebula-local-flag-panel',
      version: 1,
      activeScope: state.activeScope,
      overrides: state.overrides,
      updatedAt: new Date().toISOString(),
    };
    const fileName = timestampFileName('feature-flags');
    downloadJsonFile(fileName, serializeExport(config));
    toast('success', `已导出 ${fileName}`);
  }

  function openImportDialog(): void {
    state.importError = null;
    state.importPlan = null;
    state.importChoices = {};
    state.importOpen = true;
  }

  function closeImportDialog(): void {
    state.importOpen = false;
    state.importPlan = null;
    state.importChoices = {};
    state.importError = null;
  }

  async function handleImportFile(file: File): Promise<void> {
    state.importError = null;
    try {
      const text = await readFileAsText(file);
      const payload = parseImportText(text);
      const current: PersistedConfig = {
        app: 'nebula-local-flag-panel',
        version: 1,
        activeScope: state.activeScope,
        overrides: state.overrides,
        updatedAt: new Date().toISOString(),
      };
      const plan = buildImportPlan(current, payload, FLAG_CATALOG, file.name);
      state.importPlan = plan;
      state.importChoices = defaultChoices(plan);
      if (plan.items.length === 0) {
        state.importError = '导入文件与当前配置完全一致，没有需要决策的差异项。';
      }
    } catch (error) {
      state.importPlan = null;
      state.importError = error instanceof Error ? error.message : '读取导入文件失败';
      toast('error', state.importError);
    }
  }

  function setImportChoice(id: string, choice: DecisionChoice): void {
    state.importChoices[id] = choice;
  }

  function applyImport(): { applied: number; conflicts: number } | null {
    const plan = state.importPlan;
    if (!plan) return null;
    const choices = state.importChoices;
    const next = applyImportDecisions(state.overrides, plan, choices);
    state.overrides.global = next.global;
    state.overrides.project = next.project;
    state.overrides.user = next.user;
    let applied = 0;
    for (const item of plan.items) {
      if (item.kind === 'unknown') continue;
      const choice = choices[item.id];
      if (choice === 'use-import') applied += 1;
    }
    const conflicts = plan.conflictCount;
    persist();
    state.importOpen = false;
    state.importPlan = null;
    state.importChoices = {};
    toast('success', `导入完成：应用 ${applied} 项，其中冲突 ${conflicts} 项已逐项决策`);
    return { applied, conflicts };
  }

  function openEntry(id: string): void {
    state.entryModalId = id;
  }

  function closeEntry(): void {
    state.entryModalId = null;
  }

  /** 测试专用：清空覆盖并重置作用域 */
  function resetForTest(): void {
    state.overrides.global = {};
    state.overrides.project = {};
    state.overrides.user = {};
    state.activeScope = 'global';
    state.toasts.splice(0);
    state.importOpen = false;
    state.importPlan = null;
    state.entryModalId = null;
    persist();
  }

  return {
    state,
    evaluations,
    toast,
    dismissToast,
    setScope,
    toggleFlag,
    setLayerValue,
    clearScopeOverride,
    resetFlagAllScopes,
    armResetAll,
    resetAll,
    exportConfig,
    openImportDialog,
    closeImportDialog,
    handleImportFile,
    setImportChoice,
    applyImport,
    openEntry,
    closeEntry,
    resetForTest,
  };
}

/** 应用单例：浏览器环境使用 localStorage */
export const store: FlagStore = createFlagStore();

/** 供单元测试使用的内存 store 工厂 */
export function createMemoryStore(): FlagStore {
  return createFlagStore(createMemoryStorage());
}
