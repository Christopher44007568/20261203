import { LitElement, html, unsafeCSS } from 'lit';
import { unsafeHTML } from 'lit/directives/unsafe-html.js';
import { createRef, ref } from 'lit/directives/ref.js';
import { ClipboardAdapter } from '../clipboard/adapter';
import type {
  ClipboardCapabilities,
  ClipboardContent,
  EditorSurface,
  PasteOutcome,
} from '../clipboard/types';
import { DEMO_HTML, DEMO_SANITIZED, DEMO_TEXT } from '../demo-content';
import { styles } from './clipboard-bridge.styles';

type LoadState = 'idle' | 'busy';

interface Notice {
  tone: 'neutral' | 'success' | 'warning';
  title: string;
  detail: string;
}

const EMPTY_NOTICE: Notice = {
  tone: 'neutral',
  title: '等待剪贴板事件',
  detail: '复制左侧内容，然后点击任一编辑区并按 Ctrl/⌘ + V。',
};

export class ClipboardBridge extends LitElement {
  static styles = [unsafeCSS(styles)];

  private readonly adapter = new ClipboardAdapter({
    permissionGranted: () => this.readPermissionGranted,
    createImageUrl: (blob) => URL.createObjectURL(blob),
  });

  private readonly richEditor = createRef<HTMLDivElement>();
  private readonly codeEditor = createRef<HTMLTextAreaElement>();

  private capabilities: ClipboardCapabilities = {
    supported: false,
    read: false,
    write: false,
    imageRead: false,
    permission: 'unavailable',
  };

  private readPermissionGranted = true;
  private loadState: LoadState = 'idle';
  private notice: Notice = EMPTY_NOTICE;
  private codeValue = '';
  private richWordCount = 0;
  private codeLineCount = 0;
  private lastSource: ClipboardContent | undefined;

  connectedCallback(): void {
    super.connectedCallback();
    void this.refreshCapabilities();
  }

  private async refreshCapabilities(): Promise<void> {
    this.capabilities = await this.adapter.getCapabilities();
    this.requestUpdate();
  }

  private async copyDemo(): Promise<void> {
    this.loadState = 'busy';
    this.requestUpdate();

    const result = await this.adapter.write({
      text: DEMO_TEXT,
      html: DEMO_HTML,
    });

    this.notice = {
      tone: result.ok ? (result.degraded ? 'warning' : 'success') : 'warning',
      title: result.ok ? '演示内容已复制' : '复制未完成',
      detail: result.message,
    };
    this.showToast(result.message);
    this.loadState = 'idle';
    await this.refreshCapabilities();
  }

  private async handlePaste(
    event: ClipboardEvent,
    surface: EditorSurface,
  ): Promise<void> {
    const element =
      surface === 'rich-text' ? this.richEditor.value : this.codeEditor.value;
    if (!element) {
      return;
    }

    const outcome = await this.adapter.paste(event, { surface, element });
    this.acceptOutcome(outcome, surface);
  }

  private async pasteFromApi(surface: EditorSurface): Promise<void> {
    const element =
      surface === 'rich-text' ? this.richEditor.value : this.codeEditor.value;
    if (!element) {
      return;
    }

    this.loadState = 'busy';
    this.requestUpdate();
    element.focus();

    const outcome = await this.adapter.pasteFromClipboard({ surface, element });
    this.acceptOutcome(outcome, surface);
    this.loadState = 'idle';
  }

  private acceptOutcome(outcome: PasteOutcome, surface: EditorSurface): void {
    const inserted = Boolean(
      surface === 'rich-text'
        ? outcome.formatted.html
        : outcome.formatted.text,
    );

    this.lastSource = {
      rawText: '',
      html: outcome.formatted.html ?? '',
      text: outcome.formatted.text,
      images: [],
      source: outcome.source,
      removed: [],
      warnings: [],
    };

    if (surface === 'rich-text') {
      if (this.richEditor.value) {
        this.richWordCount = countWords(
          this.richEditor.value.innerText ?? this.richEditor.value.textContent ?? '',
        );
      }
    } else if (this.codeEditor.value) {
      this.codeValue = this.codeEditor.value.value;
      this.codeLineCount = this.codeValue ? this.codeValue.split('\n').length : 0;
    }

    this.notice = {
      tone: inserted ? (outcome.degraded ? 'warning' : 'success') : 'neutral',
      title: inserted ? `已粘贴到${surfaceLabel(surface)}` : '没有可粘贴内容',
      detail: inserted
        ? `${outcome.formatted.summary}。${outcome.message}`
        : outcome.message,
    };
    this.showToast(this.notice.title);
    this.requestUpdate();
  }

  private updateRichCount(): void {
    const editor = this.richEditor.value;
    this.richWordCount = countWords(editor?.innerText ?? editor?.textContent ?? '');
    this.requestUpdate();
  }

  private updateCodeValue(): void {
    this.codeValue = this.codeEditor.value?.value ?? '';
    this.codeLineCount = this.codeValue ? this.codeValue.split('\n').length : 0;
    this.requestUpdate();
  }

  private clearEditor(surface: EditorSurface): void {
    if (surface === 'rich-text' && this.richEditor.value) {
      this.richEditor.value.replaceChildren();
      this.richWordCount = 0;
    }
    if (surface === 'code' && this.codeEditor.value) {
      this.codeEditor.value.value = '';
      this.codeValue = '';
      this.codeLineCount = 0;
    }
    this.notice = {
      tone: 'neutral',
      title: `${surfaceLabel(surface)}已清空`,
      detail: '可以再次粘贴以验证净化、表格或图片引用。',
    };
    this.requestUpdate();
  }

  private togglePermission(): void {
    this.readPermissionGranted = !this.readPermissionGranted;
    this.capabilities = {
      ...this.capabilities,
      read: this.readPermissionGranted && this.capabilities.supported,
      imageRead: this.readPermissionGranted && this.capabilities.imageRead,
      permission: this.readPermissionGranted
        ? this.capabilities.permission === 'denied'
          ? 'prompt'
          : this.capabilities.permission
        : 'denied',
    };
    this.notice = {
      tone: this.readPermissionGranted ? 'success' : 'warning',
      title: this.readPermissionGranted ? '读取权限已恢复' : '读取权限已撤销',
      detail: this.readPermissionGranted
        ? '可以再次尝试从剪贴板读取。'
        : '异步读取将被跳过；直接按 Ctrl/⌘ + V 仍可粘贴纯文本。',
    };
    this.requestUpdate();
  }

  private showToast(message: string): void {
    const toast = this.renderRoot.querySelector<HTMLElement>('.toast');
    if (!toast) {
      return;
    }
    toast.textContent = message;
    toast.classList.add('is-visible');
    window.setTimeout(() => toast.classList.remove('is-visible'), 3200);
  }

  private get permissionLabel(): string {
    if (!this.readPermissionGranted) {
      return '已撤销（演示）';
    }
    return {
      granted: '已授权',
      denied: '已拒绝',
      prompt: '需要授权',
      unavailable: '不可用',
    }[this.capabilities.permission];
  }

  private get apiLabel(): string {
    if (!this.capabilities.supported) {
      return '粘贴事件模式';
    }
    return this.capabilities.imageRead ? '读写 + 图片' : '基础读写';
  }

  render() {
    return html`
      <main>
        <header class="masthead">
          <a class="brand" href="/" aria-label="Clipboard Bridge 首页">
            <span class="brand-mark" aria-hidden="true">
              <span></span><span></span>
            </span>
            <span>Clipboard Bridge</span>
          </a>
          <span class="build-tag">Lit + TypeScript · v1.0</span>
        </header>

        <section class="hero">
          <div class="eyebrow"><span></span> Safe paste infrastructure</div>
          <h1>Paste anything.<br /><em>Keep only what matters.</em></h1>
          <p class="lede">
            一个可降级的剪贴板适配器。富文本保留语义结构，代码区得到干净的
            Markdown 或纯文本；脚本、隐藏节点和重复内容不会穿过边界。
          </p>
          <div class="hero-actions">
            <button class="button button-primary" @click=${this.copyDemo}>
              <span class="button-icon" aria-hidden="true">${copyIcon()}</span>
              ${this.loadState === 'busy' ? '正在复制…' : '复制演示内容'}
            </button>
            <span class="hero-hint">然后聚焦右侧编辑区，按 Ctrl/⌘ + V</span>
          </div>
        </section>

        <section class="status-strip" aria-label="剪贴板状态">
          <div class="status-item">
            <span class="status-dot ${this.capabilities.supported ? 'ok' : 'warn'}"></span>
            <span><small>Clipboard API</small><strong>${this.apiLabel}</strong></span>
          </div>
          <div class="status-item">
            <span class="status-dot ${this.readPermissionGranted ? 'ok' : 'warn'}"></span>
            <span><small>读取权限</small><strong>${this.permissionLabel}</strong></span>
          </div>
          <div class="status-item">
            <span class="status-dot ok"></span>
            <span><small>净化管线</small><strong>白名单开启</strong></span>
          </div>
          <button class="text-button" @click=${this.togglePermission}>
            ${this.readPermissionGranted ? '撤销读取权限' : '恢复读取权限'}
          </button>
        </section>

        <section class="workspace">
          ${this.renderSourcePanel()}
          <div class="targets">
            ${this.renderRichEditor()}
            ${this.renderCodeEditor()}
          </div>
        </section>

        <section class="notice ${this.notice.tone}" aria-live="polite">
          <span class="notice-mark" aria-hidden="true">${noticeIcon(this.notice.tone)}</span>
          <div>
            <strong>${this.notice.title}</strong>
            <p>${this.notice.detail}</p>
          </div>
          <span class="notice-source">${this.lastSource ? sourceLabel(this.lastSource.source) : 'idle'}</span>
        </section>

        <footer>
          <p>text/plain · text/html · tables · image references</p>
          <p>Everything else is stripped at the boundary.</p>
        </footer>
      </main>
      <div class="toast" role="status"></div>
    `;
  }

  private renderSourcePanel() {
    const tableRows = DEMO_SANITIZED.table
      ? DEMO_SANITIZED.table.rows.length + (DEMO_SANITIZED.table.hasHeader ? 1 : 0)
      : 0;

    return html`
      <article class="panel source-panel">
        <div class="panel-head">
          <div>
            <span class="step">01 / SOURCE</span>
            <h2>剪贴板源</h2>
          </div>
          <span class="safe-badge"><span></span> sanitized</span>
        </div>

        <div class="source-preview" aria-label="净化后的源内容预览">
          ${unsafeHTML(DEMO_SANITIZED.html)}
        </div>

        <div class="source-stats">
          <span>${tableRows} 行表格</span>
          <span>${DEMO_SANITIZED.images.length} 个图片引用</span>
          <span>${DEMO_SANITIZED.removed.length} 项风险已移除</span>
        </div>
        <div class="threat-row">
          ${DEMO_SANITIZED.removed.slice(0, 5).map((item) => html`<code>${item}</code>`)}
        </div>
        <p class="source-note">
          原始 HTML 中包含 <code>&lt;script&gt;</code>、事件处理器和隐藏重复节点；
          复制前会先经过同一套白名单。
        </p>
      </article>
    `;
  }

  private renderRichEditor() {
    return html`
      <article class="panel editor-panel rich-panel">
        <div class="panel-head">
          <div>
            <span class="step">02 / RICH TEXT</span>
            <h2>富文本编辑器</h2>
          </div>
          <span class="format-badge">safe DOM</span>
        </div>
        <div
          class="editor-canvas rich-canvas"
          contenteditable="true"
          role="textbox"
          aria-multiline="true"
          aria-label="富文本粘贴目标"
          spellcheck="false"
          ${ref(this.richEditor)}
          @paste=${(event: ClipboardEvent) => this.handlePaste(event, 'rich-text')}
          @input=${this.updateRichCount}
        ></div>
        <div class="editor-foot">
          <span>${this.richWordCount} words</span>
          <div>
            <button class="mini-button" @click=${() => this.pasteFromApi('rich-text')}>
              API 读取
            </button>
            <button class="mini-button ghost" @click=${() => this.clearEditor('rich-text')}>
              清空
            </button>
          </div>
        </div>
      </article>
    `;
  }

  private renderCodeEditor() {
    return html`
      <article class="panel editor-panel code-panel">
        <div class="panel-head">
          <div>
            <span class="step">03 / CODE</span>
            <h2>代码编辑器</h2>
          </div>
          <span class="format-badge dark">markdown</span>
        </div>
        <textarea
          class="editor-canvas code-canvas"
          aria-label="代码粘贴目标"
          spellcheck="false"
          placeholder="// Paste here — HTML becomes clean text, tables become Markdown."
          .value=${this.codeValue}
          ${ref(this.codeEditor)}
          @paste=${(event: ClipboardEvent) => this.handlePaste(event, 'code')}
          @input=${this.updateCodeValue}
        ></textarea>
        <div class="editor-foot dark">
          <span>${this.codeLineCount} lines</span>
          <div>
            <button class="mini-button dark" @click=${() => this.pasteFromApi('code')}>
              API 读取
            </button>
            <button class="mini-button dark ghost" @click=${() => this.clearEditor('code')}>
              清空
            </button>
          </div>
        </div>
      </article>
    `;
  }
}

function countWords(value: string): number {
  const latinWords = value.match(/[A-Za-z0-9]+(?:['-][A-Za-z0-9]+)*/g) ?? [];
  const cjkCharacters = value.match(/[\u3400-\u9fff]/g) ?? [];
  return latinWords.length + cjkCharacters.length;
}

function surfaceLabel(surface: EditorSurface): string {
  return surface === 'rich-text' ? '富文本' : '代码区';
}

function sourceLabel(source: ClipboardContent['source']): string {
  return {
    'clipboard-api': 'clipboard api',
    'paste-event': 'paste event',
    'text-fallback': 'text fallback',
    empty: 'idle',
  }[source];
}

function copyIcon() {
  return html`
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <rect x="6" y="6" width="10" height="10" rx="2" stroke="currentColor" stroke-width="1.5"/>
      <path d="M4 13H3.5A1.5 1.5 0 0 1 2 11.5v-8A1.5 1.5 0 0 1 3.5 2h8A1.5 1.5 0 0 1 13 3.5V4" stroke="currentColor" stroke-width="1.5"/>
    </svg>
  `;
}

function noticeIcon(tone: Notice['tone']) {
  if (tone === 'success') {
    return html`<svg viewBox="0 0 20 20" fill="none"><path d="m5 10 3 3 7-7" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  }
  if (tone === 'warning') {
    return html`<svg viewBox="0 0 20 20" fill="none"><path d="M10 6v5m0 3h.01" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`;
  }
  return html`<svg viewBox="0 0 20 20" fill="none"><path d="M10 5v5l3 2" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><circle cx="10" cy="10" r="7" stroke="currentColor" stroke-width="1.5"/></svg>`;
}

declare global {
  interface HTMLElementTagNameMap {
    'clipboard-bridge': ClipboardBridge;
  }
}
