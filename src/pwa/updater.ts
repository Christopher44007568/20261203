import {
  initialUpdateState,
  updateReducer,
  type UpdateEvent,
  type UpdateState,
} from "./updateMachine";
import { isEditing } from "./editing";

declare const __APP_VERSION__: string;

export const CLIENT_VERSION: string =
  typeof __APP_VERSION__ === "string" ? __APP_VERSION__ : "dev";

const DISMISS_KEY = "offline-app.dismissed-version";
const POLL_INTERVAL_MS = 60_000;

type StateListener = (state: UpdateState) => void;

export interface ActivateResult {
  /** true 表示已触发激活刷新；false 表示因正在编辑被推迟 */
  activated: boolean;
  deferredByEditing: boolean;
}

class AppUpdater {
  private state: UpdateState = initialUpdateState;
  private listeners = new Set<StateListener>();
  private registration: ServiceWorkerRegistration | null = null;
  private pollTimer: number | null = null;
  private reloading = false;

  getState(): UpdateState {
    return this.state;
  }

  subscribe(listener: StateListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private dispatch(event: UpdateEvent): void {
    this.state = updateReducer(this.state, event);
    this.listeners.forEach((listener) => listener(this.state));
  }

  getDismissedVersion(): string | null {
    try {
      return window.localStorage.getItem(DISMISS_KEY);
    } catch {
      return null;
    }
  }

  /** 用户选择“稍后更新”：记住该版本，同版本不再重复弹窗 */
  dismiss(): void {
    const version = this.state.version;
    if (!version) return;
    try {
      window.localStorage.setItem(DISMISS_KEY, version);
    } catch {
      /* 存储不可用时仅本次会话生效 */
    }
    // 通知 UI 收起弹窗（状态本身不变）
    this.listeners.forEach((listener) => listener(this.state));
  }

  async start(): Promise<void> {
    if (!("serviceWorker" in navigator)) return;
    try {
      this.registration = await navigator.serviceWorker.register("/sw.js");
    } catch (err) {
      this.dispatch({
        type: "FAILED",
        error: `Service Worker 注册失败：${String(err)}`,
      });
      return;
    }
    this.watchInstalling();
    this.watchControllerChange();
    await this.checkForUpdates();
    this.pollTimer = window.setInterval(
      () => void this.checkForUpdates(),
      POLL_INTERVAL_MS,
    );
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") {
        void this.checkForUpdates();
      }
    });
  }

  stop(): void {
    if (this.pollTimer !== null) window.clearInterval(this.pollTimer);
  }

  private watchInstalling(): void {
    const registration = this.registration;
    if (!registration) return;
    // 页面加载时已有等待激活的 worker（上次点“稍后”后再次打开）
    if (registration.waiting && navigator.serviceWorker.controller) {
      void this.reportWaiting();
    }
    registration.addEventListener("updatefound", () => {
      const worker = registration.installing;
      if (!worker) return;
      worker.addEventListener("statechange", () => {
        if (worker.state === "installed") {
          if (navigator.serviceWorker.controller) {
            void this.reportWaiting();
          }
          // 无 controller 表示首次安装，属正常离线缓存，不提示
        } else if (worker.state === "redundant") {
          this.dispatch({ type: "FAILED", error: "新版本资源缓存失败" });
        }
      });
    });
  }

  private async reportWaiting(): Promise<void> {
    const version = await this.fetchManifestVersion();
    if (version && version !== CLIENT_VERSION) {
      this.dispatch({ type: "CACHED", version });
      this.dispatch({ type: "WAITING", version });
    } else if (version) {
      this.dispatch({ type: "UP_TO_DATE" });
    }
  }

  private watchControllerChange(): void {
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      // 新 SW 接管后刷新一次，保证页面与新静态资源版本一致
      if (this.reloading) return;
      this.reloading = true;
      window.location.reload();
    });
  }

  private async fetchManifestVersion(): Promise<string | null> {
    try {
      const response = await fetch(`/version.json?t=${Date.now()}`, {
        cache: "no-store",
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = (await response.json()) as { version?: string };
      return data.version ?? null;
    } catch {
      return null;
    }
  }

  /** 主动检查：先让浏览器比对 sw.js，再比对版本清单 */
  async checkForUpdates(): Promise<void> {
    this.dispatch({ type: "CHECK_START" });
    try {
      await this.registration?.update();
    } catch (err) {
      this.dispatch({ type: "FAILED", error: `检查更新失败：${String(err)}` });
      return;
    }
    const version = await this.fetchManifestVersion();
    if (version === null) {
      // 离线时静默保持现状，不打扰用户
      if (this.state.phase === "checking") this.dispatch({ type: "UP_TO_DATE" });
      return;
    }
    if (this.registration?.waiting && version !== CLIENT_VERSION) {
      this.dispatch({ type: "WAITING", version });
    } else if (version === CLIENT_VERSION) {
      this.dispatch({ type: "UP_TO_DATE" });
    }
  }

  /**
   * 用户点击“立即更新”。
   * 正在编辑时不强制刷新，返回 deferred 标记由 UI 提示。
   */
  activate(): ActivateResult {
    if (isEditing()) {
      return { activated: false, deferredByEditing: true };
    }
    const waiting = this.registration?.waiting;
    if (!waiting) {
      // 没有等待中的 worker 时直接刷新，拉到最新资源即可
      window.location.reload();
      return { activated: true, deferredByEditing: false };
    }
    this.dispatch({ type: "ACTIVATE" });
    waiting.postMessage({ type: "SKIP_WAITING" });
    return { activated: true, deferredByEditing: false };
  }
}

export const appUpdater = new AppUpdater();
