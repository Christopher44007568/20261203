import { deltaFromKey, type Orientation } from './layout.js';

export interface DividerResizeDetail {
  divider: SplitDivider;
  /** Signed pixel delta along the main axis, already RTL-adjusted. */
  delta: number;
  /** True while a pointer drag is in progress. */
  dragging: boolean;
}

export interface DividerResetDetail {
  divider: SplitDivider;
}

/**
 * `<split-divider>` — the interactive handle between two panels.
 *
 * It is a focusable `separator` with full keyboard support (arrow keys,
 * Home/End), pointer dragging with touch support, and double-click reset.
 * All geometry decisions live in the workspace; the divider only emits
 * intent events.
 */
export class SplitDivider extends HTMLElement {
  static get observedAttributes(): string[] {
    return ['orientation', 'disabled'];
  }

  #pointerId: number | null = null;
  #lastPosition = 0;
  #orientation: Orientation = 'horizontal';

  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this.shadowRoot!.innerHTML = `
      <style>
        :host {
          display: flex;
          align-items: center;
          justify-content: center;
          flex: 0 0 auto;
          outline: none;
          touch-action: none;
          cursor: col-resize;
          --divider-thickness: 8px;
          --divider-color: transparent;
          --divider-active-color: #2f6fdb;
        }
        :host([orientation='vertical']) {
          cursor: row-resize;
        }
        .hit-area {
          position: relative;
          width: 100%;
          height: 100%;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .grip {
          border-radius: 999px;
          background: var(--divider-color);
          transition: background-color 120ms ease;
        }
        :host([orientation='horizontal']) .grip {
          width: 2px;
          height: 36px;
        }
        :host([orientation='vertical']) .grip {
          width: 36px;
          height: 2px;
        }
        :host(:hover) .grip,
        :host([data-dragging='true']) .grip {
          background: var(--divider-active-color);
        }
        :host(:focus-visible) .hit-area::after {
          content: '';
          position: absolute;
          border-radius: 999px;
          border: 2px solid var(--divider-active-color);
        }
        :host([orientation='horizontal']:focus-visible) .hit-area::after {
          width: 4px;
          height: 44px;
        }
        :host([orientation='vertical']:focus-visible) .hit-area::after {
          width: 44px;
          height: 4px;
        }
        @media (prefers-reduced-motion: reduce) {
          .grip {
            transition: none;
          }
        }
      </style>
      <div class="hit-area">
        <div class="grip" aria-hidden="true"></div>
      </div>
    `;
  }

  connectedCallback(): void {
    this.setAttribute('role', 'separator');
    this.setAttribute('tabindex', '0');
    if (!this.hasAttribute('aria-orientation')) {
      this.setAttribute('aria-orientation', this.#orientation);
    }
    this.addEventListener('pointerdown', this.#onPointerDown);
    this.addEventListener('dblclick', this.#onDoubleClick);
    this.addEventListener('keydown', this.#onKeyDown);
  }

  disconnectedCallback(): void {
    this.removeEventListener('pointerdown', this.#onPointerDown);
    this.removeEventListener('dblclick', this.#onDoubleClick);
    this.removeEventListener('keydown', this.#onKeyDown);
    if (this.#pointerId !== null) {
      this.#endDrag();
    }
  }

  attributeChangedCallback(name: string): void {
    if (name === 'orientation') {
      this.#orientation =
        this.getAttribute('orientation') === 'vertical'
          ? 'vertical'
          : 'horizontal';
      this.setAttribute('aria-orientation', this.#orientation);
    }
  }

  set index(value: number) {
    this.dataset.index = String(value);
  }

  get index(): number {
    return Number(this.dataset.index ?? -1);
  }

  setAdjacentLabels(leading: string, trailing: string): void {
    this.setAttribute(
      'aria-label',
      `Resize between ${leading} and ${trailing}`,
    );
    this.setAttribute('aria-valuetext', '');
  }

  setValueText(text: string): void {
    this.setAttribute('aria-valuetext', text);
  }

  #onPointerDown = (event: PointerEvent): void => {
    if (event.button !== 0) {
      return;
    }
    event.preventDefault();
    this.#pointerId = event.pointerId;
    this.setPointerCapture?.(event.pointerId);
    this.#lastPosition = this.#axisPosition(event);
    this.dataset.dragging = 'true';
    this.dispatchEvent(new CustomEvent('split-drag-start', { bubbles: true }));
    this.addEventListener('pointermove', this.#onPointerMove);
    this.addEventListener('pointerup', this.#onPointerUp);
    this.addEventListener('pointercancel', this.#onPointerUp);
  };

  #onPointerMove = (event: PointerEvent): void => {
    if (event.pointerId !== this.#pointerId) {
      return;
    }
    const position = this.#axisPosition(event);
    const delta = position - this.#lastPosition;
    this.#lastPosition = position;
    if (delta !== 0) {
      this.#emitResize(delta, true);
    }
  };

  #onPointerUp = (event: PointerEvent): void => {
    if (event.pointerId !== this.#pointerId) {
      return;
    }
    this.#endDrag();
  };

  #endDrag(): void {
    const pointerId = this.#pointerId;
    this.#pointerId = null;
    delete this.dataset.dragging;
    this.removeEventListener('pointermove', this.#onPointerMove);
    this.removeEventListener('pointerup', this.#onPointerUp);
    this.removeEventListener('pointercancel', this.#onPointerUp);
    if (
      pointerId !== null &&
      this.hasPointerCapture?.(pointerId)
    ) {
      this.releasePointerCapture?.(pointerId);
    }
    this.dispatchEvent(new CustomEvent('split-drag-end', { bubbles: true }));
  }

  #onDoubleClick = (event: MouseEvent): void => {
    event.preventDefault();
    const detail: DividerResetDetail = { divider: this };
    this.dispatchEvent(
      new CustomEvent('split-divider-reset', { bubbles: true, detail }),
    );
  };

  #onKeyDown = (event: KeyboardEvent): void => {
    const direction = this.#direction();
    const delta = deltaFromKey(
      event.key,
      this.#orientation,
      direction,
      event.shiftKey,
    );
    if (delta === null) {
      return;
    }
    event.preventDefault();
    this.#emitResize(delta, false);
  };

  #emitResize(delta: number, dragging: boolean): void {
    const detail: DividerResizeDetail = { divider: this, delta, dragging };
    this.dispatchEvent(
      new CustomEvent('split-divider-resize', { bubbles: true, detail }),
    );
  }

  #axisPosition(event: PointerEvent): number {
    return this.#orientation === 'horizontal' ? event.clientX : event.clientY;
  }

  #direction(): 'ltr' | 'rtl' {
    return getComputedStyle(this).direction === 'rtl' ? 'rtl' : 'ltr';
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'split-divider': SplitDivider;
  }
}
