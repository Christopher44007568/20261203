import { LitElement, css, html, type TemplateResult } from 'lit';
import { StoreController } from '../state/store-controller.js';
import { uiStyles } from '../styles/ui.js';

/** 新建任务表单；草稿是组件本地状态，模式切换不会清空。 */
export class TaskComposer extends LitElement {
  static styles = [uiStyles, css`
    .composer { display: flex; gap: 10px; }
    .composer-input {
      flex: 1;
      min-width: 0;
      padding: 10px 14px;
      border-radius: var(--radius-sm);
      border: 1px solid var(--border-strong);
      background: rgba(11, 15, 26, 0.55);
      color: var(--text);
      font-size: 13.5px;
      transition: border-color 0.15s ease, box-shadow 0.15s ease;
    }
    .composer-input::placeholder { color: var(--text-faint); }
    .composer-input:focus {
      outline: none;
      border-color: var(--accent);
      box-shadow: 0 0 0 3px rgba(91, 140, 255, 0.18);
    }
  `];

  private readonly storeController = new StoreController(this);
  private draft = '';

  private onInput(event: Event): void {
    this.draft = (event.target as HTMLInputElement).value;
    this.requestUpdate();
  }

  private onSubmit(event: SubmitEvent): void {
    event.preventDefault();
    const value = this.draft;
    if (!value.trim()) return;
    this.storeController.store.submitCreate(value);
    this.draft = '';
    this.requestUpdate();
    const input = this.renderRoot.querySelector<HTMLInputElement>('.composer-input');
    input?.focus();
  }

  render(): TemplateResult {
    return html`
      <form class="composer" @submit=${this.onSubmit}>
        <input
          class="composer-input"
          type="text"
          maxlength="80"
          placeholder="输入新任务，例如：验证恢复后只重试失败操作"
          aria-label="新任务标题"
          .value=${this.draft}
          @input=${this.onInput}
        />
        <button class="btn btn-primary" type="submit" ?disabled=${!this.draft.trim()}>
          ＋ 添加任务
        </button>
      </form>
    `;
  }
}

customElements.define('task-composer', TaskComposer);
