import { icon } from "../ui/icons";
import { formatBytes, formatNumber } from "../ui/format";
import type { MigrationRecord } from "../domain/types";

export class RestoreDialog extends HTMLElement {
  private dialog: HTMLDialogElement | null = null;
  private errorElement: HTMLElement | null = null;
  private confirmButton: HTMLButtonElement | null = null;

  connectedCallback(): void {
    this.addEventListener("click", (event) => {
      if (event.target === this.dialog) {
        this.close();
      }
    });
  }

  open(summary: MigrationRecord): void {
    this.innerHTML = `
      <dialog class="restore-dialog" aria-labelledby="restore-title">
        <div class="dialog-mark">${icon("refresh", 24)}</div>
        <div class="dialog-copy">
          <span class="dialog-eyebrow">恢复旧结构</span>
          <h3 id="restore-title">回到 v1.4 数据结构？</h3>
          <p>
            将重新激活升级前的完整快照。项目、任务、标签、视图和草稿都会恢复到旧结构，
            2.0 影子副本会被清理，之后可再次执行升级。
          </p>
        </div>
        <div class="dialog-facts">
          <div>
            <span>恢复记录</span>
            <strong>${formatNumber(summary.summary.totalRecords)} 项</strong>
          </div>
          <div>
            <span>快照大小</span>
            <strong>${formatBytes(summary.summary.backupBytes)}</strong>
          </div>
          <div>
            <span>完整性校验</span>
            <strong class="verified">${icon("check", 14)} 已通过</strong>
          </div>
        </div>
        <div class="dialog-error" role="alert" hidden></div>
        <div class="dialog-actions">
          <button class="button button-ghost" data-action="cancel" type="button">保留 2.0 结构</button>
          <button class="button button-dark" data-action="confirm" type="button">
            恢复旧结构
            <span class="button-icon">${icon("refresh", 16)}</span>
          </button>
        </div>
      </dialog>
    `;
    this.dialog = this.querySelector("dialog");
    this.errorElement = this.querySelector(".dialog-error");
    this.confirmButton = this.querySelector('[data-action="confirm"]');
    this.querySelector('[data-action="cancel"]')?.addEventListener("click", () => this.close());
    this.confirmButton?.addEventListener("click", () => {
      this.dispatchEvent(new CustomEvent("restore-confirm", { bubbles: true }));
    });
    this.dialog?.showModal();
  }

  setBusy(): void {
    if (!this.confirmButton) return;
    this.confirmButton.disabled = true;
    this.confirmButton.innerHTML = `<span class="spinner spinner-small"></span> 正在恢复`;
  }

  showError(message: string): void {
    if (!this.errorElement) return;
    this.errorElement.hidden = false;
    this.errorElement.textContent = message;
    if (this.confirmButton) {
      this.confirmButton.disabled = false;
      this.confirmButton.innerHTML = `恢复旧结构 <span class="button-icon">${icon("refresh", 16)}</span>`;
    }
  }

  close(): void {
    if (this.dialog?.open) {
      this.dialog.close();
    }
    this.dispatchEvent(new CustomEvent("restore-dismiss", { bubbles: true }));
  }
}

if (!customElements.get("restore-dialog")) {
  customElements.define("restore-dialog", RestoreDialog);
}
