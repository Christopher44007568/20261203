import {
  css,
  html,
  LitElement,
  type PropertyValues,
} from 'lit';
import { customElement, property, query } from 'lit/decorators.js';
import type { NoteItem } from './data';

interface NoteHeightDetail {
  id: string;
  height: number;
}

const NUMBER_GLYPHS = ['01', '02', '03', '04', '05', '06', '07', '08', '09'];

@customElement('note-card')
export class NoteCard extends LitElement {
  @property({ attribute: false })
  item!: NoteItem;

  @query('.card')
  private cardElement!: HTMLElement;

  private observer?: ResizeObserver;
  private lastHeight = -1;

  static styles = css`
    :host {
      display: block;
      min-width: 0;
      font-family: Arial, Helvetica, sans-serif;
      color: #1d2925;
    }

    .card {
      overflow: hidden;
      border: 1px solid #c8c2b8;
      background: #fbf8f1;
      box-shadow: 0 1px 0 rgb(29 41 37 / 5%);
      transition: box-shadow 180ms ease;
    }

    .card:hover {
      box-shadow: 0 10px 30px rgb(29 41 37 / 10%);
      z-index: 2;
    }

    .cover {
      position: relative;
      overflow: hidden;
      background: var(--tone);
      border-bottom: 1px solid #c8c2b8;
      isolation: isolate;
    }

    .cover::before {
      position: absolute;
      inset: 0;
      z-index: -1;
      content: '';
      opacity: 0.22;
      background-image:
        linear-gradient(rgb(28 43 38 / 44%) 1px, transparent 1px),
        linear-gradient(90deg, rgb(28 43 38 / 44%) 1px, transparent 1px);
      background-size: 22px 22px;
    }

    .cover::after {
      position: absolute;
      right: -80px;
      bottom: -110px;
      width: 260px;
      height: 260px;
      content: '';
      border: 2px solid rgb(27 43 37 / 70%);
      border-radius: 50%;
      box-shadow:
        0 0 0 26px rgb(27 43 37 / 10%),
        0 0 0 68px rgb(27 43 37 / 8%);
    }

    .tag,
    .date {
      position: absolute;
      top: 14px;
      z-index: 2;
      padding: 4px 7px;
      border: 1px solid rgb(25 40 35 / 75%);
      background: rgb(249 245 236 / 12%);
      color: #1c2b26;
      font-family: 'Courier New', monospace;
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.08em;
      line-height: 1;
    }

    .tag {
      left: 14px;
    }

    .date {
      right: 14px;
    }

    .glyph {
      position: absolute;
      bottom: 7%;
      left: 5%;
      z-index: 1;
      color: #1e3b34;
      font-family: Georgia, 'Times New Roman', serif;
      font-size: clamp(78px, 8.2vw, 126px);
      line-height: 0.82;
      letter-spacing: -0.09em;
      opacity: 0.9;
    }

    .glyph-echo {
      position: absolute;
      right: 9%;
      bottom: 13%;
      z-index: 0;
      color: rgb(251 248 241 / 35%);
      font-family: Georgia, 'Times New Roman', serif;
      font-size: clamp(54px, 5vw, 76px);
      letter-spacing: -0.08em;
    }

    .art {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      color: rgb(30 50 43 / 72%);
      mix-blend-mode: multiply;
    }

    .body {
      padding: 14px 15px 15px;
    }

    .meta {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 12px;
      min-height: 16px;
      color: #4f5b55;
      font-family: 'Courier New', monospace;
      font-size: 9px;
      letter-spacing: 0.07em;
      text-transform: uppercase;
    }

    .author {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .number {
      flex: none;
    }

    h2 {
      margin: 6px 0 7px;
      font-family: 'Songti SC', 'Noto Serif SC', Georgia, serif;
      font-size: 23px;
      font-weight: 500;
      letter-spacing: -0.03em;
      line-height: 1.18;
    }

    .excerpt {
      margin: 0;
      color: #4e5852;
      font-family: 'Songti SC', 'Noto Serif SC', serif;
      font-size: 12px;
      line-height: 1.62;
    }

    .extra {
      margin: 12px 0 0;
      padding-top: 10px;
      border-top: 1px dashed #cbc4b8;
      color: #5a625d;
      font-family: 'Songti SC', 'Noto Serif SC', serif;
      font-size: 11px;
      line-height: 1.6;
    }

    .extra-label {
      display: block;
      margin-bottom: 3px;
      color: #8d3d27;
      font-family: 'Courier New', monospace;
      font-size: 8px;
      letter-spacing: 0.12em;
    }

    .footer {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      margin-top: 13px;
      padding-top: 10px;
      border-top: 1px solid #d7d1c6;
      color: #3e4a45;
      font-family: 'Courier New', monospace;
      font-size: 9px;
      letter-spacing: 0.13em;
    }

    .expand {
      display: inline-grid;
      width: 17px;
      height: 17px;
      place-items: center;
      border: 1px solid #8f928a;
      border-radius: 50%;
      color: #2a3530;
      font-family: Arial, sans-serif;
      font-size: 10px;
      font-weight: 700;
    }

    .card[data-expanded='true'] .expand {
      border-color: #b74c2b;
      background: #b74c2b;
      color: #fbf8f1;
    }

    @media (prefers-reduced-motion: reduce) {
      .card {
        transition: none;
      }
    }
  `;

  protected firstUpdated(): void {
    this.observer = new ResizeObserver(() => this.reportHeight());
    this.observer.observe(this.cardElement);
    this.reportHeight();
  }

  protected updated(changed: PropertyValues<this>): void {
    if (changed.has('item') && this.observer) {
      this.reportHeight();
    }
  }

  disconnectedCallback(): void {
    this.observer?.disconnect();
    this.observer = undefined;
    super.disconnectedCallback();
  }

  private reportHeight(): void {
    if (!this.cardElement) {
      return;
    }

    const height = Math.round(this.cardElement.getBoundingClientRect().height);
    if (height <= 0 || Math.abs(height - this.lastHeight) < 1) {
      return;
    }

    this.lastHeight = height;
    this.dispatchEvent(
      new CustomEvent<NoteHeightDetail>('note-height', {
        detail: { id: this.item.id, height },
        bubbles: true,
        composed: true,
      }),
    );
  }

  protected render() {
    const item = this.item;
    const glyph = NUMBER_GLYPHS[(item.number - 1) % NUMBER_GLYPHS.length];
    const secondary = String(item.number + 11).padStart(3, '0');
    return html`
      <article
        class="card"
        data-expanded=${item.expanded ? 'true' : 'false'}
        data-note-id=${item.id}
        style="--tone: ${toneColor(item.tone)}"
      >
        <div class="cover" style="height: ${item.coverHeight}px">
          <svg class="art" viewBox="0 0 320 260" aria-hidden="true">
            <path d="M-28 247 C 72 96, 173 102, 341 24" fill="none" stroke="currentColor" stroke-width="1.2" />
            <path d="M43 -22 L 255 281" fill="none" stroke="currentColor" stroke-width="2" opacity=".55" />
            <path d="M-34 164 Q 117 61 363 215" fill="none" stroke="currentColor" stroke-width="1" opacity=".5" />
            <circle cx="272" cy="69" r="46" fill="none" stroke="currentColor" stroke-width="1.4" />
          </svg>
          <span class="tag">${item.kind}</span>
          <span class="date">${item.date}</span>
          <span class="glyph-echo" aria-hidden="true">${secondary}</span>
          <span class="glyph" aria-hidden="true">${glyph}</span>
        </div>
        <div class="body">
          <div class="meta">
            <span class="author">${item.author}</span>
            <span class="number">NO. ${String(item.number).padStart(3, '0')}</span>
          </div>
          <h2>${item.title}</h2>
          <p class="excerpt">${item.excerpt}</p>
          ${item.expanded
            ? html`<p class="extra">
                <span class="extra-label">HEIGHT PROBE / 2 LINES</span>
                高度探针已追加两行。布局引擎重新测量并重排，但视口中的锚点保持不动。
              </p>`
            : null}
          <div class="footer">
            <span>${item.kindEn} — ${item.date}</span>
            <span class="expand" aria-label=${item.expanded ? '收起' : '展开'}>${item.expanded ? '−' : '+'}</span>
          </div>
        </div>
      </article>
    `;
  }
}

function toneColor(tone: NoteItem['tone']): string {
  switch (tone) {
    case 'coral':
      return '#d87d65';
    case 'sage':
      return '#a4b7a5';
    case 'slate':
      return '#8ea2b5';
    case 'rose':
      return '#c39292';
    case 'sand':
      return '#d3c3a3';
    default:
      return '#d9bd74';
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'note-card': NoteCard;
  }
}
