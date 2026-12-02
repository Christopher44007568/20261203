import type { ErrorStore } from '../core/store';
import launcherStyles from './launcher.css?inline';

/**
 * 抽屉触发按钮：带未读次数角标。
 * 本身只负责展示与点击，不持有错误数据。
 */
export class ErrorLauncherElement extends HTMLElement {
  private root: ShadowRoot;
  private _store: ErrorStore | null = null;
  private unsubscribers: Array<() => void> = [];

  constructor() {
    super();
    this.root = this.attachShadow({ mode: 'open' });
  }

  connectedCallback(): void {
    this.root.innerHTML = `
      <style>${launcherStyles}</style>
      <button type="button" class="launcher" aria-haspopup="dialog" aria-label="打开错误审阅抽屉">
        <span class="icon" aria-hidden="true">⚠</span>
        <span class="label">错误审阅</span>
        <span class="badge" hidden>0</span>
      </button>`;
    this.root.querySelector('button')?.addEventListener('click', () => {
      this.dispatchEvent(new CustomEvent('error-inspector-open', {
        bubbles: true,
        composed: true
      }));
    });
    if (this._store) this.subscribeStore();
    this.updateBadge();
  }

  disconnectedCallback(): void {
    this.unsubscribers.forEach((off) => off());
    this.unsubscribers = [];
  }

  get store(): ErrorStore | null {
    return this._store;
  }

  set store(store: ErrorStore | null) {
    this.unsubscribers.forEach((off) => off());
    this.unsubscribers = [];
    this._store = store;
    if (this.isConnected && store) this.subscribeStore();
    this.updateBadge();
  }

  private subscribeStore(): void {
    if (!this._store) return;
    this.unsubscribers.push(
      this._store.on('add', () => this.updateBadge()),
      this._store.on('read', () => this.updateBadge()),
      this._store.on('clear', () => this.updateBadge())
    );
  }

  private updateBadge(): void {
    const badge = this.root.querySelector<HTMLElement>('.badge');
    if (!badge || !this._store) return;
    const count = this._store.getUnreadCount();
    badge.textContent = count > 99 ? '99+' : String(count);
    badge.hidden = count === 0;
  }
}
