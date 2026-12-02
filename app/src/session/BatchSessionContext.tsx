import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  type ReactNode,
} from "react";
import { commitAction, dryRunAction, fetchRecordsByIds } from "../api/mockServer";
import { clearSnapshot, loadSnapshot, saveSnapshot } from "./sessionCache";
import type {
  BatchAction,
  InvalidEntry,
  PreviewResult,
  RecordItem,
  SessionSnapshot,
} from "../types";

interface SessionState {
  hydrated: boolean;
  revalidating: boolean;
  selectedIds: string[];
  recordCache: Record<string, RecordItem>;
  actions: BatchAction[];
  previews: PreviewResult[];
  invalid: InvalidEntry[];
  savedAt: string | null;
}

const initialState: SessionState = {
  hydrated: false,
  revalidating: false,
  selectedIds: [],
  recordCache: {},
  actions: [],
  previews: [],
  invalid: [],
  savedAt: null,
};

type Action =
  | { type: "hydrate"; snapshot: SessionSnapshot }
  | { type: "revalidateStart" }
  | { type: "revalidateDone"; found: RecordItem[]; missing: InvalidEntry[] }
  | { type: "toggle"; id: string }
  | { type: "setSelection"; ids: string[] }
  | { type: "addAction"; action: BatchAction }
  | { type: "removeAction"; actionId: string }
  | { type: "addPreview"; preview: PreviewResult }
  | { type: "markSubmitted"; actionId: string }
  | { type: "dismissInvalid"; recordId: string }
  | { type: "reset" };

function reducer(state: SessionState, action: Action): SessionState {
  switch (action.type) {
    case "hydrate":
      return {
        ...state,
        hydrated: true,
        revalidating: true,
        selectedIds: action.snapshot.selectedIds,
        actions: action.snapshot.actions,
        previews: action.snapshot.previews,
        invalid: action.snapshot.invalid,
        savedAt: action.snapshot.savedAt,
      };
    case "revalidateStart":
      return { ...state, revalidating: true };
    case "revalidateDone": {
      const foundIds = new Set(action.found.map((r) => r.id));
      const missingIds = new Set(action.missing.map((m) => m.recordId));
      const knownInvalid = new Set(state.invalid.map((i) => i.recordId));
      const recordCache = { ...state.recordCache };
      for (const rec of action.found) recordCache[rec.id] = rec;
      return {
        ...state,
        revalidating: false,
        selectedIds: state.selectedIds.filter((id) => foundIds.has(id)),
        invalid: [
          ...state.invalid,
          ...action.missing.filter((m) => !knownInvalid.has(m.recordId)),
        ],
        previews: state.previews.map((p) => ({
          ...p,
          entries: p.entries.map((e) =>
            missingIds.has(e.recordId)
              ? { ...e, ok: false, message: "记录已被删除" }
              : e,
          ),
        })),
        recordCache,
      };
    }
    case "toggle":
      return {
        ...state,
        selectedIds: state.selectedIds.includes(action.id)
          ? state.selectedIds.filter((id) => id !== action.id)
          : [...state.selectedIds, action.id],
      };
    case "setSelection":
      return { ...state, selectedIds: action.ids };
    case "addAction":
      return { ...state, actions: [...state.actions, action.action] };
    case "removeAction":
      return {
        ...state,
        actions: state.actions.filter((a) => a.id !== action.actionId),
        previews: state.previews.filter((p) => p.actionId !== action.actionId),
      };
    case "addPreview":
      return {
        ...state,
        previews: [...state.previews.filter((p) => p.actionId !== action.preview.actionId), action.preview],
      };
    case "markSubmitted":
      return {
        ...state,
        actions: state.actions.map((a) =>
          a.id === action.actionId ? { ...a, submitted: true } : a,
        ),
      };
    case "dismissInvalid":
      return {
        ...state,
        invalid: state.invalid.filter((i) => i.recordId !== action.recordId),
      };
    case "reset":
      return { ...initialState, hydrated: true };
    default:
      return state;
  }
}

export interface BatchSessionApi {
  state: SessionState;
  toggleSelect: (id: string) => void;
  setSelection: (ids: string[]) => void;
  addAction: (action: Omit<BatchAction, "id" | "createdAt" | "submitted">) => void;
  removeAction: (actionId: string) => void;
  runPreview: (actionId: string) => Promise<void>;
  submitAction: (actionId: string) => Promise<void>;
  dismissInvalid: (recordId: string) => void;
  revalidate: () => Promise<void>;
  clearCache: () => void;
}

const BatchSessionContext = createContext<BatchSessionApi | null>(null);

let actionSeq = 1;

export function BatchSessionProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initialState);

  const revalidateIds = useCallback(async (ids: string[]) => {
    if (ids.length === 0) {
      dispatch({ type: "revalidateDone", found: [], missing: [] });
      return;
    }
    const { found, missing } = await fetchRecordsByIds(ids);
    dispatch({
      type: "revalidateDone",
      found,
      missing: missing.map((recordId) => ({
        recordId,
        reason: "目标记录已删除",
        detectedAt: new Date().toISOString(),
      })),
    });
  }, []);

  // 首次挂载（含刷新后重新进入）：加载缓存快照，然后按记录 ID 回源校验
  useEffect(() => {
    const snapshot = loadSnapshot();
    const effective: SessionSnapshot = snapshot ?? {
      version: 1,
      selectedIds: [],
      actions: [],
      previews: [],
      invalid: [],
      savedAt: new Date().toISOString(),
    };
    dispatch({ type: "hydrate", snapshot: effective });
    void revalidateIds(effective.selectedIds);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 任意会话状态变化 → 写入本地缓存（仅快照，不含业务数据本体）
  useEffect(() => {
    if (!state.hydrated) return;
    const timer = setTimeout(() => {
      saveSnapshot({
        version: 1,
        selectedIds: state.selectedIds,
        actions: state.actions,
        previews: state.previews,
        invalid: state.invalid,
        savedAt: new Date().toISOString(),
      });
    }, 150);
    return () => clearTimeout(timer);
  }, [state.hydrated, state.selectedIds, state.actions, state.previews, state.invalid]);

  const api = useMemo<BatchSessionApi>(() => ({
    state,
    toggleSelect: (id) => dispatch({ type: "toggle", id }),
    setSelection: (ids) => dispatch({ type: "setSelection", ids }),
    addAction: (partial) =>
      dispatch({
        type: "addAction",
        action: {
          ...partial,
          id: `ACT-${Date.now()}-${actionSeq++}`,
          createdAt: new Date().toISOString(),
          submitted: false,
        },
      }),
    removeAction: (actionId) => dispatch({ type: "removeAction", actionId }),
    runPreview: async (actionId) => {
      const action = state.actions.find((a) => a.id === actionId);
      if (!action) return;
      const entries = await dryRunAction(action, state.selectedIds);
      dispatch({
        type: "addPreview",
        preview: { actionId, ranAt: new Date().toISOString(), entries },
      });
    },
    submitAction: async (actionId) => {
      const action = state.actions.find((a) => a.id === actionId);
      if (!action || action.submitted) return;
      const { missing } = await commitAction(action, state.selectedIds);
      dispatch({ type: "markSubmitted", actionId });
      if (missing.length > 0) {
        dispatch({
          type: "revalidateDone",
          found: [],
          missing: missing.map((recordId) => ({
            recordId,
            reason: "提交时记录已不存在",
            detectedAt: new Date().toISOString(),
          })),
        });
      }
    },
    dismissInvalid: (recordId) => dispatch({ type: "dismissInvalid", recordId }),
    revalidate: async () => {
      dispatch({ type: "revalidateStart" });
      await revalidateIds(state.selectedIds);
    },
    // 只清本地会话缓存，不删除任何业务数据
    clearCache: () => {
      clearSnapshot();
      dispatch({ type: "reset" });
    },
  }), [state, revalidateIds]);

  return (
    <BatchSessionContext.Provider value={api}>
      {children}
    </BatchSessionContext.Provider>
  );
}

export function useBatchSession(): BatchSessionApi {
  const ctx = useContext(BatchSessionContext);
  if (!ctx) throw new Error("useBatchSession 必须在 BatchSessionProvider 内使用");
  return ctx;
}
