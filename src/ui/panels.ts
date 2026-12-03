import type { MigrationRecord, MigrationSummary } from "../domain/types";
import { formatBytes, formatNumber, totalAfterMigration, usagePercent } from "./format";
import { icon } from "./icons";
import { modelSummary, type WizardModel } from "./model";

function safetyPanel(): string {
  return `
    <section class="side-card safety-card">
      <div class="side-card-heading">
        <span class="side-icon side-icon-green">${icon("shield", 19)}</span>
        <div><h3>安全与恢复</h3><p>每一步都可验证、可撤销</p></div>
      </div>
      <div class="safety-list">
        <div class="safety-item">
          <span class="safety-number">01</span>
          <div><strong>影子写入</strong><p>新结构完整写入并校验通过后，才切换版本指针。</p></div>
        </div>
        <div class="safety-item">
          <span class="safety-number">02</span>
          <div><strong>完整旧版快照</strong><p>v1.4 原始数据保持原样，恢复时逐项校验。</p></div>
        </div>
        <div class="safety-item">
          <span class="safety-number">03</span>
          <div><strong>中断自动保护</strong><p>未提交的半迁移数据会在下次启动时清理。</p></div>
        </div>
      </div>
    </section>
  `;
}

function estimateCard(summary: MigrationSummary): string {
  const sourceShare = Math.round((summary.sourceBytes / totalAfterMigration(summary)) * 100);
  const targetShare = 100 - sourceShare;
  return `
    <section class="side-card estimate-card">
      <div class="side-card-heading">
        <span class="side-icon">${icon("hardDrive", 19)}</span>
        <div><h3>预计空间占用</h3><p>迁移前后与恢复快照</p></div>
      </div>
      <div class="estimate-hero">
        <span class="estimate-label">升级后预计占用</span>
        <strong>${formatBytes(totalAfterMigration(summary))}</strong>
        <span class="estimate-add">新增 ${formatBytes(summary.targetBytes)}</span>
      </div>
      <div class="space-bar" aria-label="升级后空间构成">
        <span class="space-bar-old" style="width:${sourceShare}%"></span>
        <span class="space-bar-new" style="width:${targetShare}%"></span>
      </div>
      <div class="space-legend">
        <span><i class="legend-old"></i>v1.4 原数据 ${sourceShare}%</span>
        <span><i class="legend-new"></i>v2.0 新结构 ${targetShare}%</span>
      </div>
      <div class="estimate-rows">
        <div><span>当前数据</span><strong>${formatBytes(summary.sourceBytes)}</strong></div>
        <div><span>新结构数据</span><strong>${formatBytes(summary.targetBytes)}</strong></div>
        <div><span>恢复快照</span><strong class="muted-value">复用原数据</strong></div>
        <div><span>旧版预览缓存</span><strong class="muted-value">清理 ${formatBytes(summary.previewCacheBytes)}</strong></div>
      </div>
      <div class="quota-note">
        ${icon("info", 14)}
        <span>约占浏览器本地配额的 ${usagePercent(summary).toFixed(1)}%，无需额外下载空间。</span>
      </div>
    </section>
  `;
}

function reportCard(migration: MigrationRecord): string {
  return `
    <section class="side-card report-card">
      <div class="side-card-heading">
        <span class="side-icon side-icon-green">${icon("check", 18)}</span>
        <div><h3>迁移报告</h3><p>原子提交已完成</p></div>
      </div>
      <div class="report-list">
        <div><span>提交方式</span><strong>版本指针切换</strong></div>
        <div><span>新结构校验</span><strong class="status-ok">通过</strong></div>
        <div><span>迁移记录</span><strong>${formatNumber(migration.summary.totalRecords)} 项</strong></div>
        <div><span>源数据校验</span><strong class="mono">${migration.sourceChecksum}</strong></div>
      </div>
      <div class="checksum-note">
        ${icon("lock", 14)}
        <span>v1.4 快照与升级前逐字节一致，可随时恢复。</span>
      </div>
    </section>
  `;
}

function progressCard(progress: number): string {
  return `
    <section class="side-card progress-card">
      <span class="side-kicker">本地事务</span>
      <h3>安全写入进行中</h3>
      <div class="side-progress"><span style="width:${progress}%"></span></div>
      <p>新数据先写入影子区。只有完整性校验通过，才会一次性切换为活动版本。</p>
      <div class="transaction-diagram">
        <div class="diagram-node"><span>v1.4</span><small>活动</small></div>
        <span class="diagram-line"></span>
        <div class="diagram-node is-pending"><span>v2.0</span><small>影子</small></div>
      </div>
    </section>
  `;
}

function emptyCheckCard(): string {
  return `
    <section class="side-card empty-check-card">
      <div class="side-card-heading">
        <span class="side-icon side-icon-neutral">${icon("database", 19)}</span>
        <div><h3>检查结果</h3><p>只读扫描，没有执行写入</p></div>
      </div>
      <div class="zero-grid">
        <div><span>项目</span><strong>0</strong></div>
        <div><span>任务</span><strong>0</strong></div>
        <div><span>标签</span><strong>0</strong></div>
        <div><span>视图</span><strong>0</strong></div>
        <div><span>草稿</span><strong>0</strong></div>
        <div><span>设置</span><strong>0</strong></div>
      </div>
      <div class="quota-note neutral-note">
        ${icon("info", 14)}
        <span>没有可迁移记录，因此不会创建备份或显示迁移完成状态。</span>
      </div>
    </section>
  `;
}

export function renderAside(model: WizardModel): string {
  const summary = modelSummary(model);
  if (model.view === "empty") {
    return `${emptyCheckCard()}${safetyPanel()}`;
  }
  if (model.view === "migrating") {
    return `${progressCard(model.progress)}${safetyPanel()}`;
  }
  if (model.view === "success" && model.migration) {
    return `${reportCard(model.migration)}${safetyPanel()}`;
  }
  if (model.view === "latest") {
    return `
      <section class="side-card report-card">
        <div class="side-card-heading">
          <span class="side-icon side-icon-neutral">${icon("info", 19)}</span>
          <div><h3>结构状态</h3><p>新版本已生效</p></div>
        </div>
        <div class="report-list">
          <div><span>活动结构</span><strong>v2.0</strong></div>
          <div><span>可恢复快照</span><strong>未找到</strong></div>
          <div><span>需要操作</span><strong>无</strong></div>
        </div>
      </section>
      ${safetyPanel()}
    `;
  }
  if (!summary) {
    return safetyPanel();
  }
  return `${estimateCard(summary)}${safetyPanel()}`;
}
