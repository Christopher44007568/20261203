import { useState } from "react";
import type { AppUpdateView } from "../pwa/useAppUpdate";

const PHASE_LABEL: Record<string, string> = {
  cached: "新版本已在后台缓存",
  waiting: "新版本已就绪，等待激活",
  failed: "更新失败",
  activating: "正在激活新版本…",
};

export function UpdatePrompt({ update }: { update: AppUpdateView }) {
  const { state, promptVisible, hasSnoozedUpdate, editing } = update;
  const [editingNotice, setEditingNotice] = useState(false);

  const handleActivate = () => {
    const result = update.activate();
    // 正在编辑时不强制刷新，仅提示用户稍后可手动更新
    setEditingNotice(result.deferredByEditing);
  };

  return (
    <>
      {promptVisible && (
        <div className="update-dialog" role="dialog" aria-live="polite">
          <div className="update-dialog__badge">
            {PHASE_LABEL[state.phase] ?? "发现新版本"}
          </div>
          <h2 className="update-dialog__title">
            {state.phase === "failed" ? "更新失败" : "发现新版本"}
          </h2>
          {state.version && (
            <p className="update-dialog__version">版本：{state.version}</p>
          )}
          {state.phase === "failed" && (
            <p className="update-dialog__error">{state.error}</p>
          )}
          {editingNotice && (
            <p className="update-dialog__notice">
              检测到你正在编辑内容，已取消自动刷新。保存后可再次点击更新。
            </p>
          )}
          {editing && !editingNotice && (
            <p className="update-dialog__notice">
              你正在编辑内容，更新不会强制刷新页面。
            </p>
          )}
          <div className="update-dialog__actions">
            {state.phase === "failed" ? (
              <button
                type="button"
                className="btn btn--primary"
                onClick={update.retry}
              >
                重试
              </button>
            ) : (
              <button
                type="button"
                className="btn btn--primary"
                onClick={handleActivate}
              >
                立即更新
              </button>
            )}
            <button
              type="button"
              className="btn btn--ghost"
              onClick={update.dismiss}
            >
              稍后更新
            </button>
          </div>
        </div>
      )}

      {hasSnoozedUpdate && (
        <button
          type="button"
          className="update-fab"
          title={`新版本 ${state.version} 已就绪`}
          onClick={handleActivate}
        >
          ↑ 新版本可用
        </button>
      )}
    </>
  );
}
