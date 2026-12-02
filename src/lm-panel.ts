import type { PanelDefault } from "./types.js";

const template = document.createElement("template");
template.innerHTML = `
  <style>
    :host { display: flex; flex-direction: column; min-width: 0; min-height: 0; position: relative; }
    :host([hidden]) { display: none; }
    header { display: flex; align-items: center; gap: .5rem; user-select: none; }
    header .title { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    button { font: inherit; cursor: pointer; }
    .scroll { flex: 1; overflow: auto; min-height: 0; }
    .handle {
      position: absolute; inset-inline-end: -4px; top: 0; bottom: 0; width: 8px;
      cursor: col-resize; touch-action: none; z-index: 1;
    }
    :host([data-last]) .handle { display: none; }
    :host([data-collapsed]) .scroll, :host([data-collapsed]) .handle { display: none; }
  </style>
  <header part="header">
    <span class="title"></span>
    <button type="button" class="toggle" part="toggle" aria-expanded="true">–</button>
  </header>
  <div class="scroll" data-lm-scroll part="scroll"><slot></slot></div>
  <div class="handle" part="handle" aria-hidden="true"></div>
`;

/**
 * <lm-panel> — one memorized region of a layout.
 * Attributes: name (required), size (default flex %), hide-below (breakpoint id),
 * collapsed (default collapsed state), order (default order).
 */
export class LmPanel extends HTMLElement {
  static observedAttributes = ["collapsed"];

  private toggleBtn!: HTMLButtonElement;
  private handle!: HTMLDivElement;
  private scrollEl!: HTMLDivElement;

  connectedCallback(): void {
    if (!this.shadowRoot) {
      this.attachShadow({ mode: "open" }).appendChild(template.content.cloneNode(true));
      this.toggleBtn = this.shadowRoot!.querySelector(".toggle")!;
      this.handle = this.shadowRoot!.querySelector(".handle")!;
      this.scrollEl = this.shadowRoot!.querySelector(".scroll")!;
      this.toggleBtn.addEventListener("click", () => {
        this.dispatchEvent(
          new CustomEvent("lm-panel-toggle", {
            bubbles: true,
            detail: { name: this.panelName, collapsed: !this.isCollapsed },
          }),
        );
      });
      this.handle.addEventListener("pointerdown", (e) => this.startDrag(e));
      this.scrollEl.addEventListener("scroll", () => {
        this.dispatchEvent(
          new CustomEvent("lm-panel-scroll", {
            bubbles: true,
            detail: {
              name: this.panelName,
              scrollTop: this.scrollEl.scrollTop,
              scrollLeft: this.scrollEl.scrollLeft,
            },
          }),
        );
      }, { passive: true });
    }
    this.dataset.lmPanel = "";
    const title = this.shadowRoot!.querySelector(".title");
    if (title) title.textContent = this.getAttribute("label") ?? this.panelName;
  }

  attributeChangedCallback(name: string): void {
    if (name === "collapsed") this.reflectCollapsed();
  }

  get panelName(): string {
    return this.getAttribute("name") ?? "";
  }

  get isCollapsed(): boolean {
    return this.hasAttribute("collapsed");
  }

  get defaults(): PanelDefault {
    return {
      name: this.panelName,
      sizePct: Number(this.getAttribute("size") ?? 0) || 0,
      collapsed: this.hasAttribute("data-default-collapsed"),
      order: Number(this.getAttribute("order") ?? 0) || 0,
      hideBelow: this.getAttribute("hide-below") ?? undefined,
    };
  }

  get scroller(): HTMLElement | null {
    return this.scrollEl ?? null;
  }

  applyCollapsed(collapsed: boolean): void {
    this.toggleAttribute("collapsed", collapsed);
    this.reflectCollapsed();
  }

  private reflectCollapsed(): void {
    const collapsed = this.isCollapsed;
    this.toggleAttribute("data-collapsed", collapsed);
    this.toggleBtn?.setAttribute("aria-expanded", String(!collapsed));
    if (this.toggleBtn) this.toggleBtn.textContent = collapsed ? "+" : "–";
  }

  /** Drag the trailing handle to resize this panel; layout persists the result. */
  private startDrag(e: PointerEvent): void {
    e.preventDefault();
    this.handle.setPointerCapture(e.pointerId);
    const parent = this.parentElement;
    if (!parent) return;
    const parentRect = parent.getBoundingClientRect();
    const move = (ev: PointerEvent): void => {
      const pct = ((ev.clientX - parentRect.left) / parentRect.width) * 100;
      const clamped = Math.min(90, Math.max(5, pct));
      this.dispatchEvent(
        new CustomEvent("lm-panel-resize", {
          bubbles: true,
          detail: { name: this.panelName, sizePct: Math.round(clamped * 10) / 10 },
        }),
      );
    };
    const up = (): void => {
      this.handle.removeEventListener("pointermove", move);
      this.handle.removeEventListener("pointerup", up);
      this.dispatchEvent(new CustomEvent("lm-panel-resize-end", { bubbles: true }));
    };
    this.handle.addEventListener("pointermove", move);
    this.handle.addEventListener("pointerup", up);
  }
}

customElements.define("lm-panel", LmPanel);
