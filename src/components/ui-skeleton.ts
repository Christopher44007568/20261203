/**
 * 通用骨架块。尺寸由 CSS 变量/外部布局决定，与真实内容占位一致，
 * 因此骨架显示与隐藏都不会引起布局位移（CLS = 0）。
 */

const TEMPLATE = document.createElement("template");
TEMPLATE.innerHTML = `
  <style>
    :host {
      display: block;
      width: var(--skeleton-width, 100%);
      height: var(--skeleton-height, 1em);
      border-radius: var(--skeleton-radius, 6px);
      background: var(--skeleton-base, #e6e8ec);
      overflow: hidden;
      position: relative;
      contain: layout paint;
    }
    :host([active])::after {
      content: "";
      position: absolute;
      inset: 0;
      transform: translateX(-100%);
      background: linear-gradient(
        90deg,
        transparent 0%,
        var(--skeleton-shine, rgba(255, 255, 255, 0.65)) 50%,
        transparent 100%
      );
      animation: skeleton-shimmer 1.2s ease-in-out infinite;
    }
    @keyframes skeleton-shimmer {
      100% {
        transform: translateX(100%);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      :host([active])::after {
        animation: none;
      }
    }
  </style>
`;

export class UiSkeleton extends HTMLElement {
  static get observedAttributes(): string[] {
    return ["active", "width", "height", "radius"];
  }

  constructor() {
    super();
    const root = this.attachShadow({ mode: "open" });
    root.append(TEMPLATE.content.cloneNode(true));
  }

  attributeChangedCallback(
    name: string,
    oldValue: string | null,
    newValue: string | null
  ): void {
    if (oldValue === newValue) {
      return;
    }
    if (name === "width" || name === "height" || name === "radius") {
      const cssName =
        name === "width"
          ? "--skeleton-width"
          : name === "height"
            ? "--skeleton-height"
            : "--skeleton-radius";
      if (newValue === null) {
        this.style.removeProperty(cssName);
      } else {
        this.style.setProperty(cssName, newValue);
      }
    }
  }
}

export function defineUiSkeleton(): void {
  if (!customElements.get("ui-skeleton")) {
    customElements.define("ui-skeleton", UiSkeleton);
  }
}
