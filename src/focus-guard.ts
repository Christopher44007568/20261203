const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), ' +
  'textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function isVisible(el: Element): boolean {
  if (!(el instanceof HTMLElement)) return false;
  if (el.closest("[hidden], [inert]")) return false;
  return el.getClientRects().length > 0;
}

/**
 * Guarantees focus never lands inside a hidden region:
 *  - hidden panels are made `inert` + `hidden`, removing them from tab order;
 *  - when the environment changes (breakpoint, orientation, zoom) any focus
 *    trapped in a newly hidden panel is moved to the first visible target;
 *  - nested scroll offsets are captured before the move and restored after,
 *    so refocusing never yanks scroll containers around.
 */
export class FocusGuard {
  constructor(private readonly root: HTMLElement) {}

  /** Hard-hide a panel: display:none plus inert so nothing inside is reachable. */
  conceal(panel: HTMLElement): void {
    if (panel.hasAttribute("inert")) return;
    this.captureScroll(panel);
    if (this.containsFocus(panel)) this.evacuateFocus(panel);
    panel.setAttribute("inert", "");
    panel.setAttribute("hidden", "");
    panel.setAttribute("aria-hidden", "true");
  }

  reveal(panel: HTMLElement): void {
    panel.removeAttribute("inert");
    panel.removeAttribute("hidden");
    panel.removeAttribute("aria-hidden");
    this.restoreScroll(panel);
  }

  /** True when document focus currently sits inside `el`. */
  containsFocus(el: HTMLElement): boolean {
    const active = document.activeElement;
    return !!active && (el === active || el.contains(active));
  }

  /**
   * Move focus out of a doomed panel to the first visible focusable element
   * in the layout, else to the layout host itself. Uses preventScroll and
   * restores every nested scroll offset afterwards.
   */
  evacuateFocus(from: HTMLElement): void {
    const scrolls = this.captureAllScrolls();
    const target = this.firstVisibleFocusable() ?? this.root;
    if (!target.hasAttribute("tabindex") && target === this.root) {
      target.setAttribute("tabindex", "-1");
    }
    target.focus({ preventScroll: true });
    this.restoreAllScrolls(scrolls);
    if (from.contains(document.activeElement)) {
      // Last resort: blur so focus returns to <body>, never a hidden node.
      (document.activeElement as HTMLElement | null)?.blur?.();
    }
  }

  /** Re-check after any environment flip; call from the layout orchestrator. */
  audit(): void {
    const active = document.activeElement;
    if (!(active instanceof HTMLElement)) return;
    if (active === document.body) return;
    if (!isVisible(active)) {
      const panel = active.closest<HTMLElement>("[data-lm-panel]");
      this.evacuateFocus(panel ?? active);
    }
  }

  private firstVisibleFocusable(): HTMLElement | null {
    for (const el of this.root.querySelectorAll<HTMLElement>(FOCUSABLE)) {
      if (isVisible(el)) return el;
    }
    return null;
  }

  private captureScroll(panel: HTMLElement): void {
    const scroller = panel.querySelector<HTMLElement>("[data-lm-scroll]");
    if (!scroller) return;
    panel.dataset.lmScrollTop = String(scroller.scrollTop);
    panel.dataset.lmScrollLeft = String(scroller.scrollLeft);
  }

  private restoreScroll(panel: HTMLElement): void {
    const scroller = panel.querySelector<HTMLElement>("[data-lm-scroll]");
    if (!scroller) return;
    const top = Number(panel.dataset.lmScrollTop ?? 0);
    const left = Number(panel.dataset.lmScrollLeft ?? 0);
    scroller.scrollTop = top;
    scroller.scrollLeft = left;
  }

  private captureAllScrolls(): Array<[HTMLElement, number, number]> {
    const out: Array<[HTMLElement, number, number]> = [];
    for (const s of this.root.querySelectorAll<HTMLElement>("[data-lm-scroll]")) {
      out.push([s, s.scrollTop, s.scrollLeft]);
    }
    return out;
  }

  private restoreAllScrolls(scrolls: Array<[HTMLElement, number, number]>): void {
    for (const [el, top, left] of scrolls) {
      el.scrollTop = top;
      el.scrollLeft = left;
    }
  }
}
