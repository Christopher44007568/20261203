import { useEffect, useState } from "react";
import { CLIENT_VERSION } from "./pwa/updater";
import { setEditing } from "./pwa/editing";
import { useAppUpdate } from "./pwa/useAppUpdate";
import { UpdatePrompt } from "./components/UpdatePrompt";

export default function App() {
  const update = useAppUpdate();
  const [draft, setDraft] = useState("");
  const [saved, setSaved] = useState("");

  const dirty = draft !== saved;

  // 未保存的编辑内容会阻止更新流程强制刷新页面
  useEffect(() => {
    setEditing(dirty);
    return () => setEditing(false);
  }, [dirty]);

  return (
    <main className="page">
      <header className="page__header">
        <h1>离线应用</h1>
        <p className="page__version">
          当前版本：<code>{CLIENT_VERSION}</code>
        </p>
      </header>

      <section className="editor">
        <h2>内容编辑</h2>
        <textarea
          value={draft}
          placeholder="在此输入内容，未保存时更新不会强制刷新页面…"
          onChange={(event) => setDraft(event.target.value)}
          rows={6}
        />
        <div className="editor__footer">
          <span className={dirty ? "dirty" : "clean"}>
            {dirty ? "● 有未保存的修改" : "已保存"}
          </span>
          <button
            type="button"
            className="btn btn--primary"
            disabled={!dirty}
            onClick={() => setSaved(draft)}
          >
            保存
          </button>
        </div>
      </section>

      <UpdatePrompt update={update} />
    </main>
  );
}
