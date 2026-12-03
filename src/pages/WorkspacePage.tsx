import { useState } from "react";
import { ArrowRight, Check, CircleAlert, FileText, ShieldCheck, WandSparkles } from "lucide-react";
import { NavButton } from "../components/NavButton";
import { useNavigationTimeline } from "../navigation/TimelineContext";

const initialDraft =
  "Atlas 2.0 将把分散的创作流程放到同一个画布上。我们重新设计了素材、版本与协作的入口，让团队更快抵达一致的下一步。";

export function WorkspacePage() {
  const { demoState, updateDemoState } = useNavigationTimeline();
  const [draft, setDraft] = useState(initialDraft);
  const [justSaved, setJustSaved] = useState(false);

  const handleDraft = (value: string) => {
    setDraft(value);
    setJustSaved(false);
    if (!demoState.isDirty) updateDemoState({ isDirty: true });
  };

  const saveDraft = () => {
    updateDemoState({ isDirty: false });
    setJustSaved(true);
  };

  return (
    <div className="page workspace-page">
      <header className="page-topline">
        <p className="eyebrow">
          <span className="eyebrow-dot" />
          LUMEN / 工作区
        </p>
        <span className={`dirty-status ${demoState.isDirty ? "is-dirty" : "is-clean"}`}>
          {demoState.isDirty ? <CircleAlert size={14} /> : <Check size={14} />}
          {demoState.isDirty ? "有未保存更改" : "所有更改已保存"}
        </span>
      </header>

      <div className="workspace-heading">
        <div>
          <h1 id="workspace-title" tabIndex={-1}>
            工作区<span>.</span>
          </h1>
          <p>塑造 Atlas 的发布叙事，所有改动都会实时纳入导航守卫。</p>
        </div>
        <div className="workspace-avatars" aria-label="协作者">
          <span>林</span>
          <span>周</span>
          <span>+2</span>
        </div>
      </div>

      <div className="editor-card">
        <div className="editor-toolbar">
          <div>
            <FileText size={16} />
            <span>Atlas / 发布说明草稿</span>
          </div>
          <div className="editor-mode">
            <WandSparkles size={14} />
            智能排版
          </div>
        </div>
        <label className="draft-label" htmlFor="draft-content">
          开篇段落
        </label>
        <textarea
          id="draft-content"
          value={draft}
          onChange={(event) => handleDraft(event.target.value)}
          spellCheck={false}
        />
        <div className="editor-footer">
          <span>{draft.length} 字 · 云端草稿</span>
          <div>
            <span className={`save-note ${justSaved ? "visible" : ""}`}>已保存</span>
            <button type="button" className="secondary-button" onClick={saveDraft}>
              <Check size={15} />
              保存草稿
            </button>
          </div>
        </div>
      </div>

      <section className="guard-demo-card">
        <div className="guard-demo-icon">
          <ShieldCheck size={22} />
        </div>
        <div className="guard-demo-copy">
          <p className="mini-label">离开守卫 · dirty-state</p>
          <h3>带着草稿直接离开，会发生什么？</h3>
          <p>
            当前草稿处于未保存状态。尝试进入洞察时，导航会先停留在守卫节点，方便你在时间线中检查原因。
          </p>
        </div>
        <NavButton
          to="/insights"
          fromLabel="工作区"
          reason="未保存草稿时尝试前往洞察"
          className="outline-arrow-button"
        >
          尝试前往洞察
          <ArrowRight size={16} />
        </NavButton>
      </section>
    </div>
  );
}
