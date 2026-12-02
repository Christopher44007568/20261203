import { useCallback, useEffect, useState } from "react";
import { appUpdater, type ActivateResult } from "./updater";
import { shouldPrompt, type UpdateState } from "./updateMachine";
import { subscribeEditing } from "./editing";

export interface AppUpdateView {
  state: UpdateState;
  /** 是否展示更新弹窗 */
  promptVisible: boolean;
  /** 是否有被“稍后”搁置的更新（用于显示悬浮入口） */
  hasSnoozedUpdate: boolean;
  editing: boolean;
  dismissedVersion: string | null;
  activate: () => ActivateResult;
  dismiss: () => void;
  retry: () => void;
}

export function useAppUpdate(): AppUpdateView {
  const [state, setState] = useState<UpdateState>(() => appUpdater.getState());
  const [editing, setEditing] = useState(false);
  const [dismissedVersion, setDismissedVersion] = useState<string | null>(() =>
    appUpdater.getDismissedVersion(),
  );

  useEffect(() => appUpdater.subscribe(setState), []);
  useEffect(() => subscribeEditing(setEditing), []);

  const dismiss = useCallback(() => {
    appUpdater.dismiss();
    setDismissedVersion(appUpdater.getDismissedVersion());
  }, []);

  const activate = useCallback(() => appUpdater.activate(), []);
  const retry = useCallback(() => void appUpdater.checkForUpdates(), []);

  const promptVisible = shouldPrompt(state, dismissedVersion);
  const hasSnoozedUpdate =
    !promptVisible &&
    (state.phase === "waiting" || state.phase === "cached") &&
    state.version !== null &&
    state.version === dismissedVersion;

  return {
    state,
    promptVisible,
    hasSnoozedUpdate,
    editing,
    dismissedVersion,
    activate,
    dismiss,
    retry,
  };
}
