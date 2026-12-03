import { LitElement, html, type TemplateResult } from 'lit';
import { customElement, property, query } from 'lit/decorators.js';
import { DOCUMENT_TITLE } from '../core/document-data';
import { countNodes } from '../core/outline-model';
import { headingLevelForDepth, type OutlineNode } from '../core/types';
import { documentStyles } from '../styles';

interface ActiveChangeDetail {
  id: string;
}

@customElement('document-view')
export class DocumentView extends LitElement {
  static styles = documentStyles;

  @property({ type: Array })
  roots: OutlineNode[] = [];

  @property({ type: String })
  activeId = '';

  @query('.document-scroll')
  private scrollContainer!: HTMLDivElement;

  private scrollFrame = 0;

  disconnectedCallback(): void {
    super.disconnectedCallback();
    if (this.scrollFrame) cancelAnimationFrame(this.scrollFrame);
  }

  scrollToNode(id: string): boolean {
    const container = this.scrollContainer;
    const heading = this.renderRoot.querySelector<HTMLElement>(
      `[data-testid="doc-heading"][data-node-id="${id}"]`,
    );
    if (!container || !heading) return false;

    const containerRect = container.getBoundingClientRect();
    const headingRect = heading.getBoundingClientRect();
    const targetTop = container.scrollTop + (headingRect.top - containerRect.top) - 20;
    container.scrollTop = Math.max(0, targetTop);
    return true;
  }

  private computeActiveId(): string | null {
    const container = this.scrollContainer;
    if (!container) return null;

    const headings = Array.from(
      this.renderRoot.querySelectorAll<HTMLElement>('[data-testid="doc-heading"]'),
    );
    if (headings.length === 0) return null;

    const containerRect = container.getBoundingClientRect();
    const activationOffset = 32;
    let activeId: string | null = null;

    for (const heading of headings) {
      const headingRect = heading.getBoundingClientRect();
      const relativeTop = headingRect.top - containerRect.top + container.scrollTop;
      if (relativeTop <= container.scrollTop + activationOffset) {
        activeId = heading.dataset.nodeId ?? null;
      } else {
        break;
      }
    }
    return activeId;
  }

  private readonly handleScroll = (): void => {
    if (this.scrollFrame) cancelAnimationFrame(this.scrollFrame);
    this.scrollFrame = requestAnimationFrame(() => {
      this.scrollFrame = 0;
      const activeId = this.computeActiveId();
      if (activeId && activeId !== this.activeId) {
        this.dispatchEvent(
          new CustomEvent<ActiveChangeDetail>('active-change', {
            detail: { id: activeId },
            bubbles: true,
            composed: true,
          }),
        );
      }
    });
  };

  private handleAnchorClick(id: string, event: MouseEvent): void {
    event.preventDefault();
    this.scrollToNode(id);
    this.dispatchEvent(
      new CustomEvent<ActiveChangeDetail>('active-change', {
        detail: { id },
        bubbles: true,
        composed: true,
      }),
    );
  }

  private renderHeading(node: OutlineNode, depth: number, active: boolean): TemplateResult {
    const level = headingLevelForDepth(depth);
    const className = `doc-heading${active ? ' is-active' : ''}`;
    const headingId = `doc-heading-${node.id}`;
    const content = html`
      <a
        class="heading-anchor"
        href=${`#${headingId}`}
        aria-label=${`定位到 ${node.title}`}
        @click=${(event: MouseEvent) => this.handleAnchorClick(node.id, event)}
      >#</a>
      <span class="heading-text">${node.title}</span>
    `;

    switch (level) {
      case 1:
        return html`<h1 class=${className} data-testid="doc-heading" data-node-id=${node.id} id=${headingId}>${content}</h1>`;
      case 2:
        return html`<h2 class=${className} data-testid="doc-heading" data-node-id=${node.id} id=${headingId}>${content}</h2>`;
      case 3:
        return html`<h3 class=${className} data-testid="doc-heading" data-node-id=${node.id} id=${headingId}>${content}</h3>`;
      case 4:
        return html`<h4 class=${className} data-testid="doc-heading" data-node-id=${node.id} id=${headingId}>${content}</h4>`;
      case 5:
        return html`<h5 class=${className} data-testid="doc-heading" data-node-id=${node.id} id=${headingId}>${content}</h5>`;
      default:
        return html`<h6 class=${className} data-testid="doc-heading" data-node-id=${node.id} id=${headingId}>${content}</h6>`;
    }
  }

  private renderNode(node: OutlineNode, depth: number): TemplateResult {
    const active = node.id === this.activeId;
    return html`
      <section class="doc-node" data-node-id=${node.id}>
        ${this.renderHeading(node, depth, active)}
        ${node.paragraphs.map(
          (paragraph) => html`<p class="doc-paragraph" data-testid="doc-paragraph">${paragraph}</p>`,
        )}
        ${node.children.map((child) => this.renderNode(child, depth + 1))}
      </section>
    `;
  }

  render(): TemplateResult {
    const total = countNodes(this.roots);
    return html`
      <div class="document-card">
        <div
          class="document-scroll"
          data-testid="document-scroll"
          @scroll=${this.handleScroll}
        >
          <article class="document-article" data-testid="document-body">
            <header class="document-hero">
              <p class="document-eyebrow">Lit · TypeScript · Outline Sync</p>
              <h1 class="document-title">${DOCUMENT_TITLE}</h1>
              <p class="document-subtitle">
                左侧大纲支持多级折叠、标题搜索、拖放跨级调整和键盘操作；点击或用方向键选择标题后，
                正文会精确滚动到对应位置。拖动改变树层级时，正文标题标签与缩进语义会同步更新。
              </p>
            </header>
            ${this.roots.map((root) => this.renderNode(root, 0))}
            <footer class="reading-footer" data-testid="document-footer">
              本文档包含 ${total} 个可定位标题。所有节点 ID 在折叠、过滤、拖动和层级变化后保持稳定，
              因此“搜索结果 → 点击 → 清空查询”仍能回到同一个原始标题。
            </footer>
          </article>
        </div>
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'document-view': DocumentView;
  }
}
