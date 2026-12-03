import { icon, wordmark } from "./icons";
import { escapeHtml } from "./format";
import type { WizardModel, WizardView } from "./model";

function activeStep(view: WizardView): number {
  if (view === "overview" || view === "empty") return 0;
  if (view === "migrating") return 1;
  return 2;
}

function stepClass(view: WizardView, step: number): string {
  const active = activeStep(view);
  if (view === "success" || view === "latest") {
    return step <= active ? "step is-complete" : "step";
  }
  if (step === active) return "step is-active";
  if (step < active) return "step is-complete";
  return "step";
}

function stepDot(view: WizardView, step: number): string {
  if (view !== "success" && view !== "latest" && view !== "migrating") {
    return `<span class="step-dot">${String(step + 1).padStart(2, "0")}</span>`;
  }
  if (stepClass(view, step).includes("is-complete")) {
    return `<span class="step-dot">${icon("check", 14)}</span>`;
  }
  return `<span class="step-dot">${String(step + 1).padStart(2, "0")}</span>`;
}

export function renderStepRail(view: WizardView): string {
  const steps = ["检查范围", "执行升级", "完成"];
  return `
    <div class="step-rail" aria-label="升级步骤">
      ${steps
        .map(
          (label, index) => `
            <div class="${stepClass(view, index)}">
              ${stepDot(view, index)}
              <span class="step-label">${label}</span>
            </div>
            ${index < steps.length - 1 ? `<span class="step-line ${stepClass(view, index).includes("is-complete") ? "is-complete" : ""}"></span>` : ""}
          `,
        )
        .join("")}
    </div>
  `;
}

export function renderHeader(model: WizardModel): string {
  const version =
    model.snapshot.phase === "current"
      ? "2.0"
      : model.snapshot.phase === "legacy"
        ? "1.4"
        : "—";
  return `
    <header class="site-header">
      <div class="header-inner">
        <a class="brand" href="#" aria-label="Lattice 首页">
          <span class="brand-symbol">${wordmark()}</span>
          <span class="brand-name">Lattice</span>
        </a>
        <nav class="top-nav" aria-label="主导航">
          <a href="#">工作区</a>
          <a href="#" class="is-current" aria-current="page">设置</a>
        </nav>
        <div class="header-actions">
          <span class="save-state"><span class="save-dot"></span>已保存在本机</span>
          <span class="version-chip">结构 v${version}</span>
          <button class="avatar" type="button" aria-label="账户：林澈">林</button>
        </div>
      </div>
    </header>
  `;
}

export function renderPageHeading(model: WizardModel): string {
  const phaseLabel =
    model.snapshot.phase === "current"
      ? "当前结构 2.0"
      : model.snapshot.phase === "legacy"
        ? "当前结构 1.4"
        : "未发现本地数据";
  return `
    <div class="page-heading">
      <div class="heading-copy">
        <div class="breadcrumb"><span>设置</span>${icon("chevron", 13)}<span>本地数据</span></div>
        <h1>本地数据升级</h1>
        <p>把工作区安全迁移到新的数据结构。升级前可检查范围，完成后随时恢复旧结构。</p>
      </div>
      <div class="heading-meta">
        <span class="local-only">${icon("lock", 15)} 仅保存在这台设备</span>
        <span class="phase-chip">${phaseLabel}</span>
      </div>
    </div>
  `;
}

export function renderFeedback(model: WizardModel): string {
  let html = "";
  if (model.error) {
    html += `
      <div class="notice notice-error" role="alert">
        <span class="notice-icon">${icon("warning", 18)}</span>
        <div><strong>操作未完成</strong><span>${escapeHtml(model.error)}</span></div>
      </div>
    `;
  }
  if (model.interrupted) {
    html += `
      <div class="notice notice-warning" role="status">
        <span class="notice-icon">${icon("shield", 18)}</span>
        <div><strong>上次升级已安全中止</strong><span>未提交的半成品已清理，旧数据仍可完整读取。</span></div>
      </div>
    `;
  }
  if (model.toast) {
    html += `
      <div class="notice notice-success" role="status">
        <span class="notice-icon">${icon("check", 18)}</span>
        <div><strong>${escapeHtml(model.toast)}</strong></div>
      </div>
    `;
  }
  return html;
}

export function renderFooter(model: WizardModel): string {
  return `
    <footer class="page-footer">
      <span>${icon("lock", 13)} 数据只在浏览器本地处理，不会上传</span>
      <span class="footer-divider"></span>
      <span>Lattice Desktop · ${model.snapshot.phase === "current" ? "结构 v2.0" : model.snapshot.phase === "legacy" ? "结构 v1.4" : "未初始化"}</span>
    </footer>
  `;
}

export function renderShell(
  model: WizardModel,
  wizardContent: string,
  asideContent: string,
): string {
  return `
    <div class="app-surface">
      ${renderHeader(model)}
      <main class="page">
        ${renderPageHeading(model)}
        ${renderFeedback(model)}
        <div class="content-grid">
          <section class="wizard-card" aria-label="本地数据升级向导">
            ${renderStepRail(model.view)}
            <div class="wizard-body">${wizardContent}</div>
          </section>
          <aside class="side-column" aria-label="迁移信息">${asideContent}</aside>
        </div>
        ${renderFooter(model)}
      </main>
    </div>
  `;
}
