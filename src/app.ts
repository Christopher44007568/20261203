import { LitElement, html } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import './command-palette';
import { CommandIndex } from './command-index';
import { createDemoCommands, type DemoActions } from './demo-commands';
import { INITIAL_DOCUMENTS, INITIAL_RECENTS, type DemoDocument } from './demo-data';
import {
  type CommandOutcome,
  type OutcomeTone,
  type PaletteContext,
  type RecentRecord,
  type SearchHit,
} from './model';

const RECENTS_STORAGE_KEY = 'atlas.command-palette.recents.v1';
const MAX_RECENTS = 12;

interface WorkspaceSnapshot {
  documents: DemoDocument[];
  activeDocumentId: string;
  sidebarVisible: boolean;
  focusMode: boolean;
  sortMode: 'updated' | 'title';
}

interface ToastState {
  message: string;
  tone: OutcomeTone;
}

@customElement('atlas-app')
export class AtlasApp extends LitElement {
  @state() private documents: DemoDocument[] = INITIAL_DOCUMENTS.map((document) => ({
    ...document,
  }));
  @state() private activeDocumentId = INITIAL_DOCUMENTS[0].id;
  @state() private sidebarVisible = true;
  @state() private focusMode = false;
  @state() private sortMode: 'updated' | 'title' = 'updated';
  @state() private canUndo = false;
  @state() private canRedo = false;
  @state() private paletteOpen = false;
  @state() private recents: RecentRecord[] = loadRecentRecords();
  @state() private toast: ToastState | undefined;

  private undoStack: WorkspaceSnapshot[] = [];
  private redoStack: WorkspaceSnapshot[] = [];
  private untitledCount = 1;
  private toastTimer: ReturnType<typeof setTimeout> | undefined;
  private boundGlobalKeydown = (event: KeyboardEvent) => this.handleGlobalKeydown(event);
  private readonly commandIndex = new CommandIndex({
    commands: createDemoCommands(this.actions()),
    documents: this.documents,
    recentRecords: this.recents,
  });

  createRenderRoot(): HTMLElement {
    return this;
  }

  connectedCallback(): void {
    super.connectedCallback();
    document.addEventListener('keydown', this.boundGlobalKeydown);
  }

  disconnectedCallback(): void {
    document.removeEventListener('keydown', this.boundGlobalKeydown);
    if (this.toastTimer) clearTimeout(this.toastTimer);
    super.disconnectedCallback();
  }

  private get activeDocument(): DemoDocument | undefined {
    return this.documents.find((document) => document.id === this.activeDocumentId);
  }

  private get paletteContext(): PaletteContext {
    return {
      documents: this.documents,
      activeDocumentId: this.activeDocumentId,
      canUndo: this.canUndo,
      canRedo: this.canRedo,
      sidebarVisible: this.sidebarVisible,
      focusMode: this.focusMode,
      sortMode: this.sortMode,
      selectedCount: 0,
    };
  }

  private actions(): DemoActions {
    return {
      createDocument: () => this.createDocument(),
      duplicateActiveDocument: () => this.duplicateActiveDocument(),
      deleteActiveDocument: () => this.deleteActiveDocument(),
      undo: () => this.undo(),
      redo: () => this.redo(),
      toggleSidebar: () => this.toggleSidebar(),
      toggleFocusMode: () => this.toggleFocusMode(),
      toggleSortMode: () => this.toggleSortMode(),
      exportActiveDocument: () => this.exportActiveDocument(),
      copyActiveDocument: () => this.copyActiveDocument(),
      clearRecentRecords: () => this.clearRecentRecords(),
      resetFocusLayout: () => this.resetFocusLayout(),
    };
  }

  private workspaceSnapshot(): WorkspaceSnapshot {
    return {
      documents: this.documents,
      activeDocumentId: this.activeDocumentId,
      sidebarVisible: this.sidebarVisible,
      focusMode: this.focusMode,
      sortMode: this.sortMode,
    };
  }

  private beginMutation(): void {
    this.undoStack.push(this.workspaceSnapshot());
    this.redoStack = [];
  }

  private finishMutation(): void {
    this.canUndo = this.undoStack.length > 0;
    this.canRedo = this.redoStack.length > 0;
    this.commandIndex.setDocuments(this.documents);
  }

  private applyWorkspace(snapshot: WorkspaceSnapshot): void {
    this.documents = snapshot.documents;
    this.activeDocumentId = snapshot.activeDocumentId;
    this.sidebarVisible = snapshot.sidebarVisible;
    this.focusMode = snapshot.focusMode;
    this.sortMode = snapshot.sortMode;
    this.commandIndex.setDocuments(this.documents);
  }

  private createDocument(): CommandOutcome {
    const sequence = this.untitledCount++;
    const id = `untitled-${sequence}`;
    const nextDocument: DemoDocument = {
      id,
      title: `未命名文档 ${sequence}`,
      subtitle: '从空白开始，按 Cmd+K 查找下一步',
      body: 'untitled draft blank document',
      aliases: ['untitled', 'blank', '未命名', '草稿'],
      keywords: ['new', 'empty'],
      accent: '#f0abfc',
      updatedAt: '刚刚',
      status: '草稿',
      readingTime: '1 分钟',
      sections: [
        {
          heading: '从这里开始',
          body: '写下第一个想法。你可以继续按 Cmd+K（Windows/Linux 为 Ctrl+K）调用命令面板。',
        },
      ],
    };
    this.beginMutation();
    this.documents = [nextDocument, ...this.documents];
    this.activeDocumentId = id;
    this.finishMutation();
    return {
      message: `已创建「${nextDocument.title}」`,
      tone: 'success',
    };
  }

  private duplicateActiveDocument(): CommandOutcome {
    const current = this.activeDocument;
    if (!current) {
      return { message: '没有可复制的文档', tone: 'warning' };
    }
    const id = `copy-${current.id}-${Date.now()}`;
    const copy: DemoDocument = {
      ...current,
      id,
      title: `${current.title}（副本）`,
      subtitle: '当前文档的独立副本',
      aliases: [...(current.aliases ?? []), 'copy', '副本'],
      updatedAt: '刚刚',
    };
    this.beginMutation();
    this.documents = [copy, ...this.documents];
    this.activeDocumentId = id;
    this.finishMutation();
    return { message: `已复制为「${copy.title}」`, tone: 'success' };
  }

  private deleteActiveDocument(): CommandOutcome {
    const current = this.activeDocument;
    if (!current || this.documents.length <= 1) {
      return { message: '当前文档无法删除', tone: 'warning' };
    }
    const index = this.documents.findIndex((document) => document.id === current.id);
    const nextDocuments = this.documents.filter((document) => document.id !== current.id);
    this.beginMutation();
    this.documents = nextDocuments;
    this.activeDocumentId = nextDocuments[Math.max(0, index - 1)].id;
    this.finishMutation();
    return { message: `已删除「${current.title}」`, tone: 'warning' };
  }

  private undo(): CommandOutcome {
    const previous = this.undoStack.pop();
    if (!previous) {
      return { message: '没有可撤销的变更', tone: 'info' };
    }
    this.redoStack.push(this.workspaceSnapshot());
    this.applyWorkspace(previous);
    this.canUndo = this.undoStack.length > 0;
    this.canRedo = true;
    return { message: '已撤销上一次变更', tone: 'info' };
  }

  private redo(): CommandOutcome {
    const next = this.redoStack.pop();
    if (!next) {
      return { message: '没有可重做的变更', tone: 'info' };
    }
    this.undoStack.push(this.workspaceSnapshot());
    this.applyWorkspace(next);
    this.canUndo = true;
    this.canRedo = this.redoStack.length > 0;
    return { message: '已重做上一次撤销', tone: 'success' };
  }

  private toggleSidebar(): CommandOutcome {
    this.beginMutation();
    this.sidebarVisible = !this.sidebarVisible;
    this.finishMutation();
    return {
      message: this.sidebarVisible ? '已显示侧边栏' : '已隐藏侧边栏',
      tone: 'success',
    };
  }

  private toggleFocusMode(): CommandOutcome {
    this.beginMutation();
    this.focusMode = !this.focusMode;
    this.finishMutation();
    return {
      message: this.focusMode ? '已进入专注模式' : '已退出专注模式',
      tone: 'success',
    };
  }

  private toggleSortMode(): CommandOutcome {
    this.beginMutation();
    this.sortMode = this.sortMode === 'updated' ? 'title' : 'updated';
    this.finishMutation();
    return {
      message: this.sortMode === 'updated' ? '已按更新时间排序' : '已按标题排序',
      tone: 'success',
    };
  }

  private resetFocusLayout(): CommandOutcome {
    this.beginMutation();
    this.focusMode = false;
    this.sidebarVisible = true;
    this.finishMutation();
    return { message: '已恢复默认布局', tone: 'success' };
  }

  private async exportActiveDocument(): Promise<CommandOutcome> {
    const current = this.activeDocument;
    if (!current) {
      return { message: '没有可导出的文档', tone: 'warning' };
    }
    const markdown = documentToMarkdown(current);
    try {
      const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `${safeFileName(current.title)}.md`;
      anchor.click();
      URL.revokeObjectURL(url);
      return { message: `已导出「${current.title}」`, tone: 'success' };
    } catch {
      return { message: '当前环境不支持直接下载', tone: 'warning' };
    }
  }

  private async copyActiveDocument(): Promise<CommandOutcome> {
    const current = this.activeDocument;
    if (!current) {
      return { message: '没有可复制的正文', tone: 'warning' };
    }
    try {
      await navigator.clipboard.writeText(documentToMarkdown(current));
      return { message: '正文已复制到剪贴板', tone: 'success' };
    } catch {
      return { message: '剪贴板不可用，请检查浏览器权限', tone: 'warning' };
    }
  }

  private clearRecentRecords(): CommandOutcome {
    this.recents = [];
    this.commandIndex.setRecentRecords([]);
    persistRecentRecords([]);
    return { message: '已清空本地最近记录', tone: 'warning' };
  }

  private handlePaletteSelect = (hit: SearchHit, outcome: CommandOutcome): void => {
    if (hit.entry.kind === 'document' && hit.entry.documentId !== this.activeDocumentId) {
      this.beginMutation();
      this.activeDocumentId = hit.entry.documentId;
      this.finishMutation();
    }
    const remaining = this.recents.filter((record) => record.itemId !== hit.entry.id);
    const nextRecents = [{ itemId: hit.entry.id, at: Date.now() }, ...remaining].slice(
      0,
      MAX_RECENTS,
    );
    this.recents = nextRecents;
    this.commandIndex.setRecentRecords(nextRecents);
    persistRecentRecords(nextRecents);
    this.showToast(outcome);
  };

  private openPalette(): void {
    this.paletteOpen = true;
  }

  private handlePaletteClose = (): void => {
    this.paletteOpen = false;
  };

  private handleGlobalKeydown(event: KeyboardEvent): void {
    if ((event.metaKey || event.ctrlKey) && event.key.toLocaleLowerCase() === 'k') {
      event.preventDefault();
      this.paletteOpen = true;
    }
  }

  private showToast(outcome: CommandOutcome): void {
    this.toast = { message: outcome.message, tone: outcome.tone };
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      this.toast = undefined;
    }, 3600);
  }

  private sortedDocuments(): DemoDocument[] {
    if (this.sortMode === 'title') {
      return [...this.documents].sort((left, right) =>
        left.title.localeCompare(right.title, 'zh-CN'),
      );
    }
    return this.documents;
  }

  private recentEntries(limit = 5) {
    const entries = this.commandIndex.entries();
    return this.recents.slice(0, limit).flatMap((record) => {
      const entry = entries.find((candidate) => candidate.id === record.itemId);
      return entry ? [entry] : [];
    });
  }

  private renderSidebar() {
    const documents = this.sortedDocuments();
    return html`
      <aside class="atlas-sidebar" aria-label="文档导航">
        <div class="sidebar-heading">
          <span class="sidebar-label">工作区</span>
          <span class="sidebar-count">${documents.length} 篇</span>
        </div>
        <nav class="document-list" aria-label="文档列表">
          ${documents.map(
            (document, index) => html`
              <button
                class="document-row ${document.id === this.activeDocumentId ? 'is-active' : ''}"
                aria-current=${document.id === this.activeDocumentId ? 'page' : 'false'}
                @click=${() => {
                  this.activeDocumentId = document.id;
                }}
              >
                <span class="document-index">${String(index + 1).padStart(2, '0')}</span>
                <span class="document-copy">
                  <span class="document-title">${document.title}</span>
                  <span class="document-meta">${document.status} · ${document.updatedAt}</span>
                </span>
                <span
                  class="document-accent"
                  style=${`--document-accent: ${document.accent}`}
                  aria-hidden="true"
                ></span>
              </button>
            `,
          )}
        </nav>
        <div class="sidebar-footer">
          <span class="local-pill"><i></i> 本地已保存</span>
          <button class="command-trigger is-wide" @click=${this.openPalette}>
            <span>命令面板</span>
            <kbd>⌘ K</kbd>
          </button>
        </div>
      </aside>
    `;
  }

  private renderDocument(document: DemoDocument | undefined) {
    if (!document) {
      return html`
        <section class="empty-document">
          <span class="empty-mark">¶</span>
          <h1>选择一篇文档</h1>
          <p>按 <kbd>⌘ K</kbd> 搜索文档标题，或用方向键选择结果。</p>
        </section>
      `;
    }

    return html`
      <article class="document-canvas" aria-labelledby="document-title">
        <div class="document-kicker">
          <span class="status-pill" data-status=${document.status}>${document.status}</span>
          <span>${document.readingTime}阅读</span>
          <span>·</span>
          <span>${document.updatedAt}更新</span>
        </div>
        <h1 id="document-title">${document.title}</h1>
        <p class="document-deck">${document.subtitle}</p>
        <div class="document-byline">
          <span class="avatar">LW</span>
          <span>Lin Wei</span>
          <span class="byline-separator">/</span>
          <span>3 位协作者</span>
        </div>
        <div class="document-rule"></div>
        ${document.sections.map(
          (section, index) => html`
            <section class="document-section">
              <div class="section-number">${String(index + 1).padStart(2, '0')}</div>
              <div>
                <h2>${section.heading}</h2>
                <p class=${index === 0 ? 'lead-paragraph' : ''}>${section.body}</p>
              </div>
            </section>
          `,
        )}
        <aside class="inline-hint">
          <div class="inline-hint-icon" aria-hidden="true">⌘</div>
          <div>
            <strong>不必伸手去拿鼠标</strong>
            <p>
              按 <kbd>⌘ K</kbd> 搜索命令、文档标题和最近记录。高亮项旁会显示执行后的影响。
            </p>
          </div>
        </aside>
      </article>
    `;
  }

  private renderActivity() {
    const recentEntries = this.recentEntries();
    return html`
      <aside class="atlas-activity" aria-label="最近活动">
        <div class="activity-heading">
          <span class="sidebar-label">最近记录</span>
          <span class="activity-dot" aria-hidden="true"></span>
        </div>
        <div class="recent-list">
          ${recentEntries.length > 0
            ? recentEntries.map(
                (entry) => html`
                  <div class="recent-item">
                    <span class="recent-icon" aria-hidden="true"
                      >${entry.kind === 'document' ? '¶' : '⌘'}</span
                    >
                    <span>
                      <strong>${entry.title}</strong>
                      <small>${entry.kind === 'document' ? '文档' : '命令'}</small>
                    </span>
                  </div>
                `,
              )
            : html`<p class="recent-empty">还没有最近操作。执行命令后会出现在这里。</p>`}
        </div>
        <div class="activity-rule"></div>
        <div class="shortcut-card">
          <span class="sidebar-label">键盘</span>
          <div class="shortcut-line"><span>打开面板</span><kbd>⌘ K</kbd></div>
          <div class="shortcut-line"><span>执行高亮项</span><kbd>Enter</kbd></div>
          <div class="shortcut-line"><span>切换范围</span><kbd>Alt 1–6</kbd></div>
          <div class="shortcut-line"><span>关闭面板</span><kbd>Esc</kbd></div>
        </div>
        <p class="activity-note">索引和最近记录都保存在这台设备上。</p>
      </aside>
    `;
  }

  protected render() {
    const document = this.activeDocument;
    const shellClass = [
      'atlas-shell',
      this.focusMode ? 'is-focus-mode' : '',
      this.sidebarVisible ? '' : 'is-sidebar-hidden',
    ]
      .filter(Boolean)
      .join(' ');
    return html`
      <div class=${shellClass}>
        <header class="atlas-topbar">
          <div class="atlas-brand">
            <span class="brand-mark">A</span>
            <span>Atlas</span>
          </div>
          <div class="topbar-path" aria-label="当前文档">
            <span>工作区</span><span>/</span><strong>${document?.title ?? '无文档'}</strong>
          </div>
          <button
            class="command-trigger"
            aria-keyshortcuts="Control+K Meta+K"
            @click=${this.openPalette}
          >
            <span class="command-trigger-icon" aria-hidden="true">⌕</span>
            <span>搜索或执行命令</span>
            <kbd>⌘ K</kbd>
          </button>
          <span class="topbar-avatar" aria-label="当前用户 Lin Wei">LW</span>
        </header>

        <div class="atlas-main">
          ${this.sidebarVisible && !this.focusMode ? this.renderSidebar() : null}
          <main class="atlas-document">${this.renderDocument(document)}</main>
          ${!this.focusMode ? this.renderActivity() : null}
        </div>

        ${this.toast
          ? html`
              <div class="atlas-toast" data-tone=${this.toast.tone} role="status" aria-live="polite">
                <span class="toast-mark" aria-hidden="true"
                  >${this.toast.tone === 'warning' ? '!' : '✓'}</span
                >
                <span>${this.toast.message}</span>
              </div>
            `
          : null}
      </div>

      <command-palette
        .open=${this.paletteOpen}
        .index=${this.commandIndex}
        .context=${this.paletteContext}
        .recentRecords=${this.recents}
        .onSelect=${this.handlePaletteSelect}
        @palette-close=${this.handlePaletteClose}
      ></command-palette>
    `;
  }
}

function loadRecentRecords(): RecentRecord[] {
  try {
    const stored = localStorage.getItem(RECENTS_STORAGE_KEY);
    if (!stored) return INITIAL_RECENTS.map((record) => ({ ...record }));
    const parsed: unknown = JSON.parse(stored);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (record): record is RecentRecord =>
          typeof record === 'object' &&
          record !== null &&
          typeof (record as RecentRecord).itemId === 'string' &&
          typeof (record as RecentRecord).at === 'number',
      )
      .slice(0, MAX_RECENTS);
  } catch {
    return INITIAL_RECENTS.map((record) => ({ ...record }));
  }
}

function persistRecentRecords(records: readonly RecentRecord[]): void {
  try {
    localStorage.setItem(RECENTS_STORAGE_KEY, JSON.stringify(records));
  } catch {
    // The palette still works in memory when storage is unavailable.
  }
}

function documentToMarkdown(document: DemoDocument): string {
  return [
    `# ${document.title}`,
    '',
    `> ${document.subtitle}`,
    '',
    ...document.sections.flatMap((section) => [`## ${section.heading}`, '', section.body, '']),
  ].join('\n');
}

function safeFileName(value: string): string {
  return value.replace(/[\\/:*?"<>|]/g, '-').trim() || 'document';
}
