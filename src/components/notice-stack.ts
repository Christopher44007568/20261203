import { LitElement, css, html, type TemplateResult } from 'lit';
import { StoreController } from '../state/store-controller.js';
import type { Notice, NoticeTone } from '../state/state-types.js';

const TONE_ICON: Record<NoticeTone, string> = {
  info: 'ℹ',
  success: '✓',
  warn: '!',
  error: '×',
};

/** 全局通知栈：切换模式、取消在途、恢复结果都在此显式告知。 */
export class NoticeStack extends LitElement {
  static styles = css`
    :host {
      position: fixed;
      bottom: 18px;
      right: 16px;
      z-index: 60;
      display: flex;
      flex-direction: column;
      gap: 10px;
      width: min(380px, calc(100vw - 32px));
      pointer-events: none;
    }
    .notice {
      pointer-events: auto;
      display: flex;
      align-items: flex-start;
      gap: 10px;
      padding: 12px 12px 12px 14px;
      border-radius: 12px;
      border: 1px solid var(--border-strong, #3a4a6e);
      background: rgba(23, 30, 46, 0.96);
      backdrop-filter: blur(10px);
      box-shadow: 0 16px 40px rgba(0, 0, 0, 0.45);
      color: var(--text, #e8edf7);
      font-size: 12.5px;
      line-height: 1.6;
      animation: notice-in 0.22s ease-out;
    }
    @keyframes notice-in {
      from { opacity: 0; transform: translateY(8px) scale(0.98); }
      to { opacity: 1; transform: none; }
    }
    .notice-icon {
      width: 20px;
      height: 20px;
      border-radius: 50%;
      display: grid;
      place-items: center;
      font-size: 12px;
      font-weight: 800;
      flex: none;
      margin-top: 1px;
    }
    .notice[data-tone='info'] .notice-icon { color: #38bdf8; background: rgba(56, 189, 248, 0.15); }
    .notice[data-tone='success'] .notice-icon { color: #34d399; background: rgba(52, 211, 153, 0.15); }
    .notice[data-tone='warn'] .notice-icon { color: #fbbf24; background: rgba(251, 191, 36, 0.15); }
    .notice[data-tone='error'] .notice-icon { color: #f87171; background: rgba(248, 113, 113, 0.15); }
    .notice-text { flex: 1; }
    .notice-close {
      appearance: none;
      border: 0;
      background: transparent;
      color: var(--text-faint, #6b7896);
      cursor: pointer;
      font-size: 15px;
      line-height: 1;
      padding: 2px 4px;
      border-radius: 6px;
    }
    .notice-close:hover { color: var(--text, #e8edf7); background: rgba(255, 255, 255, 0.08); }
  `;

  private readonly storeController = new StoreController(this);

  private renderNotice(notice: Notice): TemplateResult {
    return html`
      <div class="notice" data-tone=${notice.tone} role="status">
        <span class="notice-icon" aria-hidden="true">${TONE_ICON[notice.tone]}</span>
        <span class="notice-text">${notice.text}</span>
        <button
          type="button"
          class="notice-close"
          aria-label="关闭通知"
          @click=${() => this.storeController.store.dismissNotice(notice.id)}
        >×</button>
      </div>
    `;
  }

  render(): TemplateResult {
    const { notices } = this.storeController.store.snapshot;
    return html`${notices.map((notice) => this.renderNotice(notice))}`;
  }
}

customElements.define('notice-stack', NoticeStack);
