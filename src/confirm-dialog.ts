const CONFIRM_STYLES = /* css */ `
  :host { position: absolute; inset: 0; z-index: 50; display: none; }
  :host(.open) { display: block; }
  .mask {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.35);
  }
  .dialog {
    position: fixed;
    top: 30%;
    left: 50%;
    transform: translateX(-50%);
    min-width: 280px;
    max-width: 420px;
    background: #2b2d34;
    color: #e8eaf0;
    border: 1px solid #14151a;
    border-radius: 8px;
    padding: 16px;
    box-shadow: 0 10px 32px rgba(0, 0, 0, 0.5);
    font: 13px/1.5 system-ui, "PingFang SC", "Microsoft YaHei", sans-serif;
  }
  .msg { margin: 0 0 14px; word-break: break-all; }
  .actions { display: flex; justify-content: flex-end; gap: 8px; }
  button {
    border: 0;
    border-radius: 5px;
    padding: 5px 14px;
    cursor: pointer;
    font-size: 13px;
  }
  .ok { background: #4f8cff; color: #fff; }
  .ok.danger { background: #e5534b; }
  .cancel { background: #3a3d46; color: #d6d9e0; }
`;

/** 轻量确认对话框：ask() 返回 Promise<boolean> */
export class TabConfirm extends HTMLElement {
  private resolver: ((ok: boolean) => void) | null = null;
  private msgEl: HTMLElement;
  private okBtn: HTMLButtonElement;

  constructor() {
    super();
    const root = this.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    style.textContent = CONFIRM_STYLES;
    const mask = document.createElement('div');
    mask.className = 'mask';
    const dialog = document.createElement('div');
    dialog.className = 'dialog';
    dialog.setAttribute('role', 'alertdialog');
    this.msgEl = document.createElement('p');
    this.msgEl.className = 'msg';
    const actions = document.createElement('div');
    actions.className = 'actions';
    const cancel = document.createElement('button');
    cancel.className = 'cancel';
    cancel.textContent = '取消';
    this.okBtn = document.createElement('button');
    this.okBtn.className = 'ok';
    this.okBtn.textContent = '确定';
    actions.append(cancel, this.okBtn);
    dialog.append(this.msgEl, actions);
    root.append(style, mask, dialog);

    mask.addEventListener('click', () => this.finish(false));
    cancel.addEventListener('click', () => this.finish(false));
    this.okBtn.addEventListener('click', () => this.finish(true));
    this.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') this.finish(false);
    });
  }

  ask(message: string, opts: { okText?: string; danger?: boolean } = {}): Promise<boolean> {
    if (this.resolver) this.finish(false);
    this.msgEl.textContent = message;
    this.okBtn.textContent = opts.okText ?? '确定';
    this.okBtn.classList.toggle('danger', !!opts.danger);
    this.classList.add('open');
    this.okBtn.focus();
    return new Promise((resolve) => {
      this.resolver = resolve;
    });
  }

  private finish(ok: boolean): void {
    if (!this.resolver) return;
    const resolve = this.resolver;
    this.resolver = null;
    this.classList.remove('open');
    resolve(ok);
  }
}

if (!customElements.get('tab-confirm')) {
  customElements.define('tab-confirm', TabConfirm);
}
