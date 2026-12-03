import { LocalDataStore } from "../domain/store";
import { createLegacyDataset } from "../domain/seed-data";
import type { WizardModel, WizardView } from "../ui/model";
import { renderAside } from "../ui/panels";
import { renderShell } from "../ui/shell";
import { renderView } from "../ui/views";
import { RestoreDialog } from "./restore-dialog";

const DEMO_MARKER = "lattice:demo-initialized";
const INTERRUPT_MARKER = "lattice:migration-in-progress";

function readSession(key: string): string | null {
  try {
    return window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeSession(key: string, value: string | null): void {
  try {
    if (value === null) {
      window.sessionStorage.removeItem(key);
    } else {
      window.sessionStorage.setItem(key, value);
    }
  } catch {
    // Session storage can be unavailable in hardened browser contexts.
  }
}

function createInitialStore(): LocalDataStore {
  const store = new LocalDataStore(window.localStorage);
  let snapshot = store.recover();
  const forceEmpty = new URLSearchParams(window.location.search).get("empty") === "1";
  const initialized = readSession(DEMO_MARKER) === "1";

  if (snapshot.phase === "empty" && !forceEmpty && !initialized) {
    store.initializeLegacy(createLegacyDataset());
    writeSession(DEMO_MARKER, "1");
    snapshot = store.recover();
  } else if (snapshot.phase !== "empty") {
    writeSession(DEMO_MARKER, "1");
  }

  return store;
}

function initialState(store: LocalDataStore): WizardModel {
  const snapshot = store.recover();
  const interrupted = readSession(INTERRUPT_MARKER) === "1";
  if (interrupted) {
    writeSession(INTERRUPT_MARKER, null);
  }

  const preview = snapshot.phase === "legacy" ? store.preview() : null;
  let view: WizardView = "empty";
  if (snapshot.phase === "current") {
    view = snapshot.meta.lastMigration ? "success" : "latest";
  } else if (preview) {
    view = "overview";
  }

  return {
    view,
    snapshot,
    preview,
    migration: snapshot.meta.lastMigration,
    progress: 0,
    interrupted: interrupted && snapshot.phase === "legacy",
    toast: null,
    error: null,
  };
}

export class UpgradeWizard extends HTMLElement {
  private store: LocalDataStore = createInitialStore();
  private model: WizardModel = initialState(this.store);
  private timers = new Set<number>();
  private jobToken = 0;
  private dialog: RestoreDialog | null = null;

  connectedCallback(): void {
    this.addEventListener("click", this.handleClick);
    this.addEventListener("restore-confirm", this.handleRestoreConfirm);
    this.addEventListener("restore-dismiss", this.handleRestoreDismiss);
    this.render();
  }

  disconnectedCallback(): void {
    this.clearTimers();
    this.removeEventListener("click", this.handleClick);
    this.removeEventListener("restore-confirm", this.handleRestoreConfirm);
    this.removeEventListener("restore-dismiss", this.handleRestoreDismiss);
  }

  private handleClick = (event: MouseEvent): void => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const actionElement = target.closest<HTMLElement>("[data-action]");
    const action = actionElement?.dataset.action;
    if (!action) return;

    switch (action) {
      case "start":
        this.startMigration();
        break;
      case "cancel":
        this.stopMigration();
        break;
      case "restore":
        this.openRestoreDialog();
        break;
      case "finish":
        this.finish();
        break;
      case "recheck":
        this.recheck();
        break;
    }
  };

  private handleRestoreConfirm = (): void => {
    this.restoreData();
  };

  private handleRestoreDismiss = (): void => {
    this.dialog?.remove();
    this.dialog = null;
  };

  private setTimer(callback: () => void, delay: number): void {
    const timer = window.setTimeout(() => {
      this.timers.delete(timer);
      callback();
    }, delay);
    this.timers.add(timer);
  }

  private clearTimers(): void {
    for (const timer of this.timers) {
      window.clearTimeout(timer);
    }
    this.timers.clear();
  }

  private refreshSnapshot(): void {
    this.model.snapshot = this.store.recover();
    this.model.preview = this.model.snapshot.phase === "legacy" ? this.store.preview() : null;
  }

  private syncCommittedView(): boolean {
    const snapshot = this.store.recover();
    if (snapshot.phase !== "current" || !snapshot.meta.lastMigration) {
      this.refreshSnapshot();
      return false;
    }
    this.model.snapshot = snapshot;
    this.model.migration = snapshot.meta.lastMigration;
    this.model.preview = null;
    this.model.progress = 100;
    this.model.view = "success";
    this.model.error = null;
    return true;
  }

  private startMigration(): void {
    if (this.model.view !== "overview" || !this.model.preview) {
      this.refreshSnapshot();
      this.model.view = this.model.preview ? "overview" : "empty";
      this.render();
      return;
    }

    const token = ++this.jobToken;
    writeSession(INTERRUPT_MARKER, "1");
    this.model.view = "migrating";
    this.model.progress = 8;
    this.model.interrupted = false;
    this.model.toast = null;
    this.model.error = null;
    this.render();

    const progressSteps: Array<[number, number]> = [
      [320, 31],
      [690, 58],
      [1050, 84],
      [1420, 96],
    ];
    for (const [delay, progress] of progressSteps) {
      this.setTimer(() => {
        if (token !== this.jobToken || this.model.view !== "migrating") return;
        this.model.progress = progress;
        this.render();
      }, delay);
    }

    this.setTimer(() => {
      if (token !== this.jobToken) return;
      this.commitMigration();
    }, 1780);
  }

  private commitMigration(): void {
    try {
      const migration = this.store.migrate();
      if (!migration) {
        writeSession(INTERRUPT_MARKER, null);
        this.refreshSnapshot();
        this.model.view = "empty";
        this.model.progress = 0;
        this.model.error = "检查到没有可迁移内容，未执行升级。旧数据保持不变。";
        this.render();
        return;
      }
      writeSession(INTERRUPT_MARKER, null);
      this.model.snapshot = this.store.snapshot();
      this.model.migration = migration;
      this.model.preview = null;
      this.model.progress = 100;
      this.model.view = "success";
      this.model.error = null;
      this.render();
    } catch (error) {
      writeSession(INTERRUPT_MARKER, null);
      if (this.syncCommittedView()) {
        this.render();
        return;
      }
      this.refreshSnapshot();
      this.model.view = this.model.preview ? "overview" : "empty";
      this.model.progress = 0;
      this.model.error =
        error instanceof Error
          ? `${error.message} 已回到完整旧数据。`
          : "升级未完成，已回到完整旧数据。";
      this.render();
    }
  }

  private stopMigration(): void {
    if (this.model.view !== "migrating") return;
    this.jobToken += 1;
    this.clearTimers();
    writeSession(INTERRUPT_MARKER, null);
    this.refreshSnapshot();
    this.model.view = this.model.preview ? "overview" : "empty";
    this.model.progress = 0;
    this.model.interrupted = true;
    this.model.error = null;
    this.render();
  }

  private finish(): void {
    if (this.model.view !== "success") return;
    this.model.view = "latest";
    this.model.toast = null;
    this.model.error = null;
    this.render();
  }

  private recheck(): void {
    this.refreshSnapshot();
    if (this.model.snapshot.phase === "current") {
      this.model.view = this.model.snapshot.meta.lastMigration ? "success" : "latest";
      this.model.migration = this.model.snapshot.meta.lastMigration;
    } else {
      this.model.view = this.model.preview ? "overview" : "empty";
      this.model.migration = null;
    }
    this.model.error = null;
    this.render();
  }

  private openRestoreDialog(): void {
    const migration = this.model.migration;
    if (!migration || !this.model.snapshot.meta.backup) return;
    this.dialog?.remove();
    this.dialog = new RestoreDialog();
    this.append(this.dialog);
    this.dialog.open(migration);
  }

  private restoreData(): void {
    if (!this.dialog) return;
    this.dialog.setBusy();
    try {
      const restored = this.store.restore();
      if (!restored) {
        this.dialog.showError("没有可恢复的 v1.4 快照，当前 2.0 结构保持不变。");
        return;
      }
      const snapshot = this.store.recover();
      const preview = snapshot.phase === "legacy" ? this.store.preview() : null;
      this.dialog.close();
      this.model.snapshot = snapshot;
      this.model.preview = preview;
      this.model.migration = null;
      this.model.view = preview ? "overview" : "empty";
      this.model.progress = 0;
      this.model.interrupted = false;
      this.model.error = null;
      this.model.toast = preview
        ? `已恢复到 v1.4，${preview.summary.totalRecords} 项记录完整性校验通过`
        : "已恢复到 v1.4，但未发现可读取的内容";
      this.render();
    } catch (error) {
      const snapshot = this.store.recover();
      if (snapshot.phase === "legacy") {
        this.refreshSnapshot();
        this.model.migration = null;
        this.model.view = this.model.preview ? "overview" : "empty";
        this.model.progress = 0;
        this.model.interrupted = false;
        this.model.error = null;
        this.model.toast = this.model.preview
          ? `已恢复到 v1.4，${this.model.preview.summary.totalRecords} 项记录完整性校验通过`
          : "已恢复到 v1.4，但未发现可读取的内容";
        this.dialog.close();
        this.render();
        return;
      }
      this.dialog.showError(
        error instanceof Error ? error.message : "恢复失败，当前 2.0 结构保持不变。",
      );
    }
  }

  private render(): void {
    this.innerHTML = renderShell(
      this.model,
      renderView(this.model),
      renderAside(this.model),
    );
    this.setAttribute("data-view", this.model.view);
  }
}

if (!customElements.get("upgrade-wizard")) {
  customElements.define("upgrade-wizard", UpgradeWizard);
}
