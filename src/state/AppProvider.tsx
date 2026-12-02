import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode
} from 'react';
import { COMMAND_MAP, SCOPE_MAP } from '../keybinding/catalog';
import {
  findSameScopeConflict,
  validateCandidateCombo
} from '../keybinding/binding';
import { normalizeCombo } from '../keybinding/normalization';
import { ShortcutEngine, type EngineOutcome } from '../keybinding/engine';
import { dispatchTracedKeyCombo, type DispatchReport } from '../simulator/propagation';
import type {
  ConflictInfo,
  KeyEventRecord,
  ModalScopeId,
  PageScopeId,
  ScopeId
} from '../keybinding/types';
import {
  createInitialState,
  OVERRIDE_STORAGE_KEY,
  THEME_STORAGE_KEY,
  type AppState,
  type SettingsState,
  type ToastMessage
} from './store';
import { createCommandExecutor } from './commandExecutor';

export type SaveBindingResult =
  | { ok: true; combo: string }
  | { ok: false; error: string; conflict?: ConflictInfo };

export interface SimulationResult {
  report: DispatchReport;
  outcome: EngineOutcome | null;
}

interface AppContextValue {
  state: AppState;
  saveBinding: (scopeId: ScopeId, commandId: string, candidate: string) => SaveBindingResult;
  revokeBinding: (scopeId: ScopeId, commandId: string) => void;
  revokeScope: (scopeId: ScopeId) => void;
  setConfigScope: (scopeId: ScopeId) => void;
  setSearch: (query: string) => void;
  activatePage: (pageId: PageScopeId) => void;
  openModal: (modalId: ModalScopeId) => void;
  closeModal: () => void;
  setHelpOpen: (open: boolean) => void;
  toggleTheme: () => void;
  updateEditorText: (text: string) => void;
  updateSettings: (patch: Partial<SettingsState>) => void;
  setPaletteQuery: (query: string) => void;
  setPaletteIndex: (index: number) => void;
  clearKeyEvents: () => void;
  clearFocusEvents: () => void;
  dismissToast: (id: number) => void;
  pushToast: (kind: ToastMessage['kind'], title: string, message?: string) => void;
  recordFocus: (label: string, selector?: string) => void;
  focusSelector: (selector: string, label?: string) => void;
  simulateDispatch: (target: EventTarget, combo: string) => SimulationResult;
  executeCommand: (commandId: string, sourceScope?: ScopeId) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function useApp(): AppContextValue {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used inside AppProvider');
  }
  return context;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(createInitialState);
  const stateRef = useRef(state);
  const idRef = useRef(1000);
  const executeCommandRef = useRef<(commandId: string, sourceScope?: ScopeId) => void>(() => undefined);
  const engineRef = useRef<ShortcutEngine | null>(null);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  const nextId = useCallback(() => {
    idRef.current += 1;
    return idRef.current;
  }, []);

  const dismissToast = useCallback((id: number) => {
    setState((previous) => ({
      ...previous,
      toasts: previous.toasts.filter((toast) => toast.id !== id)
    }));
  }, []);

  const pushToast = useCallback(
    (kind: ToastMessage['kind'], title: string, message?: string) => {
      const id = nextId();
      setState((previous) => ({
        ...previous,
        toasts: [...previous.toasts.slice(-3), { id, kind, title, message }]
      }));
      window.setTimeout(() => dismissToast(id), 4600);
    },
    [dismissToast, nextId]
  );

  const recordFocus = useCallback(
    (label: string, selector?: string) => {
      const record = { id: nextId(), at: Date.now(), label, selector };
      setState((previous) => ({
        ...previous,
        focusEvents: [record, ...previous.focusEvents].slice(0, 40)
      }));
    },
    [nextId]
  );

  const focusSelector = useCallback(
    (selector: string, label?: string) => {
      window.setTimeout(() => {
        const element = document.querySelector<HTMLElement>(selector);
        if (element) {
          element.focus();
          recordFocus(label ?? `焦点移动到 ${selector}`, selector);
        }
      }, 0);
    },
    [recordFocus]
  );

  const appendKeyEvent = useCallback((record: KeyEventRecord) => {
    setState((previous) => ({
      ...previous,
      keyEvents: [record, ...previous.keyEvents].slice(0, 60)
    }));
  }, []);

  if (engineRef.current === null) {
    engineRef.current = new ShortcutEngine(
      () => ({
        overrides: stateRef.current.overrides,
        activePageId: stateRef.current.activePageId,
        openModalId: stateRef.current.openModalId
      }),
      (resolved) => executeCommandRef.current(resolved.row.command.id, resolved.scopeId),
      appendKeyEvent
    );
  }

  useEffect(() => {
    engineRef.current?.start();
    return () => engineRef.current?.stop();
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(OVERRIDE_STORAGE_KEY, JSON.stringify(state.overrides));
    } catch {
      // Storage can be unavailable in restricted browser contexts.
    }
  }, [state.overrides]);

  useEffect(() => {
    document.documentElement.dataset.theme = state.theme;
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, state.theme);
    } catch {
      // Theme persistence is optional.
    }
  }, [state.theme]);

  const saveBinding = useCallback<AppContextValue['saveBinding']>(
    (scopeId, commandId, candidate) => {
      const validation = validateCandidateCombo(candidate);
      if (!validation.ok) {
        return { ok: false, error: validation.error };
      }
      const conflict = findSameScopeConflict(scopeId, commandId, validation.combo, stateRef.current.overrides);
      if (conflict) {
        return {
          ok: false,
          error: `同一作用域冲突：${conflict.commandTitle} 已使用 ${conflict.combo}`,
          conflict
        };
      }

      const command = COMMAND_MAP[commandId];
      const defaultCombo = normalizeCombo(command.defaultCombo);
      setState((previous) => {
        const scopeOverrides = { ...(previous.overrides[scopeId] ?? {}) };
        if (validation.combo === defaultCombo) {
          delete scopeOverrides[commandId];
        } else {
          scopeOverrides[commandId] = validation.combo;
        }
        const overrides = { ...previous.overrides, [scopeId]: scopeOverrides };
        if (Object.keys(scopeOverrides).length === 0) {
          delete overrides[scopeId];
        }
        return { ...previous, overrides };
      });

      if (validation.combo === defaultCombo) {
        pushToast('info', '已恢复默认键位', `${command.title} · ${validation.combo}`);
      } else {
        pushToast('success', '作用域覆盖已保存', `${SCOPE_MAP[scopeId].label} · ${command.title} → ${validation.combo}`);
      }
      return { ok: true, combo: validation.combo };
    },
    [pushToast]
  );

  const revokeBinding = useCallback<AppContextValue['revokeBinding']>(
    (scopeId, commandId) => {
      const command = COMMAND_MAP[commandId];
      setState((previous) => {
        const scopeOverrides = { ...(previous.overrides[scopeId] ?? {}) };
        delete scopeOverrides[commandId];
        const overrides = { ...previous.overrides, [scopeId]: scopeOverrides };
        if (Object.keys(scopeOverrides).length === 0) {
          delete overrides[scopeId];
        }
        return { ...previous, overrides };
      });
      pushToast('success', '已撤回命令覆盖', `${command.title} 恢复为默认快捷键`);
      focusSelector(
        `[data-binding-capture="${commandId}"]`,
        `焦点恢复到「${command.title}」录入控件`
      );
    },
    [focusSelector, pushToast]
  );

  const revokeScope = useCallback<AppContextValue['revokeScope']>(
    (scopeId) => {
      setState((previous) => {
        const overrides = { ...previous.overrides };
        delete overrides[scopeId];
        return { ...previous, overrides };
      });
      pushToast('success', '已撤回整个作用域的覆盖', `${SCOPE_MAP[scopeId].label} 的默认键位已恢复`);
      focusSelector(
        `[data-config-scope-heading="${scopeId}"]`,
        `焦点恢复到 ${SCOPE_MAP[scopeId].label} 配置区`
      );
    },
    [focusSelector, pushToast]
  );

  const setConfigScope = useCallback((scopeId: ScopeId) => {
    setState((previous) => ({ ...previous, configScopeId: scopeId }));
  }, []);

  const setSearch = useCallback((search: string) => {
    setState((previous) => ({ ...previous, search }));
  }, []);

  const activatePage = useCallback<AppContextValue['activatePage']>(
    (pageId) => {
      setState((previous) => ({ ...previous, activePageId: pageId }));
      focusSelector(`[data-scope-anchor="${pageId}"]`, `已激活页面作用域：${SCOPE_MAP[pageId].label}`);
    },
    [focusSelector]
  );

  const openModal = useCallback<AppContextValue['openModal']>((modalId) => {
    setState((previous) => ({ ...previous, openModalId: modalId, helpOpen: false }));
  }, []);

  const closeModal = useCallback(() => {
    setState((previous) => ({ ...previous, openModalId: null }));
  }, []);

  const setHelpOpen = useCallback((helpOpen: boolean) => {
    setState((previous) => ({ ...previous, helpOpen }));
  }, []);

  const toggleTheme = useCallback(() => {
    setState((previous) => ({ ...previous, theme: previous.theme === 'light' ? 'dark' : 'light' }));
  }, []);

  const updateEditorText = useCallback((text: string) => {
    setState((previous) => ({ ...previous, editor: { ...previous.editor, text } }));
  }, []);

  const updateSettings = useCallback((patch: Partial<SettingsState>) => {
    setState((previous) => ({ ...previous, settings: { ...previous.settings, ...patch } }));
  }, []);

  const setPaletteQuery = useCallback((query: string) => {
    setState((previous) => ({ ...previous, palette: { query, index: 0 } }));
  }, []);

  const setPaletteIndex = useCallback((index: number) => {
    setState((previous) => ({ ...previous, palette: { ...previous.palette, index } }));
  }, []);

  const clearKeyEvents = useCallback(() => {
    setState((previous) => ({ ...previous, keyEvents: [] }));
  }, []);

  const clearFocusEvents = useCallback(() => {
    setState((previous) => ({ ...previous, focusEvents: [] }));
  }, []);

  const simulateDispatch = useCallback<AppContextValue['simulateDispatch']>((target, combo) => {
    const report = dispatchTracedKeyCombo(target, combo);
    return { report, outcome: engineRef.current?.lastOutcome ?? null };
  }, []);

  const executeCommand = useMemo<AppContextValue['executeCommand']>(
    () =>
      createCommandExecutor({
        getState: () => stateRef.current,
        setState,
        nextId,
        pushToast,
        focusSelector
      }),
    [focusSelector, nextId, pushToast]
  );

  useEffect(() => {
    executeCommandRef.current = executeCommand;
  }, [executeCommand]);

  const value = useMemo<AppContextValue>(
    () => ({
      state,
      saveBinding,
      revokeBinding,
      revokeScope,
      setConfigScope,
      setSearch,
      activatePage,
      openModal,
      closeModal,
      setHelpOpen,
      toggleTheme,
      updateEditorText,
      updateSettings,
      setPaletteQuery,
      setPaletteIndex,
      clearKeyEvents,
      clearFocusEvents,
      dismissToast,
      pushToast,
      recordFocus,
      focusSelector,
      simulateDispatch,
      executeCommand
    }),
    [
      state,
      saveBinding,
      revokeBinding,
      revokeScope,
      setConfigScope,
      setSearch,
      activatePage,
      openModal,
      closeModal,
      setHelpOpen,
      toggleTheme,
      updateEditorText,
      updateSettings,
      setPaletteQuery,
      setPaletteIndex,
      clearKeyEvents,
      clearFocusEvents,
      dismissToast,
      pushToast,
      recordFocus,
      focusSelector,
      simulateDispatch,
      executeCommand
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export default AppProvider;
