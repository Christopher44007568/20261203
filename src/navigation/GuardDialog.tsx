import { ArrowRight, Ban, ShieldAlert, ShieldCheck } from "lucide-react";
import { useEffect } from "react";
import { useNavigationTimeline } from "./TimelineContext";

export function GuardDialog() {
  const { pendingGuard, resolvePendingGuard } = useNavigationTimeline();

  useEffect(() => {
    if (!pendingGuard) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") resolvePendingGuard(false);
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [pendingGuard, resolvePendingGuard]);

  if (!pendingGuard) return null;

  return (
    <div className="dialog-backdrop" role="presentation" onMouseDown={() => resolvePendingGuard(false)}>
      <section
        className="guard-dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="guard-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="guard-dialog-top">
          <span className="guard-dialog-icon">
            <ShieldAlert size={25} />
          </span>
          <span className="guard-dialog-code">GUARD / BLOCKED</span>
          <button
            type="button"
            className="dialog-close"
            onClick={() => resolvePendingGuard(false)}
            aria-label="关闭"
          >
            ×
          </button>
        </div>
        <h2 id="guard-title">先处理未保存的更改</h2>
        <p className="guard-dialog-lede">
          这次导航在守卫节点被拦截，路由没有切换。时间线中已写入一条取消记录。
        </p>

        <div className="guard-route">
          <div>
            <span>停留</span>
            <strong>{pendingGuard.fromLabel}</strong>
          </div>
          <ArrowRight size={18} />
          <div>
            <span>目标</span>
            <strong>{pendingGuard.toLabel}</strong>
          </div>
        </div>

        <div className="guard-checks">
          <span>
            <Ban size={14} /> 事务已暂停
          </span>
          <span>
            <ShieldCheck size={14} /> 取消事件已关联 /workspace
          </span>
        </div>

        <div className="dialog-actions">
          <button type="button" className="dialog-secondary" onClick={() => resolvePendingGuard(false)}>
            留下处理
          </button>
          <button type="button" className="dialog-primary" onClick={() => resolvePendingGuard(true)}>
            放弃草稿并前往
            <ArrowRight size={16} />
          </button>
        </div>
        <p className="guard-footnote">再次前往会生成独立导航记录，可与刚才的拦截结果对比。</p>
      </section>
    </div>
  );
}
