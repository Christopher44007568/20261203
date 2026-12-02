import { DEFAULT_MIN_SIZE, normalizeMinSize, type Orientation } from './layout.js';

/**
 * `<split-panel>` — a single pane inside a `<split-workspace>`.
 *
 * The panel renders into the workspace's flex track (light DOM on the host)
 * and keeps its own content in a shadow root so panel internals stay
 * encapsulated while the workspace owns the sizing model.
 *
 * Attributes:
 *   name       stable identifier used when saving/restoring layouts
 *   min-size   minimum main-axis size in pixels (default 160)
 */
export class SplitPanel extends HTMLElement {
  static get observedAttributes(): string[] {
    return ['name', 'min-size'];
  }

  #minSize = DEFAULT_MIN_SIZE;

  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this.shadowRoot!.innerHTML = `
      <style>
        :host {
          display: block;
          box-sizing: border-box;
          min-width: 0;
          min-height: 0;
          overflow: auto;
          flex: 0 0 auto;
          background: var(--panel-background, #ffffff);
          color: var(--panel-foreground, #1f2933);
          border: 1px solid var(--panel-border-color, #d9dee3);
          border-radius: 6px;
        }
        :host([orientation='vertical']) {
          width: 100%;
        }
        .content {
          box-sizing: border-box;
          padding: var(--panel-padding, 16px);
          min-width: 0;
        }
      </style>
      <div class="content" part="content">
        <slot></slot>
      </div>
    `;
  }

  connectedCallback(): void {
    if (!this.hasAttribute('role')) {
      this.setAttribute('role', 'group');
    }
    this.#syncLabel();
  }

  attributeChangedCallback(
    name: string,
    oldValue: string | null,
    newValue: string | null,
  ): void {
    if (oldValue === newValue) {
      return;
    }
    if (name === 'min-size') {
      this.#minSize = normalizeMinSize(
        newValue === null ? undefined : Number(newValue),
      );
      this.dispatchEvent(
        new CustomEvent('split-panel-constraint-change', { bubbles: true }),
      );
    } else if (name === 'name') {
      this.#syncLabel();
    }
  }

  get panelId(): string {
    return this.getAttribute('name') ?? '';
  }

  set panelId(value: string) {
    this.setAttribute('name', value);
  }

  get minSize(): number {
    return this.#minSize;
  }

  set minSize(value: number) {
    this.setAttribute('min-size', String(normalizeMinSize(value)));
  }

  get size(): number {
    const orientation = this.#orientation();
    const rect = this.getBoundingClientRect();
    return orientation === 'horizontal' ? rect.width : rect.height;
  }

  applySize(size: number, orientation: Orientation): void {
    if (orientation === 'horizontal') {
      this.style.width = `${Math.round(size)}px`;
      this.style.removeProperty('height');
      this.style.flexBasis = `${Math.round(size)}px`;
    } else {
      this.style.height = `${Math.round(size)}px`;
      this.style.removeProperty('width');
      this.style.flexBasis = `${Math.round(size)}px`;
    }
  }

  #orientation(): Orientation {
    return this.getAttribute('orientation') === 'vertical'
      ? 'vertical'
      : 'horizontal';
  }

  #syncLabel(): void {
    const label = this.getAttribute('label') ?? this.panelId;
    if (label) {
      this.setAttribute('aria-label', label);
    }
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'split-panel': SplitPanel;
  }
}
