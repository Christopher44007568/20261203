import { useEffect, useMemo, useRef } from "react";
import { createPortal } from "react-dom";
import {
  AlertTriangle,
  Check,
  Link2,
  Printer,
  Repeat2,
  X,
} from "lucide-react";
import { createPagePlans, profiles, rowsByKind } from "../data";
import type { PageKind, PrintSettings } from "../types";
import { PrintDocument } from "./PrintDocument";

interface PreviewModalProps {
  kind: PageKind;
  settings: PrintSettings;
  onClose: () => void;
  onPrint: () => void;
}

export function PreviewModal({
  kind,
  settings,
  onClose,
  onPrint,
}: PreviewModalProps) {
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const pages = useMemo(
    () => createPagePlans(kind, settings),
    [kind, settings],
  );
  const profile = profiles[kind];
  const clippedCount = rowsByKind[kind].filter((row) => row.clipped).length;

  useEffect(() => {
    closeButtonRef.current?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const jumpToPage = (index: number) => {
    const pages = document.querySelectorAll<HTMLElement>(
      ".preview-pages .print-page",
    );
    pages[index]?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return createPortal(
    <div className="preview-overlay" role="presentation">
      <section
        className="preview-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="preview-title"
      >
        <header className="preview-toolbar" data-print-hide>
          <div className="preview-title-group">
            <span className="preview-icon">
              <Printer size={17} />
            </span>
            <div>
              <h2 id="preview-title">打印预览</h2>
              <p>
                {profile.label} · {settings.pageSize} · {pages.length} 页
              </p>
            </div>
          </div>

          <span className="consistency-badge">
            <Check size={13} />
            预览与导出分页一致
          </span>

          <div className="preview-actions">
            <button
              ref={closeButtonRef}
              type="button"
              className="button button-quiet"
              onClick={onClose}
            >
              <X size={15} />
              取消
            </button>
            <button type="button" className="button button-ink" onClick={onPrint}>
              <Printer size={15} />
              打印 / 导出
            </button>
          </div>
        </header>

        <div className="preview-body">
          <aside className="preview-rail">
            <div className="rail-heading">
              <span>页面</span>
              <strong>{pages.length}</strong>
            </div>
            <div className="page-thumbnails">
              {pages.map((page) => (
                <button
                  type="button"
                  className={`page-thumbnail ${
                    page.index === 0 ? "active" : ""
                  }`}
                  key={page.index}
                  onClick={() => jumpToPage(page.index)}
                  aria-label={`跳转到第 ${page.index + 1} 页`}
                >
                  <span className="thumb-paper">
                    <i />
                    <i />
                    <i className="short" />
                    <i className="table" />
                    <i className="table" />
                    <i className="table" />
                  </span>
                  <span>
                    第 {page.index + 1} 页
                    {page.continuation && settings.repeatHeaders && (
                      <small>表头重复</small>
                    )}
                    {!page.continuation && (
                      <small>文档首页</small>
                    )}
                  </span>
                </button>
              ))}
            </div>

            <div className="preview-rule-list">
              <span className="rail-heading">生效规则</span>
              <div>
                <Repeat2 size={13} />
                重复表头
                <b>{settings.repeatHeaders ? "开" : "关"}</b>
              </div>
              <div>
                <Link2 size={13} />
                链接展开
                <b>{settings.expandLinks ? "开" : "关"}</b>
              </div>
              <div>
                <AlertTriangle size={13} />
                截断标记
                <b>{settings.showClipped ? `${clippedCount} 处` : "关"}</b>
              </div>
            </div>

            <div className="preview-restore-note">
              <span>取消预览</span>
              <p>屏幕样式、滚动位置和焦点将恢复到打开前。</p>
            </div>
          </aside>

          <main className="preview-pages" data-scroll-preserve>
            <div className="preview-document-wrap">
              <PrintDocument
                kind={kind}
                settings={settings}
                variant="preview"
              />
            </div>
          </main>
        </div>
      </section>
    </div>,
    document.body,
  );
}
