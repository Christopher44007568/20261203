import { useEffect, useState } from "react";
import { createRecordOnServer, deleteRecordOnServer, fetchRecords } from "../api/mockServer";
import { useBatchSession } from "../session/BatchSessionContext";
import type { RecordItem } from "../types";

export function RecordsPage() {
  const { state, toggleSelect, setSelection, addAction } = useBatchSession();
  const [records, setRecords] = useState<RecordItem[]>([]);
  const [priority, setPriority] = useState<RecordItem["priority"]>("high");

  const reload = () => void fetchRecords().then(setRecords);
  useEffect(reload, []);

  const pageIds = records.map((r) => r.id);
  const allChecked = pageIds.length > 0 && pageIds.every((id) => state.selectedIds.includes(id));

  return (
    <section>
      <h2>记录列表</h2>
      <p className="hint">
        勾选记录后加入批量动作。切换路由或刷新页面后，选择集会按记录 ID 恢复。
      </p>

      <div className="toolbar">
        <button onClick={() => addAction({ type: "close", label: "批量关闭" })}>
          + 批量关闭
        </button>
        <button onClick={() => addAction({ type: "reopen", label: "批量重开" })}>
          + 批量重开
        </button>
        <select value={priority} onChange={(e) => setPriority(e.target.value as RecordItem["priority"])}>
          <option value="low">低</option>
          <option value="medium">中</option>
          <option value="high">高</option>
        </select>
        <button
          onClick={() =>
            addAction({ type: "setPriority", label: `设为优先级·${priority}`, payload: { priority } })
          }
        >
          + 设置优先级
        </button>
        <button onClick={reload}>刷新列表</button>
        <button
          onClick={async () => {
            await createRecordOnServer("");
            reload();
          }}
        >
          新增记录
        </button>
      </div>

      <table>
        <thead>
          <tr>
            <th>
              <input
                type="checkbox"
                checked={allChecked}
                onChange={() => setSelection(allChecked ? [] : pageIds)}
              />
            </th>
            <th>ID</th>
            <th>标题</th>
            <th>负责人</th>
            <th>状态</th>
            <th>优先级</th>
            <th>模拟外部删除</th>
          </tr>
        </thead>
        <tbody>
          {records.map((rec) => (
            <tr key={rec.id} className={state.selectedIds.includes(rec.id) ? "selected" : ""}>
              <td>
                <input
                  type="checkbox"
                  checked={state.selectedIds.includes(rec.id)}
                  onChange={() => toggleSelect(rec.id)}
                />
              </td>
              <td>{rec.id}</td>
              <td>{rec.title}</td>
              <td>{rec.owner}</td>
              <td>{rec.status}</td>
              <td>{rec.priority}</td>
              <td>
                <button
                  onClick={async () => {
                    await deleteRecordOnServer(rec.id);
                    reload();
                  }}
                >
                  删除
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
