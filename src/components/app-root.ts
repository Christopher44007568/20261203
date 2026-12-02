import { LitElement, html, type TemplateResult } from "lit";
import { appStyles } from "./app-styles.js";
import { createMatrixModel } from "../grid/dataset.js";
import { buildTsvPreview } from "../grid/tsv.js";
import {
  DEFAULT_ROWS,
  DEFAULT_TOTAL_COLS,
  FIXED_COLUMN_COUNT,
  type MappingCheckReport,
  type MatrixModel,
} from "../grid/types.js";
import { rectCellCount, rectColCount, rectRowCount } from "../grid/selection.js";
import "./matrix-grid.js";
import type {
  CopyResultDetail,
  GridScrollDetail,
  MatrixGrid,
  SelectionChangeDetail,
} from "./matrix-grid.js";

const ROW_PRESETS = [10_000, 50_000, 100_000, 200_000];
const COL_PRESETS = [24, 40, 64];

interface ToastState {
  text: string;
  kind: "ok" | "err" | "";
}

export class AppRoot extends LitElement {
  static override styles = appStyles;

  static override properties = {
    rowsPreset: { type: Number },
    colsPreset: { type: Number },
    model: { type: Object },
    selectionDetail: { type: Object },
    scrollInfo: { type: Object },
    jumpRow: { type: String },
    jumpCol: { type: String },
    toast: { type: Object },
    checking: { type: Boolean },
    checkReport: { type: Object },
    panelOpen: { type: Boolean },
  };

  rowsPreset = DEFAULT_ROWS;
  colsPreset = DEFAULT_TOTAL_COLS;
  model: MatrixModel = createMatrixModel({
    rows: this.rowsPreset,
    metricCount: this.colsPreset - FIXED_COLUMN_COUNT,
  });
  selectionDetail: SelectionChangeDetail | null = null;
  scrollInfo: GridScrollDetail | null = null;
  jumpRow = "";
  jumpCol = "";
  toast: ToastState = { text: "", kind: "" };
  checking = false;
  checkReport: MappingCheckReport | null = null;
  panelOpen = true;

  private toastTimer = 0;

  override connectedCallback(): void {
    super.connectedCallback();
    window.addEventListener("keydown", this.onWindowKeyDown);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    window.removeEventListener("keydown", this.onWindowKeyDown);
    if (this.toastTimer) window.clearTimeout(this.toastTimer);
  }

  private getGrid(): MatrixGrid | null {
    return this.shadowRoot?.querySelector<MatrixGrid>("matrix-grid") ?? null;
  }

  private showToast(text: string, kind: ToastState["kind"] = ""): void {
    this.toast = { text, kind };
    if (this.toastTimer) window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => {
      this.toast = { text: "", kind: "" };
    }, 3200);
  }

  private onSelectionChange = (event: Event): void => {
    this.selectionDetail = (event as CustomEvent<SelectionChangeDetail>).detail;
  };

  private onGridScroll = (event: Event): void => {
    this.scrollInfo = (event as CustomEvent<GridScrollDetail>).detail;
  };

  private onCopyResult = (event: Event): void => {
    const detail = (event as CustomEvent<CopyResultDetail>).detail;
    const rect = this.selectionDetail?.selection?.rect;
    if (detail.ok && rect) {
      this.showToast(
        `已复制规整 TSV：${rectRowCount(rect)} 行 × ${rectColCount(rect)} 列，共 ${rectCellCount(rect).toLocaleString()} 格`,
        "ok",
      );
    } else if (detail.ok) {
      this.showToast("已复制到剪贴板", "ok");
    } else {
      this.showToast("复制失败：浏览器阻止了剪贴板访问，请使用 Ctrl+C 重试", "err");
    }
  };

  private async copySelectionClick(): Promise<void> {
    const grid = this.getGrid();
    if (!grid) return;
    if (!this.selectionDetail?.selection) {
      this.showToast("请先在矩阵中按下并拖拽，选择一个区域", "err");
      return;
    }
    await grid.copySelection();
  }

  private doJump(): void {
    const row = Number.parseInt(this.jumpRow, 10);
    const col = Number.parseInt(this.jumpCol, 10);
    if (!Number.isFinite(row) || !Number.isFinite(col)) {
      this.showToast("请输入有效的行号与列号（1-based 整数）", "err");
      return;
    }
    if (row < 1 || row > this.model.rows || col < 1 || col > this.model.cols) {
      this.showToast(`坐标超出范围：行 1–${this.model.rows.toLocaleString()}，列 1–${this.model.cols}`, "err");
      return;
    }
    this.getGrid()?.jumpTo(row, col);
    this.showToast(`已定位到第 ${row} 行 · 第 ${col} 列`, "ok");
  }

  private onRowsPresetChange = (event: Event): void => {
    this.rowsPreset = Number((event.target as HTMLSelectElement).value);
    this.rebuildModel();
  };

  private onColsPresetChange = (event: Event): void => {
    this.colsPreset = Number((event.target as HTMLSelectElement).value);
    this.rebuildModel();
  };

  private rebuildModel(): void {
    this.model = createMatrixModel({
      rows: this.rowsPreset,
      metricCount: this.colsPreset - FIXED_COLUMN_COUNT,
    });
    this.selectionDetail = null;
    this.checkReport = null;
    this.scrollInfo = null;
  }

  private async runMappingCheck(): Promise<void> {
    const grid = this.getGrid();
    if (!grid || this.checking) return;
    this.checking = true;
    this.checkReport = null;
    try {
      const report = await grid.runMappingCheck();
      this.checkReport = report;
      if (report.passed === report.total) {
        this.showToast(`映射自检通过：${report.passed}/${report.total} 个采样坐标值与坐标完全对应`, "ok");
      } else {
        this.showToast(`自检发现 ${report.total - report.passed} 个不一致坐标`, "err");
      }
    } finally {
      this.checking = false;
    }
  }

  private togglePanel = (): void => {
    this.panelOpen = !this.panelOpen;
  };

  /** 焦点不在网格内时（例如刚点过工具栏按钮），全局 Ctrl+C 仍可复制选区。 */
  private onWindowKeyDown = (event: KeyboardEvent): void => {
    if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "c") return;
    const target = event.target as HTMLElement | null;
    if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) {
      return;
    }
    if (this.selectionDetail?.selection) {
      event.preventDefault();
      void this.getGrid()?.copySelection();
    }
  };

  private onJumpRowInput = (event: Event): void => {
    this.jumpRow = (event.target as HTMLInputElement).value;
  };

  private onJumpColInput = (event: Event): void => {
    this.jumpCol = (event.target as HTMLInputElement).value;
  };

  private onJumpKeyDown = (event: KeyboardEvent): void => {
    if (event.key === "Enter") {
      event.preventDefault();
      this.doJump();
    }
  };

  private previewTsv(): string {
    const rect = this.selectionDetail?.selection?.rect;
    if (!rect) return "";
    return buildTsvPreview(rect, (r, c) => this.model.getText(r, c));
  }

  render(): TemplateResult {
    const detail = this.selectionDetail;
    const active = detail?.active ?? null;
    const selection = detail?.selection ?? null;
    const rect = selection?.rect ?? null;
    const activeMeta = active ? this.model.columns[active.c] : null;
    const rowContext = active ? this.model.getRowContext(active.r) : null;
    const rawValue = active ? this.model.getRaw(active.r, active.c) : null;
    const activeText = active ? this.model.getText(active.r, active.c) : "";
    const scrollTopRow = (this.scrollInfo?.topRow ?? 0) + 1;
    const scrollLeftCol = (this.scrollInfo?.leftCol ?? 1) + 1;

    return html`
      <div class="app">
        <header class="topbar">
          <div class="brand">
            <span class="brand-mark" aria-hidden="true">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2" stroke-linecap="round">
                <rect x="3" y="3" width="18" height="18" rx="2" />
                <path d="M3 9h18M3 15h18M9 3v18M15 3v18" />
              </svg>
            </span>
            <span class="brand-text">
              <span class="brand-title">Lit 多维虚拟矩阵</span>
              <span class="brand-sub">Lit 3 + TypeScript · 双向虚拟化 · 冻结首行首列 · TSV 复制</span>
            </span>
          </div>

          <div class="toolbar-group">
            <label class="field">
              行数
              <select aria-label="矩阵行数" @change=${this.onRowsPresetChange}>
                ${ROW_PRESETS.map(
                  (value) =>
                    html`<option value=${value} ?selected=${this.rowsPreset === value}>
                      ${value.toLocaleString()} 行
                    </option>`,
                )}
              </select>
            </label>
            <label class="field">
              列数
              <select aria-label="矩阵列数" @change=${this.onColsPresetChange}>
                ${COL_PRESETS.map(
                  (value) =>
                    html`<option value=${value} ?selected=${this.colsPreset === value}>${value} 列</option>`,
                )}
              </select>
            </label>
          </div>

          <div class="toolbar-group">
            <label class="field">
              定位
              <input
                class="jump-input"
                type="number"
                min="1"
                aria-label="目标行号（1-based）"
                placeholder="行号"
                .value=${this.jumpRow}
                @input=${this.onJumpRowInput}
                @keydown=${this.onJumpKeyDown}
              />
              <span class="jump-sep">×</span>
              <input
                class="jump-input"
                type="number"
                min="1"
                aria-label="目标列号（1-based）"
                placeholder="列号"
                .value=${this.jumpCol}
                @input=${this.onJumpColInput}
                @keydown=${this.onJumpKeyDown}
              />
            </label>
            <button class="btn" type="button" @click=${this.doJump}>跳转</button>
          </div>

          <span class="toolbar-spacer"></span>

          <div class="toolbar-group">
            <button
              class="btn primary"
              type="button"
              ?disabled=${!selection}
              @click=${this.copySelectionClick}
              title="复制当前选区为规整 TSV（Ctrl/Cmd+C）"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <rect x="9" y="9" width="13" height="13" rx="2" />
                <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
              </svg>
              复制 TSV
            </button>
            <button class="btn" type="button" ?disabled=${this.checking} @click=${this.runMappingCheck}>
              ${this.checking
                ? html`<span class="spinner"></span>自检中`
                : html`<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" /><path d="m9 11 3 3L22 4" /></svg>坐标自检`}
            </button>
            <button
              class="btn ghost ${this.panelOpen ? "active" : ""}"
              type="button"
              @click=${this.togglePanel}
              aria-pressed=${this.panelOpen}
            >
              详情
            </button>
          </div>
        </header>

        <div class="statusbar" aria-live="polite">
          <span class="status-pill">
            视口左上 · 第 <b>${scrollTopRow.toLocaleString()}</b> 行 / 第 <b>${scrollLeftCol}</b> 列
          </span>
          <span class="status-pill">
            ${rect
              ? html`选区 第 <b>${rect.r0 + 1}–${rect.r1 + 1}</b> 行 × 第 <b>${rect.c0 + 1}–${rect.c1 + 1}</b> 列 ·
                <b>${rectCellCount(rect).toLocaleString()}</b> 格`
              : "未选择区域"}
          </span>
          ${this.toast.text ? html`<span class="status-msg ${this.toast.kind}">${this.toast.text}</span>` : null}
          <span class="toolbar-spacer"></span>
          <span class="status-hint">拖拽框选 · 方向键移动 · Shift 扩展 · Ctrl/Cmd+C 复制</span>
        </div>

        <main class="workspace ${this.panelOpen ? "" : "panel-closed"}">
          <div class="grid-host">
            <matrix-grid
              .model=${this.model}
              @selection-change=${this.onSelectionChange}
              @grid-scroll=${this.onGridScroll}
              @copy-result=${this.onCopyResult}
            ></matrix-grid>
          </div>

          <aside class="detail-panel ${this.panelOpen ? "open-mobile" : ""}" ?hidden=${!this.panelOpen} aria-label="单元格详情">
            <div class="panel-head">
              <span class="panel-title">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#2563eb" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <circle cx="11" cy="11" r="7" />
                  <path d="m21 21-4.3-4.3" />
                </svg>
                单元格详情
              </span>
              <button class="btn" type="button" style="height:26px;padding:0 10px" @click=${this.togglePanel}>收起</button>
            </div>

            ${active && activeMeta && rowContext
              ? html`
                  <section class="panel-section">
                    <div class="coord-hero">
                      <span class="coord-main">第 ${active.r + 1} 行 · 第 ${active.c + 1} 列</span>
                      <span class="coord-addr">0-based r=${active.r}, c=${active.c}</span>
                    </div>
                    <div class="cell-value ${activeMeta.kind === "metric" ? "" : "mono"}">
                      ${activeText}${activeMeta.unit ? html` <span style="font-size:12px;color:#94a3b8;font-weight:600">${activeMeta.unit}</span>` : null}
                    </div>
                    <dl class="kv">
                      <dt>字段</dt>
                      <dd>${activeMeta.title}（<code>${activeMeta.key}</code>）</dd>
                      <dt>类型</dt>
                      <dd>${activeMeta.kind === "id" ? "冻结首列 · 实体 ID" : activeMeta.kind === "dimension" ? "维度列" : `指标列${activeMeta.unit ? ` · 单位 ${activeMeta.unit}` : ""}`}</dd>
                      <dt>原始值</dt>
                      <dd>${String(rawValue)}</dd>
                      <dt>实体</dt>
                      <dd>${rowContext.entityId}</dd>
                      <dt>统计月</dt>
                      <dd>${rowContext.date}</dd>
                      <dt>大区</dt>
                      <dd>${rowContext.region}</dd>
                      <dt>产品线</dt>
                      <dd>${rowContext.product}</dd>
                      <dt>渠道</dt>
                      <dd>${rowContext.channel}</dd>
                      <dt>负责人</dt>
                      <dd>${rowContext.owner}</dd>
                    </dl>
                  </section>
                `
              : html`
                  <section class="panel-section">
                    <p class="empty-hint">
                      点击矩阵中的任意单元格，这里会显示它的精确坐标、字段类型、原始值与所在行的多维上下文。
                      按住鼠标拖拽可框选矩形区域，选中后可复制规整 TSV。
                    </p>
                  </section>
                `}

            ${rect
              ? html`
                  <section class="panel-section">
                    <span class="section-title">选区 / TSV 预览（左上角）</span>
                    <dl class="kv">
                      <dt>范围</dt>
                      <dd>第 ${rect.r0 + 1}–${rect.r1 + 1} 行 × 第 ${rect.c0 + 1}–${rect.c1 + 1} 列</dd>
                      <dt>规模</dt>
                      <dd>${rectRowCount(rect).toLocaleString()} 行 × ${rectColCount(rect)} 列 = ${rectCellCount(rect).toLocaleString()} 格</dd>
                    </dl>
                    <pre class="tsv-preview">${this.previewTsv() || "（选区为空）"}</pre>
                    <button class="btn primary" type="button" @click=${this.copySelectionClick}>
                      复制完整选区 TSV
                    </button>
                  </section>
                `
              : null}

            ${this.checkReport
              ? html`
                  <section
                    class="check-report ${this.checkReport.passed === this.checkReport.total ? "pass" : "fail"}"
                  >
                    坐标映射自检：${this.checkReport.passed}/${this.checkReport.total} 个采样坐标回读一致
                    ${this.checkReport.passed === this.checkReport.total
                      ? html`<div>滚动到四角与随机行列组合，DOM 坐标与数据值全部对应。</div>`
                      : html`
                          <ul class="check-failures">
                            ${this.checkReport.results
                              .filter((item) => !item.ok)
                              .slice(0, 6)
                              .map(
                                (item) =>
                                  html`<li>第 ${item.r + 1} 行第 ${item.c + 1} 列：期望「${item.expected}」，实际「${item.actual}」</li>`,
                              )}
                          </ul>
                        `}
                  </section>
                `
              : null}
          </aside>
        </main>
      </div>
    `;
  }
}

customElements.define("app-root", AppRoot);
