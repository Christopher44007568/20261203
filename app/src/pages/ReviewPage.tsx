import { useBatchSession } from "../session/BatchSessionContext";

export function ReviewPage() {
  const {
    state,
    runPreview,
    submitAction,
    removeAction,
    dismissInvalid,
    revalidate,
    clearCache,
  } = useBatchSession();

  if (!state.hydrated) return <p>正在恢复会话…</p>;

  return (
    <section>
      <h2>批量操作会话</h2>
      <p className="hint">
        会话缓存在本地（savedAt: {state.savedAt ?? "-"}）。清空缓存只删除本地快照，不影响业务数据。
      </p>

      <div className="toolbar">
        <button onClick={() => void revalidate()} disabled={state.revalidating}>
          {state.revalidating ? "校验中…" : "重新校验选择集"}
        </button>
        <button className="danger" onClick={clearCache}>
          清空会话缓存
        </button>
      </div>

      <h3>已选记录（{state.selectedIds.length}）</h3>
      {state.selectedIds.length === 0 ? (
        <p className="hint">暂无已选记录，请回到列表页勾选。</p>
      ) : (
        <ul className="chips">
          {state.selectedIds.map((id) => (
            <li key={id}>
              {id} · {state.recordCache[id]?.title ?? "（详情待校验）"}
            </li>
          ))}
        </ul>
      )}

      <h3>失效清单（{state.invalid.length}）</h3>
      {state.invalid.length === 0 ? (
        <p className="hint">无失效记录。</p>
      ) : (
        <table>
          <thead>
            <tr><th>记录 ID</th><th>原因</th><th>检测时间</th><th></th></tr>
          </thead>
          <tbody>
            {state.invalid.map((entry) => (
              <tr key={entry.recordId} className="invalid">
                <td>{entry.recordId}</td>
                <td>{entry.reason}</td>
                <td>{new Date(entry.detectedAt).toLocaleString()}</td>
                <td>
                  <button onClick={() => dismissInvalid(entry.recordId)}>移出清单</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <h3>未提交动作（{state.actions.filter((a) => !a.submitted).length}）</h3>
      {state.actions.map((action) => {
        const preview = state.previews.find((p) => p.actionId === action.id);
        return (
          <div key={action.id} className="action-card">
            <header>
              <strong>{action.label}</strong>
              <span className={action.submitted ? "tag done" : "tag"}>
                {action.submitted ? "已提交" : "未提交"}
              </span>
            </header>
            <div className="toolbar">
              <button onClick={() => void runPreview(action.id)} disabled={action.submitted}>
                预演
              </button>
              <button onClick={() => void submitAction(action.id)} disabled={action.submitted}>
                提交
              </button>
              <button onClick={() => removeAction(action.id)}>移除</button>
            </div>
            {preview && (
              <table>
                <thead>
                  <tr><th>记录</th><th>动作</th><th>变更前</th><th>变更后</th><th>结果</th></tr>
                </thead>
                <tbody>
                  {preview.entries.map((entry) => (
                    <tr key={entry.recordId} className={entry.ok ? "" : "invalid"}>
                      <td>{entry.recordId} {entry.recordTitle}</td>
                      <td>{entry.actionLabel}</td>
                      <td>{entry.before}</td>
                      <td>{entry.after}</td>
                      <td>{entry.ok ? "✓ 可应用" : `✗ ${entry.message}`}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        );
      })}
    </section>
  );
}
