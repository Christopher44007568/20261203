import { useEffect, useMemo } from "react";
import { ArrowUpRight, FileText, Leaf } from "lucide-react";
import {
  createPagePlans,
  profiles,
  reportMetrics,
  rowsByKind,
} from "../data";
import type { PageKind, PagePlan, PrintSettings } from "../types";
import { ClippedText } from "./ClippedText";
import { StatusPill } from "./StatusPill";

type PrintVariant = "inline" | "preview" | "native";

interface PrintDocumentProps {
  kind: PageKind;
  settings: PrintSettings;
  variant?: PrintVariant;
}

function moneyValue(value: string) {
  return Number(value.replace(/[^\d.-]/g, "")) || 0;
}

function usePageRule(pageSize: PrintSettings["pageSize"]) {
  useEffect(() => {
    const id = "folio-page-rule";
    let style = document.getElementById(id) as HTMLStyleElement | null;
    if (!style) {
      style = document.createElement("style");
      style.id = id;
      document.head.appendChild(style);
    }
    style.textContent = `@page { size: ${pageSize} portrait; margin: 0; }`;
  }, [pageSize]);
}

function DocumentMark({ kind }: { kind: PageKind }) {
  return (
    <div className="document-mark">
      <span className={`brand-glyph glyph-${kind}`}>
        {kind === "report" ? <Leaf size={13} /> : <FileText size={13} />}
      </span>
      <span>
        <strong>FOLIO</strong>
        <small>OFFICE ARCHIVE</small>
      </span>
    </div>
  );
}

function PageFooter({
  kind,
  plan,
}: {
  kind: PageKind;
  plan: PagePlan;
}) {
  return (
    <footer className="document-footer">
      <span>
        {kind === "report"
          ? "内部资料 · 请勿外传"
          : "Folio 文档系统 · 自动生成"}
      </span>
      <span>
        {String(plan.index + 1).padStart(2, "0")} /{" "}
        {String(plan.totalPages).padStart(2, "0")}
      </span>
    </footer>
  );
}

function InvoicePage({
  plan,
  settings,
}: {
  plan: PagePlan;
  settings: PrintSettings;
}) {
  const profile = profiles.invoice;
  const allRows = rowsByKind.invoice;
  const total = allRows.reduce((sum, row) => sum + moneyValue(row.value), 0);
  const showHeader = !plan.continuation || settings.repeatHeaders;

  return (
    <div className="invoice-page-content">
      <div className="document-topline">
        <DocumentMark kind="invoice" />
        <div className="document-number">
          <span>INVOICE</span>
          <strong>{profile.documentNumber}</strong>
        </div>
      </div>

      {plan.index === 0 ? (
        <>
          <section className="invoice-hero">
            <div>
              <p className="doc-eyebrow">采购结算 · 2026 / Q3</p>
              <h1>{profile.documentTitle}</h1>
              <p className="doc-intro">
                以下明细经采购与财务团队核对，付款期限为开票后 30 日。
              </p>
            </div>
            <div className="invoice-total-card">
              <span>本期合计</span>
              <strong>¥{total.toLocaleString("zh-CN")}</strong>
              <small>{allRows.length} 项采购内容</small>
            </div>
          </section>

          <section className="billing-grid">
            <div>
              <span className="block-label">账单接收方</span>
              <strong>青屿设计事务所</strong>
              <p>上海市徐汇区安福路 288 号 6F</p>
              <p>财务联系人 · 唐棠</p>
            </div>
            <div className="billing-meta">
              <span>
                <small>开票日期</small>
                2026.10.14
              </span>
              <span>
                <small>付款期限</small>
                2026.11.13
              </span>
              <span>
                <small>结算方式</small>
                对公转账
              </span>
            </div>
          </section>
        </>
      ) : (
        <section className="continuation-heading">
          <div>
            <p className="doc-eyebrow">明细续页 · {profile.documentNumber}</p>
            <h2>采购商品与数量</h2>
          </div>
          <span>第 {plan.index + 1} 页</span>
        </section>
      )}

      <div className={`line-table-shell ${showHeader ? "" : "header-muted"}`}>
        <table className="line-table">
          {showHeader && (
            <thead>
              <tr>
                <th className="line-number">#</th>
                {profile.columns.map((column) => (
                  <th key={column}>{column}</th>
                ))}
                <th className="row-action-column" data-print-hide="invoice">
                  <span className="sr-only">操作</span>
                </th>
              </tr>
            </thead>
          )}
          <tbody>
            {plan.rows.map((row, index) => (
              <tr key={row.id}>
                <td className="line-number">
                  {row.id.split("-").pop()?.padStart(2, "0")}
                </td>
                <td className="primary-cell">
                  <ClippedText
                    text={row.title}
                    markClipping={settings.showClipped}
                  >
                    {row.title}
                  </ClippedText>
                </td>
                <td className="mono-cell">{row.secondary}</td>
                <td>{row.tertiary}</td>
                <td className="amount-cell">{row.value}</td>
                <td className="row-action-column" data-print-hide="invoice">
                  <button
                    type="button"
                    className="row-menu"
                    aria-label={`编辑 ${row.title}`}
                  >
                    ···
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {plan.index === plan.totalPages - 1 && (
        <div className="invoice-summary">
          <div className="payment-note">
            <span className="block-label">付款说明</span>
            <p>
              请在付款期限前完成转账，并在附言中注明{" "}
              <strong>{profile.documentNumber}</strong>。如需开具增值税专用发票，
              请联系财务协调人。
            </p>
          </div>
          <div className="totals-block">
            <span>
              <small>小计</small>¥{total.toLocaleString("zh-CN")}
            </span>
            <span>
              <small>税额（6%）</small>¥
              {Math.round(total * 0.06).toLocaleString("zh-CN")}
            </span>
            <span className="grand-total">
              <small>应付总额</small>¥
              {Math.round(total * 1.06).toLocaleString("zh-CN")}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

function InventoryPage({
  plan,
  settings,
}: {
  plan: PagePlan;
  settings: PrintSettings;
}) {
  const profile = profiles.inventory;
  const allRows = rowsByKind.inventory;
  const showHeader = !plan.continuation || settings.repeatHeaders;
  const inUse = allRows.filter((row) => row.value === "在用").length;
  const pending = allRows.filter((row) => row.value === "待盘点").length;

  return (
    <div className="inventory-page-content">
      <div className="document-topline">
        <DocumentMark kind="inventory" />
        <div className="document-number">
          <span>ASSET REGISTER</span>
          <strong>{profile.documentNumber}</strong>
        </div>
      </div>

      {plan.index === 0 ? (
        <section className="inventory-hero">
          <div>
            <p className="doc-eyebrow">2026 年度盘点 · 设计部</p>
            <h1>{profile.documentTitle}</h1>
            <p className="doc-intro">
              覆盖上海办公室 4 个协作区域，盘点基准日为 2026 年 10 月 12 日。
            </p>
          </div>
          <div className="inventory-stats">
            <span>
              <strong>{allRows.length}</strong>
              <small>登记设备</small>
            </span>
            <span>
              <strong>{inUse}</strong>
              <small>正常在用</small>
            </span>
            <span className="warning">
              <strong>{pending}</strong>
              <small>待盘点</small>
            </span>
          </div>
        </section>
      ) : (
        <section className="continuation-heading">
          <div>
            <p className="doc-eyebrow">资产清单续页 · {profile.documentNumber}</p>
            <h2>设备与责任人</h2>
          </div>
          <span>第 {plan.index + 1} 页</span>
        </section>
      )}

      <div
        className={`line-table-shell inventory-table ${
          showHeader ? "" : "header-muted"
        }`}
      >
        <table className="line-table">
          {showHeader && (
            <thead>
              <tr>
                <th className="line-number">#</th>
                {profile.columns.map((column) => (
                  <th key={column}>{column}</th>
                ))}
                <th className="row-action-column" data-print-hide="inventory">
                  <span className="sr-only">操作</span>
                </th>
              </tr>
            </thead>
          )}
          <tbody>
            {plan.rows.map((row) => (
              <tr key={row.id}>
                <td className="line-number">
                  {row.id.split("-").pop()?.padStart(2, "0")}
                </td>
                <td className="primary-cell">
                  <ClippedText
                    text={row.title}
                    markClipping={settings.showClipped}
                  >
                    {row.title}
                  </ClippedText>
                </td>
                <td className="mono-cell">{row.secondary}</td>
                <td>
                  <ClippedText
                    text={row.tertiary}
                    markClipping={settings.showClipped}
                  >
                    {row.tertiary}
                  </ClippedText>
                </td>
                <td>
                  <StatusPill label={row.value} />
                </td>
                <td className="row-action-column" data-print-hide="inventory">
                  <button
                    type="button"
                    className="row-menu"
                    aria-label={`管理 ${row.title}`}
                  >
                    ···
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="inventory-note">
        <span>
          <i className="legend-dot success" />
          盘点结果将在部门负责人确认后归档
        </span>
        <span>最近同步 · 2026.10.14 09:42</span>
      </div>
    </div>
  );
}

function ReportPage({ settings }: { settings: PrintSettings }) {
  const profile = profiles.report;

  return (
    <div className="report-page-content">
      <div className="document-topline">
        <DocumentMark kind="report" />
        <div className="document-number">
          <span>RESEARCH NOTE</span>
          <strong>{profile.documentNumber}</strong>
        </div>
      </div>

      <section className="report-hero">
        <p className="doc-eyebrow">空间策略 · 年度观察</p>
        <h1>{profile.documentTitle}</h1>
        <p className="report-abstract">
          团队协作密度持续上升，灵活工位与专注空间的需求正在重新分配。
          本报告基于门禁、预订与工位传感器数据，提出下一阶段的面积优化建议。
        </p>
        <div className="report-byline">
          <span>Folio Research</span>
          <span>2026.10.14</span>
          <span>12 分钟阅读</span>
        </div>
      </section>

      <section className="metric-grid">
        {reportMetrics.map((metric) => (
          <div className="metric-card" key={metric.label}>
            <span>{metric.label}</span>
            <strong>{metric.value}</strong>
            <small>{metric.delta} 较上期</small>
          </div>
        ))}
      </section>

      <section className="report-section">
        <div className="section-heading">
          <span>01</span>
          <h2>空间效率正在从“座位”转向“时段”</h2>
        </div>
        <div className="report-columns">
          <p>
            过去三个季度中，固定工位的日均占用时间下降 9.8%，而 4–8 人协作空间
            的预订时长上升 24%。这意味着面积本身并非唯一瓶颈，空间组合与使用时段
            才是影响体验的关键。
          </p>
          <p>
            周二至周四 13:00–16:00 是会议空间最紧张的时段，平均等待时间为 18 分钟。
            我们建议将北侧两间低使用率电话亭改造为可容纳 4 人的快速讨论室。
          </p>
        </div>
      </section>

      <section className="chart-card">
        <div className="chart-heading">
          <div>
            <span className="block-label">季度空间利用率</span>
            <strong>协作区使用密度</strong>
          </div>
          <span className="chart-legend">
            <i />
            工位
            <i className="accent" />
            会议空间
          </span>
        </div>
        <div className="bar-chart" aria-label="季度空间利用率柱状图">
          {[64, 72, 68, 83, 77, 88, 81, 92, 85, 78, 86, 94].map(
            (height, index) => (
              <span
                key={index}
                className={index % 2 === 1 ? "chart-bar accent" : "chart-bar"}
                style={{ height: `${height}%` }}
              />
            ),
          )}
        </div>
        <div className="chart-axis">
          <span>Q1</span>
          <span>Q2</span>
          <span>Q3</span>
          <span>Q4</span>
        </div>
      </section>

      <section
        className={`report-excerpt ${
          settings.showClipped ? "clip-target" : ""
        }`}
        data-clipped={settings.showClipped ? "true" : undefined}
      >
        <div className="section-heading">
          <span>02</span>
          <h2>下一阶段建议</h2>
        </div>
        <p>
          我们建议将 17 个长期空置工位调整为共享协作区，并在东侧靠窗区域增加
          6 个专注舱。该调整预计可释放 86㎡ 的弹性面积，同时将高峰时段的会议
          等待时间降低至 9 分钟以内。实施顺序应优先考虑照明、电源与声学改造，
          再逐步迁移家具与设备。后续仍需结合季度盘点结果校准面积分配，并持续
          观察团队增长与混合办公政策变化带来的影响。
        </p>
        {settings.showClipped && (
          <span className="section-clip-note">
            内容高度受限，打印时可能被截断
          </span>
        )}
      </section>

      <section className="references">
        <span className="block-label">引用与数据来源</span>
        <ol>
          <li>
            <a
              href="https://folio.example.com/research/2026-space-utilization"
              onClick={(event) => event.preventDefault()}
            >
              <span>2026 空间使用季度报告</span>
              {settings.expandLinks && (
                <small className="expanded-url">
                  https://folio.example.com/research/2026-space-utilization
                </small>
              )}
              <ArrowUpRight size={11} />
            </a>
          </li>
          <li>
            <a
              href="https://folio.example.com/datasets/occupancy-q3"
              onClick={(event) => event.preventDefault()}
            >
              <span>门禁与预订匿名数据集 · Q3</span>
              {settings.expandLinks && (
                <small className="expanded-url">
                  https://folio.example.com/datasets/occupancy-q3
                </small>
              )}
              <ArrowUpRight size={11} />
            </a>
          </li>
        </ol>
        <span className={`link-mode ${settings.expandLinks ? "on" : ""}`}>
          {settings.expandLinks ? "完整链接将在打印时展开" : "打印时仅保留链接文本"}
        </span>
      </section>
    </div>
  );
}

export function PrintDocument({
  kind,
  settings,
  variant = "inline",
}: PrintDocumentProps) {
  usePageRule(settings.pageSize);
  const pages = useMemo(
    () => createPagePlans(kind, settings),
    [kind, settings],
  );
  const profile = profiles[kind];

  return (
    <div
      className={`print-document variant-${variant} page-${settings.pageSize.toLowerCase()} density-${settings.density} ${
        settings.avoidOrphans ? "avoid-orphans" : ""
      }`}
      data-page-kind={kind}
    >
      {pages.map((plan) => (
        <article
          className={`print-page ${plan.continuation ? "is-continuation" : ""}`}
          key={`${kind}-${plan.index}`}
          aria-label={`${profile.label}第 ${plan.index + 1} 页，共 ${plan.totalPages} 页`}
        >
          <span className="screen-page-label">
            {String(plan.index + 1).padStart(2, "0")} /{" "}
            {String(plan.totalPages).padStart(2, "0")}
          </span>
          {kind === "invoice" && (
            <InvoicePage plan={plan} settings={settings} />
          )}
          {kind === "inventory" && (
            <InventoryPage plan={plan} settings={settings} />
          )}
          {kind === "report" && <ReportPage settings={settings} />}
          <PageFooter kind={kind} plan={plan} />
        </article>
      ))}
    </div>
  );
}
