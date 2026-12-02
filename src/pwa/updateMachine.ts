/** 更新生命周期阶段 */
export type UpdatePhase =
  | "idle" // 已是最新
  | "checking" // 正在检查新版本
  | "cached" // 新版本已在后台缓存（下载中/下载完成，尚未就绪）
  | "waiting" // 缓存完成，等待激活
  | "failed" // 更新失败
  | "activating"; // 用户确认，正在激活并刷新

export interface UpdateState {
  phase: UpdatePhase;
  /** 检测到的新版本号 */
  version: string | null;
  /** 失败原因（phase === "failed" 时有值） */
  error: string | null;
}

export const initialUpdateState: UpdateState = {
  phase: "idle",
  version: null,
  error: null,
};

export type UpdateEvent =
  | { type: "CHECK_START" }
  | { type: "UP_TO_DATE" }
  | { type: "CACHED"; version: string }
  | { type: "WAITING"; version: string }
  | { type: "FAILED"; error: string }
  | { type: "ACTIVATE" }
  | { type: "RELOADED" };

export function updateReducer(
  state: UpdateState,
  event: UpdateEvent,
): UpdateState {
  switch (event.type) {
    case "CHECK_START":
      // 已就绪等待激活时不打断，避免提示在“缓存/等待”间抖动
      if (state.phase === "waiting" || state.phase === "activating") {
        return state;
      }
      return { ...state, phase: "checking", error: null };
    case "UP_TO_DATE":
      if (state.phase === "waiting" || state.phase === "activating") {
        return state;
      }
      return { phase: "idle", version: null, error: null };
    case "CACHED":
      return { phase: "cached", version: event.version, error: null };
    case "WAITING":
      return { phase: "waiting", version: event.version, error: null };
    case "FAILED":
      return { ...state, phase: "failed", error: event.error };
    case "ACTIVATE":
      if (state.phase !== "waiting" && state.phase !== "cached") return state;
      return { ...state, phase: "activating" };
    case "RELOADED":
      return initialUpdateState;
    default:
      return state;
  }
}

/**
 * 是否应弹出更新提示。
 * 规则：有待激活/已缓存/失败状态，且该版本未被用户“稍后”忽略。
 * 点击“稍后更新”后 dismissedVersion 持久化，同版本不再重复弹窗；
 * 出现更新版本号时仍会再次提示。
 */
export function shouldPrompt(
  state: UpdateState,
  dismissedVersion: string | null,
): boolean {
  if (state.phase === "activating") return false;
  if (state.phase === "failed") return true;
  if (state.phase !== "waiting" && state.phase !== "cached") return false;
  return state.version !== null && state.version !== dismissedVersion;
}

/**
 * 更新完成后的版本一致性校验：
 * 客户端注入版本（__APP_VERSION__）必须与 version.json 中的版本一致，
 * 否则视为仍有未生效的更新，继续提示。
 */
export function isVersionConsistent(
  clientVersion: string,
  manifestVersion: string | null,
): boolean {
  return manifestVersion !== null && clientVersion === manifestVersion;
}
