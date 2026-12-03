import type { MigrationPreview, MigrationRecord } from "../domain/types";
import { escapeHtml, formatBytes, formatNumber } from "./format";
import { icon } from "./icons";
import type { WizardModel } from "./model";

function scopeRow(
  iconName: Parameters<typeof icon>[0],
  title: string,
  count: string,
  description: string,
): string {
  return `
    <div class="scope-row">
      <span class="scope-icon">${icon(iconName, 19)}</span>
      <div class="scope-copy">
        <strong>${title}</strong>
        <span>${description}</span>
      </div>
      <span class="scope-count">${count}</span>
    </div>
  `;
}

export function renderOverview(model: WizardModel, preview: MigrationPreview): string {
  const { summary } = preview;
  return `
    <div class="content-heading">
      <div>
        <span class="content-eyebrow">升级前检查</span>
        <h2>准备迁移到结构 2.0</h2>
        <p>这是只读检查。确认范围后，升级才会写入本地存储。</p>
      </div>
      <span class="read-only-badge">${icon("check", 14)} 检查完成</span>
    </div>

    <div class="workspace-strip">
      <span class="workspace-mark">青</span>
      <div><strong>${escapeHtml(model.snapshot.legacy?.workspace.name ?? "本地工作区")}</strong><span>源版本 v1.4 · 本机工作区</span></div>
      <span class="record-total">${formatNumber(summary.totalRecords)} 项记录</span>
    </div>

    <div class="section-heading">
      <h3>迁移范围</h3>
      <span>${formatNumber(summary.preferenceCount)} 项设置与 ${formatNumber(summary.totalRecords)} 项内容</span>
    </div>
    <div class="scope-list">
      ${scopeRow(
        "folder",
        "项目与文件夹",
        `${formatNumber(summary.projectCount)} 个项目`,
        `${formatNumber(summary.folderCount)} 个文件夹 · 补充空间归属，规范化排序`,
      )}
      ${scopeRow(
        "tasks",
        "任务与子任务",
        `${formatNumber(summary.taskCount)} 条`,
        `${formatNumber(summary.completedTaskCount)} 条已完成 · 状态与正文转换为新结构`,
      )}
      ${scopeRow(
        "layers",
        "标签与视图",
        `${formatNumber(summary.tagCount)} + ${formatNumber(summary.viewCount)}`,
        "筛选条件改为结构化查询，保留原筛选表达式",
      )}
      ${scopeRow(
        "sliders",
        "工作区偏好",
        `${formatNumber(summary.preferenceCount)} 项`,
        "扁平键重组为 appearance、layout、behavior 三组",
      )}
      ${scopeRow(
        "draft",
        "本地草稿",
        `${formatNumber(summary.draftCount)} 份`,
        summary.duplicateDraftCount > 0
          ? `${formatNumber(summary.duplicateDraftCount)} 组重复内容将合并，保留最近版本`
          : "无重复内容，按项目归属直接迁移",
      )}
    </div>

    <section class="irreversible-panel" aria-labelledby="irreversible-title">
      <div class="irreversible-heading">
        <span class="warning-mark">${icon("warning", 18)}</span>
        <div><h3 id="irreversible-title">不可逆变更</h3><p>以下内容在 2.0 结构中无法自动还原为原形态。</p></div>
      </div>
      <div class="irreversible-list">
        <span><i></i>${formatNumber(summary.duplicateDraftCount)} 组重复草稿合并，仅保留最近修改版本</span>
        <span><i></i>清理旧版预览缓存 ${formatBytes(summary.previewCacheBytes)}</span>
        <span><i></i>${formatNumber(summary.completedTaskCount)} 条已完成任务用最后修改时间回填完成时间</span>
      </div>
      <div class="irreversible-note">${icon("shield", 14)} 升级前会保留完整 v1.4 快照；恢复后上述原始内容均可重新读取。</div>
    </section>

    <div class="action-bar">
      <div class="action-note">${icon("lock", 15)}<span>预计用时不到 3 秒，期间不会上传数据</span></div>
      <button class="button button-primary" data-action="start" type="button">
        开始升级
        <span class="button-icon">${icon("arrow", 16)}</span>
      </button>
    </div>
  `;
}

const stageLabels = [
  "正在准备 v1.4 安全快照",
  "正在转换项目、任务与偏好",
  "正在校验影子副本完整性",
  "正在原子提交版本指针",
];

function stageState(index: number, currentStage: number): string {
  if (index < currentStage) return "is-done";
  if (index === currentStage) return "is-active";
  return "";
}

export function renderMigrating(model: WizardModel): string {
  const currentStage = Math.min(3, Math.floor(model.progress / 25));
  return `
    <div class="migrating-view">
      <div class="migration-visual">
        <div class="orbit orbit-outer"></div>
        <div class="orbit orbit-inner"></div>
        <div class="migration-core">${icon("database", 30)}</div>
        <span class="orbit-dot dot-one"></span>
        <span class="orbit-dot dot-two"></span>
      </div>
      <div class="migrating-copy">
        <span class="content-eyebrow">事务执行中</span>
        <h2>正在升级本地数据</h2>
        <p>${stageLabels[currentStage]}。新结构会写入影子区，旧数据保持可读。</p>
      </div>
      <div class="main-progress" aria-label="迁移进度 ${model.progress}%">
        <div class="progress-track"><span style="width:${model.progress}%"></span></div>
        <span class="progress-value">${model.progress}%</span>
      </div>
      <div class="stage-list">
        ${stageLabels
          .map(
            (label, index) => `
              <div class="stage-row ${stageState(index, currentStage)}">
                <span class="stage-dot">${stageState(index, currentStage).includes("is-done") ? icon("check", 13) : ""}</span>
                <span>${label}</span>
                <small>${stageState(index, currentStage).includes("is-done") ? "完成" : stageState(index, currentStage).includes("is-active") ? "进行中" : "等待"}</small>
              </div>
            `,
          )
          .join("")}
      </div>
      <div class="safe-note">
        <span>${icon("shield", 17)}</span>
        <div><strong>可以安全停止</strong><p>关闭页面或在提交前停止，下次启动时会清理影子副本并继续使用完整旧数据。</p></div>
      </div>
      <button class="button button-ghost stop-button" data-action="cancel" type="button">停止并保留旧数据</button>
    </div>
  `;
}

export function renderSuccess(migration: MigrationRecord): string {
  const { summary } = migration;
  return `
    <div class="success-view">
      <div class="success-mark">
        <span class="success-ring"></span>
        <span class="success-check">${icon("check", 32)}</span>
      </div>
      <span class="content-eyebrow">版本指针已原子切换</span>
      <h2>升级完成</h2>
      <p>本地工作区现在使用 2.0 结构。迁移结果已校验，完整的 v1.4 快照仍保留在这台设备上。</p>
      <div class="success-metrics">
        <div><strong>${formatNumber(summary.totalRecords)}</strong><span>记录已迁移</span></div>
        <div><strong>${formatNumber(summary.duplicateDraftCount)}</strong><span>重复草稿已合并</span></div>
        <div><strong>0</strong><span>迁移错误</span></div>
      </div>
      <div class="backup-banner">
        <span class="backup-icon">${icon("lock", 20)}</span>
        <div><strong>v1.4 恢复快照已保留</strong><span>完整性与升级前一致 · ${formatNumber(summary.totalRecords)} 项记录可在恢复后完整读取</span></div>
        <span class="backup-size">${formatBytes(summary.backupBytes)}</span>
      </div>
      <div class="success-actions">
        <div class="action-note">${icon("refresh", 15)}<span>恢复会重新启用 v1.4，并再次执行完整性校验</span></div>
        <button class="button button-ghost" data-action="restore" type="button">
          恢复旧结构
        </button>
        <button class="button button-primary" data-action="finish" type="button">
          继续使用 2.0
          <span class="button-icon">${icon("arrow", 16)}</span>
        </button>
      </div>
    </div>
  `;
}

export function renderEmpty(model: WizardModel): string {
  const hasLegacyPayload = Boolean(model.snapshot.legacy);
  return `
    <div class="empty-view">
      <div class="empty-mark">
        <span class="empty-ring"></span>
        ${icon("database", 32)}
      </div>
      <span class="content-eyebrow neutral-eyebrow">检查完成 · 未执行写入</span>
      <h2>没有可迁移的本地数据</h2>
      <p>
        ${hasLegacyPayload ? "此设备的 v1.4 工作区中没有项目、任务、标签、视图或草稿。" : "此设备上未找到 v1.4 本地工作区，或数据已经被移除。"}
        没有内容需要升级，因此不会创建快照或显示成功结果。
      </p>
      <div class="empty-facts">
        <span>${icon("check", 14)} 已完成只读检查</span>
        <span>${icon("shield", 14)} 本地存储未被修改</span>
        <span>${icon("info", 14)} 迁移记录未创建</span>
      </div>
      <div class="empty-actions">
        <button class="button button-ghost" data-action="recheck" type="button">
          ${icon("refresh", 15)} 重新检查
        </button>
        <button class="button button-disabled" type="button" disabled>
          暂无可迁移内容
        </button>
      </div>
    </div>
  `;
}

export function renderLatest(model: WizardModel): string {
  return `
    <div class="latest-view">
      <div class="latest-mark">${icon("info", 26)}</div>
      <span class="content-eyebrow">无需操作</span>
      <h2>本地数据已是 2.0 结构</h2>
      <p>此设备的活动版本已经是新版结构，但没有可用的迁移恢复记录。</p>
      ${model.snapshot.meta.backup
        ? `<div class="backup-banner compact"><span class="backup-icon">${icon("lock", 18)}</span><div><strong>检测到 v1.4 快照</strong><span>可以恢复旧结构并重新检查迁移范围。</span></div></div>
           <div class="latest-actions"><button class="button button-ghost" data-action="restore" type="button">恢复旧结构</button></div>`
        : ""}
    </div>
  `;
}

export function renderView(model: WizardModel): string {
  if (model.view === "migrating") return renderMigrating(model);
  if (model.view === "success" && model.migration) return renderSuccess(model.migration);
  if (model.view === "empty") return renderEmpty(model);
  if (model.view === "latest") return renderLatest(model);
  if (model.preview) return renderOverview(model, model.preview);
  return renderEmpty(model);
}
