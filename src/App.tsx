import { useState, type ReactNode } from "react";
import {
  AlertTriangle,
  ArrowDownToLine,
  BarChart3,
  Bell,
  Boxes,
  Check,
  ChevronDown,
  CircleHelp,
  Eye,
  EyeOff,
  FileText,
  FolderClock,
  LayoutTemplate,
  Link2,
  MoreHorizontal,
  PanelLeft,
  Printer,
  ReceiptText,
  Repeat2,
  Search,
  Settings2,
  Sparkles,
  Users,
} from "lucide-react";
import { createPagePlans, profiles, rowsByKind } from "./data";
import type { PageKind, PrintSettings } from "./types";
import { PrintDocument } from "./components/PrintDocument";
import { PreviewModal } from "./components/PreviewModal";
import { usePrintCoordinator } from "./hooks/usePrintCoordinator";

const defaultSettings: PrintSettings = {
  pageSize: "A4",
  density: "comfortable",
  repeatHeaders: true,
  expandLinks: true,
  showClipped: true,
  avoidOrphans: true,
};

const kindIcons = {
  invoice: ReceiptText,
  inventory: Boxes,
  report: BarChart3,
};

const navItems = [
  { label: "概览", icon: PanelLeft },
  { label: "文档", icon: FileText, active: true },
  { label: "模板", icon: LayoutTemplate },
  { label: "协作成员", icon: Users },
  { label: "打印任务", icon: FolderClock, badge: "2" },
];

function Logo() {
  return (
    <div className="folio-logo">
      <span className="folio-mark">
        <i />
        <i />
      </span>
      <span>
        <strong>Folio</strong>
        <small>DOCUMENT STUDIO</small>
      </span>
    </div>
  );
}

function Sidebar({ kind, onKindChange }: {
  kind: PageKind;
  onKindChange: (kind: PageKind) => void;
}) {
  return (
    <aside className="sidebar" data-print-hide>
      <Logo />

      <button type="button" className="workspace-switcher">
        <span className="workspace-avatar">青</span>
        <span>
          <strong>青屿设计</strong>
          <small>团队空间 · Pro</small>
        </span>
        <ChevronDown size={14} />
      </button>

      <nav className="primary-nav" aria-label="主导航">
        <span className="nav-caption">工作空间</span>
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <button
              type="button"
              key={item.label}
              className={`nav-item ${item.active ? "active" : ""}`}
            >
              <Icon size={16} />
              <span>{item.label}</span>
              {item.badge && <b>{item.badge}</b>}
            </button>
          );
        })}
      </nav>

      <div className="recent-documents">
        <div className="nav-section-heading">
          <span className="nav-caption">最近文档</span>
          <button type="button" aria-label="搜索最近文档">
            <Search size={13} />
          </button>
        </div>
        {(Object.keys(profiles) as PageKind[]).map((item) => {
          const profile = profiles[item];
          const Icon = kindIcons[item];
          return (
            <button
              type="button"
              key={item}
              className={`recent-item ${kind === item ? "active" : ""}`}
              onClick={() => onKindChange(item)}
            >
              <span className={`recent-icon kind-${item}`}>
                <Icon size={14} />
              </span>
              <span>
                <strong>{profile.documentTitle}</strong>
                <small>
                  {profile.label} · 刚刚
                </small>
              </span>
            </button>
          );
        })}
      </div>

      <div className="sidebar-footer">
        <div className="usage-card">
          <div>
            <span>本月打印配额</span>
            <strong>68%</strong>
          </div>
          <span className="usage-bar">
            <i />
          </span>
          <small>已使用 34 / 50 页</small>
        </div>
        <button type="button" className="profile-row">
          <span className="profile-avatar">夏</span>
          <span>
            <strong>林知夏</strong>
            <small>品牌与空间</small>
          </span>
          <MoreHorizontal size={15} />
        </button>
      </div>
    </aside>
  );
}

function Topbar() {
  return (
    <header className="topbar" data-print-hide>
      <div className="breadcrumbs">
        <span>文档工作区</span>
        <i>/</i>
        <span>采购与资产</span>
        <i>/</i>
        <strong>打印样式</strong>
      </div>
      <div className="topbar-actions">
        <span className="save-state">
          <Check size={12} />
          已自动保存
        </span>
        <button type="button" className="icon-button search-button">
          <Search size={16} />
          <kbd>⌘ K</kbd>
        </button>
        <button type="button" className="icon-button" aria-label="帮助">
          <CircleHelp size={17} />
        </button>
        <button type="button" className="icon-button has-dot" aria-label="通知">
          <Bell size={17} />
        </button>
        <span className="topbar-avatar">夏</span>
      </div>
    </header>
  );
}

function SwitchRow({
  icon,
  label,
  detail,
  checked,
  onChange,
}: {
  icon: ReactNode;
  label: string;
  detail: string;
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <div className="switch-row">
      <span className="switch-icon">{icon}</span>
      <span className="switch-copy">
        <strong>{label}</strong>
        <small>{detail}</small>
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        className={`toggle ${checked ? "checked" : ""}`}
        onClick={onChange}
      >
        <span />
      </button>
    </div>
  );
}

function CoordinatorPanel({
  kind,
  settings,
  pageCount,
  onChange,
  onPreview,
  onPrint,
}: {
  kind: PageKind;
  settings: PrintSettings;
  pageCount: number;
  onChange: <K extends keyof PrintSettings>(
    key: K,
    value: PrintSettings[K],
  ) => void;
  onPreview: (trigger: HTMLElement) => void;
  onPrint: () => void;
}) {
  const profile = profiles[kind];
  const clippedCount = rowsByKind[kind].filter((row) => row.clipped).length;

  return (
    <aside className="coordinator-panel" data-print-hide>
      <div className="coordinator-heading">
        <span className="coordinator-icon">
          <Settings2 size={16} />
        </span>
        <div>
          <h2>打印协调器</h2>
          <p>控制版面、分页与打印内容</p>
        </div>
        <span className="live-badge">
          <i />
          实时
        </span>
      </div>

      <section className="setting-section">
        <div className="setting-title">
          <span>版式与分页</span>
          <small>{pageCount} 页</small>
        </div>
        <label className="select-row">
          <span>
            <strong>纸张尺寸</strong>
            <small>屏幕预览同步导出</small>
          </span>
          <span className="select-control">
            <select
              value={settings.pageSize}
              onChange={(event) =>
                onChange("pageSize", event.target.value as PrintSettings["pageSize"])
              }
              aria-label="纸张尺寸"
            >
              <option value="A4">A4</option>
              <option value="Letter">Letter</option>
            </select>
            <ChevronDown size={13} />
          </span>
        </label>

        <div className="density-control">
          <span>
            <strong>内容密度</strong>
            <small>调整每页可容纳行数</small>
          </span>
          <div className="segmented density-segmented" role="group" aria-label="内容密度">
            {(
              [
                ["compact", "紧凑"],
                ["comfortable", "标准"],
                ["spacious", "宽松"],
              ] as const
            ).map(([value, label]) => (
              <button
                type="button"
                key={value}
                className={settings.density === value ? "active" : ""}
                aria-pressed={settings.density === value}
                onClick={() => onChange("density", value)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="setting-section">
        <div className="setting-title">
          <span>跨页规则</span>
          <small>分页</small>
        </div>
        <SwitchRow
          icon={<Repeat2 size={15} />}
          label="重复表头"
          detail="续页顶部重复列标题"
          checked={settings.repeatHeaders}
          onChange={() => onChange("repeatHeaders", !settings.repeatHeaders)}
        />
        <SwitchRow
          icon={<LayoutTemplate size={15} />}
          label="避免孤立行"
          detail="保留段落与合计区完整性"
          checked={settings.avoidOrphans}
          onChange={() => onChange("avoidOrphans", !settings.avoidOrphans)}
        />
      </section>

      <section className="setting-section">
        <div className="setting-title">
          <span>内容处理</span>
          <small>打印时</small>
        </div>
        <SwitchRow
          icon={<Link2 size={15} />}
          label="展开链接"
          detail="显示完整 URL，避免歧义"
          checked={settings.expandLinks}
          onChange={() => onChange("expandLinks", !settings.expandLinks)}
        />
        <SwitchRow
          icon={<AlertTriangle size={15} />}
          label="标记截断区域"
          detail="高亮可能显示不完整的内容"
          checked={settings.showClipped}
          onChange={() => onChange("showClipped", !settings.showClipped)}
        />
        {settings.showClipped && clippedCount > 0 && (
          <div className="clip-callout">
            <AlertTriangle size={14} />
            <span>
              <strong>{clippedCount} 处内容可能被截断</strong>
              已在文档内用橙色标记
            </span>
          </div>
        )}
      </section>

      <section className="setting-section hidden-controls-section">
        <div className="setting-title">
          <span>按页面类型隐藏</span>
          <span className={`kind-tag kind-${kind}`}>{profile.label}</span>
        </div>
        <div className="hidden-control-list">
          {profile.hiddenControls.map((control) => (
            <div key={control.label}>
              <EyeOff size={13} />
              <span>
                <strong>{control.label}</strong>
                <small>{control.detail}</small>
              </span>
            </div>
          ))}
        </div>
      </section>

      <div className="pagination-proof">
        <span>
          <Check size={14} />
        </span>
        <div>
          <strong>预览与导出共用分页模型</strong>
          <small>{settings.pageSize} · {pageCount} 页 · 页码一致</small>
        </div>
      </div>

      <div className="coordinator-actions">
        <button
          type="button"
          className="button button-ink full"
          onClick={(event) => onPreview(event.currentTarget)}
        >
          <Eye size={15} />
          打开打印预览
        </button>
        <button
          type="button"
          className="text-button"
          onClick={onPrint}
        >
          <ArrowDownToLine size={14} />
          直接导出 PDF
        </button>
      </div>
    </aside>
  );
}

export default function App() {
  const [kind, setKind] = useState<PageKind>("invoice");
  const [settings, setSettings] = useState<PrintSettings>(defaultSettings);
  const {
    isPreviewOpen,
    printNotice,
    openPreview,
    closePreview,
    printNow,
  } = usePrintCoordinator();
  const profile = profiles[kind];
  const pages = createPagePlans(kind, settings);
  const CurrentIcon = kindIcons[kind];
  const clippedCount = rowsByKind[kind].filter((row) => row.clipped).length;

  const updateSetting = <K extends keyof PrintSettings>(
    key: K,
    value: PrintSettings[K],
  ) => {
    setSettings((current) => ({ ...current, [key]: value }));
  };

  return (
    <>
      <div className="app-shell">
        <Sidebar kind={kind} onKindChange={setKind} />

        <div className="app-column">
          <Topbar />

          <main className="app-main" data-scroll-preserve>
            <div className="content-wrap">
              <section className="page-heading">
                <div>
                  <div className="heading-eyebrow">
                    <span className="status-badge">
                      <i />
                      草稿
                    </span>
                    <span className="heading-slash">/</span>
                    <span>{profile.shortLabel}</span>
                  </div>
                  <h1>{profile.documentTitle}</h1>
                  <p>
                    {profile.documentNumber} · {profile.description}
                  </p>
                </div>
                <div className="heading-actions">
                  <button
                    type="button"
                    className="icon-button labeled"
                    aria-label="更多文档操作"
                  >
                    <MoreHorizontal size={17} />
                  </button>
                  <button
                    type="button"
                    className="button button-quiet"
                    onClick={(event) => openPreview(event.currentTarget)}
                  >
                    <Eye size={15} />
                    打印预览
                  </button>
                  <button
                    type="button"
                    className="button button-accent"
                    onClick={printNow}
                  >
                    <ArrowDownToLine size={15} />
                    导出 PDF
                  </button>
                </div>
              </section>

              <section className="page-type-switcher" aria-label="页面类型">
                <div className="switcher-label">
                  <Sparkles size={14} />
                  <span>
                    <strong>页面类型</strong>
                    <small>切换打印规则</small>
                  </span>
                </div>
                <div className="type-tabs" role="tablist">
                  {(Object.keys(profiles) as PageKind[]).map((item) => {
                    const itemProfile = profiles[item];
                    const Icon = kindIcons[item];
                    return (
                      <button
                        type="button"
                        role="tab"
                        aria-selected={kind === item}
                        key={item}
                        className={`type-tab ${kind === item ? "active" : ""}`}
                        onClick={() => setKind(item)}
                      >
                        <span className={`type-tab-icon kind-${item}`}>
                          <Icon size={16} />
                        </span>
                        <span>
                          <strong>{itemProfile.label}</strong>
                          <small>{itemProfile.shortLabel}</small>
                        </span>
                        {kind === item && <Check size={14} />}
                      </button>
                    );
                  })}
                </div>
              </section>

              <div className="workspace-grid">
                <section className="preview-column">
                  <div className="preview-bar">
                    <div className="preview-bar-left">
                      <span className="live-dot" />
                      <strong>实时版面</strong>
                      <span className="bar-divider" />
                      <span>
                        {settings.pageSize} · {pages.length} 页
                      </span>
                      {settings.repeatHeaders && (
                        <span className="rule-chip">
                          <Repeat2 size={12} />
                          表头重复
                        </span>
                      )}
                      {settings.showClipped && clippedCount > 0 && (
                        <span className="rule-chip warning">
                          <AlertTriangle size={12} />
                          {clippedCount} 处截断风险
                        </span>
                      )}
                    </div>
                    <div className="preview-bar-right">
                      <span>适合宽度</span>
                      <ChevronDown size={13} />
                    </div>
                  </div>

                  <div className="document-viewport" data-scroll-preserve>
                    <div className="document-pages">
                      <div className="inline-page-wrap">
                        <PrintDocument
                          kind={kind}
                          settings={settings}
                          variant="inline"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="preview-footstrip">
                    <span>
                      <CurrentIcon size={13} />
                      操作控件已按“{profile.label}”类型隐藏
                    </span>
                    <button
                      type="button"
                      onClick={(event) => openPreview(event.currentTarget)}
                    >
                      检查全部 {pages.length} 页
                      <ArrowDownToLine size={12} />
                    </button>
                  </div>
                </section>

                <CoordinatorPanel
                  kind={kind}
                  settings={settings}
                  pageCount={pages.length}
                  onChange={updateSetting}
                  onPreview={openPreview}
                  onPrint={printNow}
                />
              </div>
            </div>
          </main>
        </div>
      </div>

      <div className="native-print-root" aria-hidden="true">
        <PrintDocument kind={kind} settings={settings} variant="native" />
      </div>

      {isPreviewOpen && (
        <PreviewModal
          kind={kind}
          settings={settings}
          onClose={closePreview}
          onPrint={printNow}
        />
      )}

      {printNotice && (
        <div className="print-toast" role="status" aria-live="polite">
          <span>
            <Printer size={15} />
          </span>
          <div>
            <strong>打印协调器</strong>
            <p>{printNotice}</p>
          </div>
        </div>
      )}
    </>
  );
}
