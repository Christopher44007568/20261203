/**
 * Coalesces messages for a single polite aria-live region so that a batch of
 * state changes (e.g. refresh + focus move) results in exactly one final
 * announcement per microtask flush, rather than several partial ones.
 */
export class LiveAnnouncer {
  #region: HTMLElement | null = null;
  #pending: string | null = null;
  #scheduled = false;

  attach(region: HTMLElement): void {
    this.#region = region;
    if (this.#pending !== null) this.#flush();
  }

  /** Replace any queued text; the final text is what gets announced. */
  announce(message: string): void {
    this.#pending = message;
    if (this.#scheduled) return;
    this.#scheduled = true;
    queueMicrotask(() => {
      this.#scheduled = false;
      this.#flush();
    });
  }

  #flush(): void {
    if (this.#region === null || this.#pending === null) return;
    // Clear then repopulate so identical repeated messages still re-announce.
    this.#region.textContent = "";
    this.#region.textContent = this.#pending;
    this.#pending = null;
  }
}
