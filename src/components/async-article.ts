import type { ArticleListItem, ArticleStreamFetcher } from "../api/article.js";
import { LoadController } from "../core/load-controller.js";
import {
  captureScrollAnchor,
  restoreScrollAnchor,
  type ScrollAnchorSnapshot
} from "../core/scroll-anchor.js";
import { defineUiSkeleton } from "./ui-skeleton.js";

const TEMPLATE = document.createElement("template");
TEMPLATE.innerHTML = `
  <style>
    :host {
      display: block;
      box-sizing: border-box;
      font-family: system-ui, -apple-system, "Segoe UI", sans-serif;
      color: #1f2430;
      --row-gap: 14px;
      --line-gap: 8px;
    }
    *, *::before, *::after { box-sizing: inherit; }

    .panel {
      border: 1px solid #d9dce3;
      border-radius: 12px;
      background: #fff;
      padding: 20px;
    }
    .panel__header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      min-height: 2.25rem;
    }
    .panel__title {
      margin: 0;
      font-size: 1.15rem;
      line-height: 1.4;
      min-height: 1.61rem;
      display: flex;
      align-items: center;
      gap: 0;
      flex: 1 1 auto;
      min-width: 0;
    }
    .title__skeleton {
      width: 62%;
      height: 1.4em;
    }
    .title__text {
      font: inherit;
      overflow-wrap: anywhere;
    }
    .panel__actions {
      display: flex;
      gap: 8px;
      flex: 0 0 auto;
    }
    button {
      font: inherit;
      border-radius: 8px;
      border: 1px solid #2f6fed;
      background: #2f6fed;
      color: #fff;
      padding: 0.5rem 0.9rem;
      min-height: 2.25rem;
      cursor: pointer;
    }
    button.secondary {
      background: #fff;
      color: #2f6fed;
    }
    button:disabled {
      opacity: 0.55;
      cursor: progress;
    }

    .panel__list {
      list-style: none;
      margin: 16px 0 0;
      padding: 0;
      display: grid;
      gap: var(--row-gap);
    }
    .row {
      border: 1px solid #e6e8ec;
      border-radius: 10px;
      padding: 12px 14px;
      min-height: 4.6rem;
      display: grid;
      gap: var(--line-gap);
      align-content: start;
    }
    .row__title {
      margin: 0;
      font-size: 1rem;
      line-height: 1.35;
      min-height: 1.35rem;
    }
    .row__detail {
      margin: 0;
      font-size: 0.875rem;
      line-height: 1.4;
      color: #5b6170;
      min-height: 1.4rem;
    }
    .row__line {
      height: 1.1em;
    }
    .row__line--head {
      width: 42%;
      height: 1.15em;
    }
    .row__line--body {
      width: 88%;
    }

    .panel__error {
      margin-top: 16px;
      border: 1px solid #f0b9b9;
      background: #fdf2f2;
      border-radius: 10px;
      padding: 12px 14px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
    }
    .panel__error[hidden] { display: none; }
    .error__message {
      margin: 0;
      color: #8a2b2b;
      font-size: 0.9rem;
    }
    .panel__status {
      margin: 12px 0 0;
      font-size: 0.8rem;
      color: #7a808f;
      min-height: 1.1rem;
    }
    [hidden] { display: none !important; }
  </style>

  <section class="panel">
    <header class="panel__header">
      <h2 class="panel__title">
        <ui-skeleton class="title__skeleton" aria-hidden="true"></ui-skeleton>
        <span class="title__text" hidden></span>
      </h2>
      <div class="panel__actions">
        <button class="retry-button" type="button" hidden>重试</button>
        <button class="reload-button secondary" type="button">重新加载</button>
      </div>
    </header>

    <div class="panel__error" role="alert" hidden>
      <p class="error__message"></p>
      <button class="error__retry" type="button">重试</button>
    </div>

    <ul class="panel__list" aria-busy="true"></ul>
    <p class="panel__status" aria-live="polite"></p>
  </section>
`;

export class AsyncArticle extends HTMLElement {
  static get observedAttributes(): string[] {
    return ["rows", "skeleton-delay", "min-skeleton"];
  }

  #controller: LoadController;
  #abort: AbortController | null = null;
  #activeRequestId = 0;
  #fetcher: ArticleStreamFetcher | null = null;
  #scrollRoot: Element | Window = window;
  #connectedOnce = false;
  #pendingTitle = "";
  #pendingItems: ArticleListItem[] = [];
  #pendingAnchor: ScrollAnchorSnapshot | null = null;
  #anchorSlot: string | null = null;

  readonly titleSkeleton!: HTMLElement;
  readonly titleText!: HTMLSpanElement;
  readonly listEl!: HTMLUListElement;
  readonly errorBox!: HTMLDivElement;
  readonly errorMessage!: HTMLParagraphElement;
  readonly retryButton!: HTMLButtonElement;
  readonly headerRetryButton!: HTMLButtonElement;
  readonly reloadButton!: HTMLButtonElement;
  readonly statusEl!: HTMLParagraphElement;

  constructor() {
    super();
    defineUiSkeleton();
    const root = this.attachShadow({ mode: "open" });
    root.append(TEMPLATE.content.cloneNode(true));

    this.titleSkeleton = root.querySelector(".title__skeleton")!;
    this.titleText = root.querySelector(".title__text")!;
    this.listEl = root.querySelector(".panel__list")!;
    this.errorBox = root.querySelector(".panel__error")!;
    this.errorMessage = root.querySelector(".error__message")!;
    this.retryButton = root.querySelector(".error__retry")!;
    this.headerRetryButton = root.querySelector(".retry-button")!;
    this.reloadButton = root.querySelector(".reload-button")!;
    this.statusEl = root.querySelector(".panel__status")!;

    this.#controller = new LoadController(
      {
        onShowSkeleton: () => this.#handleShowSkeleton(),
        onSuccess: () => this.#handleSuccess(),
        onError: (error) => this.#handleError(error)
      },
      {
        skeletonDelayMs: this.#readNumberAttribute("skeleton-delay", 200),
        minSkeletonMs: this.#readNumberAttribute("min-skeleton", 400)
      }
    );
  }

  get rows(): number {
    return this.#readNumberAttribute("rows", 6);
  }

  get phase(): string {
    return this.#controller.currentPhase;
  }

  /** 注入数据源（组件之间共享同一个 fetcher 实例以模拟重试计数）。 */
  setFetcher(fetcher: ArticleStreamFetcher): void {
    this.#fetcher = fetcher;
    if (this.isConnected && this.#controller.currentPhase === "idle") {
      void this.load();
    }
  }

  /** 指定滚动容器（默认 window），用于重试与水合时保持锚点。 */
  setScrollRoot(scrollRoot: Element | Window): void {
    this.#scrollRoot = scrollRoot;
  }

  connectedCallback(): void {
    this.reloadButton.addEventListener("click", this.#handleReloadClick);
    this.retryButton.addEventListener("click", this.#handleReloadClick);
    this.headerRetryButton.addEventListener("click", this.#handleReloadClick);

    if (!this.#connectedOnce) {
      this.#renderSkeletonRows();
      if (this.#fetcher) {
        void this.load();
      } else {
        this.statusEl.textContent = "等待数据源…";
      }
      this.#connectedOnce = true;
    }
  }

  disconnectedCallback(): void {
    this.reloadButton.removeEventListener("click", this.#handleReloadClick);
    this.retryButton.removeEventListener("click", this.#handleReloadClick);
    this.headerRetryButton.removeEventListener("click", this.#handleReloadClick);
    this.#abort?.abort();
    this.#controller.dispose();
  }

  attributeChangedCallback(name: string, oldValue: string | null, newValue: string | null): void {
    if (oldValue === newValue || !this.isConnected) {
      return;
    }
    if (name === "rows" && this.#connectedOnce && this.#controller.currentPhase === "pending") {
      this.#renderSkeletonRows();
    }
  }

  /** 重新加载：重置为骨架态并保留滚动锚点，成功后不会重复插入标题。 */
  async load(): Promise<void> {
    const fetcher = this.#fetcher;
    if (!fetcher) {
      throw new Error("async-article: 请先通过 setFetcher() 注入数据源");
    }

    const preferred = this.#anchorSlot
      ? this.listEl.querySelector('li[data-slot="' + this.#anchorSlot + '"]')
      : null;
    this.#pendingAnchor = captureScrollAnchor(
      this.shadowRoot!,
      preferred,
      this.#scrollRoot
    );
    const anchorElement = this.#pendingAnchor?.element;
    this.#anchorSlot =
      anchorElement instanceof HTMLLIElement && anchorElement.dataset.slot !== undefined
        ? anchorElement.dataset.slot
        : this.#anchorSlot;
    this.#pendingTitle = "";
    this.#pendingItems = [];

    this.#abort?.abort();
    const abort = new AbortController();
    this.#abort = abort;
    const requestId = this.#controller.start();
    this.#activeRequestId = requestId;

    this.#resetToSkeleton();
    this.#setPendingUi();

    try {
      const payload = await fetcher({
        signal: abort.signal,
        onItem: (item) => {
          if (this.#isStale(requestId)) {
            return;
          }
          this.#hydrateItem(item, requestId);
        }
      });
      if (this.#isStale(requestId)) {
        return;
      }
      this.#pendingTitle = payload.title;
      this.#pendingItems = payload.items;
      // 终态补齐：数据源未走分片回调时，按 payload 幂等水合，保证列表与标题一致。
      for (const item of payload.items) {
        if (this.#isStale(requestId)) {
          break;
        }
        // 处于最短展示期时保留最后一个骨架槽，避免骨架在提交前提前消失造成闪烁。
        const isLastSlot = this.#countHydratedRows() === payload.items.length - 1;
        if (isLastSlot && this.#controller.isSkeletonVisible) {
          break;
        }
        this.#hydrateItem(item, requestId);
      }
      this.#controller.resolve(requestId);
    } catch (error) {
      if (this.#isStale(requestId) || abort.signal.aborted) {
        return;
      }
      this.#controller.reject(error instanceof Error ? error : new Error(String(error)), requestId);
    }
  }

  #handleReloadClick = (): void => {
    void this.load();
  };

  #isStale(requestId: number): boolean {
    return requestId !== this.#activeRequestId;
  }

  #readNumberAttribute(name: string, fallback: number): number {
    const raw = this.getAttribute(name);
    if (raw === null) {
      return fallback;
    }
    const value = Number(raw);
    return Number.isFinite(value) && value > 0 ? value : fallback;
  }

  #setPendingUi(): void {
    this.setErrorVisible(false);
    this.retryButton.disabled = true;
    this.headerRetryButton.disabled = true;
    this.reloadButton.disabled = true;
    this.listEl.setAttribute("aria-busy", "true");
    this.statusEl.textContent = "加载中…";
  }

  #resetToSkeleton(): void {
    // 标题始终是同一个 h2，只在骨架/文本两个子节点间切换，杜绝重复标题。
    this.titleText.hidden = true;
    this.titleText.textContent = "";
    this.titleSkeleton.hidden = false;
    this.titleSkeleton.removeAttribute("active");

    this.#renderSkeletonRows();
    this.#setSkeletonActive(false);
  }

  #renderSkeletonRows(): void {
    const count = this.rows;
    this.listEl.textContent = "";
    for (let index = 0; index < count; index += 1) {
      const row = document.createElement("li");
      row.className = "row";
      row.dataset.slot = String(index);
      row.dataset.state = "skeleton";
      row.innerHTML =
        '<p class="row__title"><ui-skeleton class="row__line row__line--head" aria-hidden="true"></ui-skeleton></p>' +
        '<p class="row__detail"><ui-skeleton class="row__line row__line--body" aria-hidden="true"></ui-skeleton></p>';
      this.listEl.append(row);
    }
  }

  #handleShowSkeleton(): void {
    if (this.#controller.currentPhase !== "pending") {
      return;
    }
    this.#setSkeletonActive(true);
  }

  #setSkeletonActive(active: boolean): void {
    const skeletons = this.shadowRoot!.querySelectorAll("ui-skeleton");
    for (const skeleton of skeletons) {
      if (active) {
        skeleton.setAttribute("active", "");
      } else {
        skeleton.removeAttribute("active");
      }
    }
  }

  #hydrateItem(item: ArticleListItem, requestId: number): void {
    const anchor = captureScrollAnchor(this.shadowRoot!, null, this.#scrollRoot);
    const slotIndex = this.#countHydratedRows();
    const slot = this.listEl.querySelector<HTMLLIElement>(
      'li[data-slot="' + slotIndex + '"]'
    );
    if (!slot) {
      return;
    }

    slot.dataset.state = "ready";
    slot.dataset.id = item.id;
    slot.innerHTML =
      '<p class="row__title"></p><p class="row__detail"></p>';
    slot.querySelector(".row__title")!.textContent = item.label;
    slot.querySelector(".row__detail")!.textContent = item.detail;

    if (this.titleText.hidden && !this.titleSkeleton.hidden) {
      // 分片先于终态到达时，先保持标题骨架，避免标题抖动。
      this.titleSkeleton.setAttribute("active", "");
    }
    this.statusEl.textContent = "已加载 " + (slotIndex + 1) + " / " + this.rows + " 条";
    restoreScrollAnchor(anchor);

    this.dispatchEvent(
      new CustomEvent("article:item", {
        detail: { item, requestId },
        bubbles: true
      })
    );
  }

  #countHydratedRows(): number {
    return this.listEl.querySelectorAll('li[data-state="ready"]').length;
  }

  #handleSuccess(): void {
    const requestId = this.#activeRequestId;
    for (const item of this.#pendingItems) {
      if (this.#countHydratedRows() >= this.rows) {
        break;
      }
      this.#hydrateItem(item, requestId);
    }
    this.#setSkeletonActive(false);
    this.titleSkeleton.hidden = true;
    this.titleText.textContent = this.#pendingTitle || "异步内容面板";
    this.titleText.hidden = false;

    for (const row of Array.from(this.listEl.querySelectorAll("li"))) {
      if (row.dataset.state !== "ready") {
        row.remove();
      }
    }
    this.listEl.setAttribute("aria-busy", "false");

    this.retryButton.disabled = true;
    this.headerRetryButton.disabled = true;
    this.reloadButton.disabled = false;
    this.setErrorVisible(false);
    this.statusEl.textContent = "加载完成，共 " + this.#countHydratedRows() + " 条";
    this.#restoreAnchor();

    this.dispatchEvent(
      new CustomEvent("article:success", { bubbles: true })
    );
  }

  #handleError(error: Error): void {
    this.#setSkeletonActive(false);

    const hydrated = this.#countHydratedRows();
    if (hydrated === 0) {
      // 无任何数据：保留标题与列表骨架的外框，仅停止动画，布局尺寸不变。
      this.titleSkeleton.hidden = false;
    } else {
      this.titleSkeleton.hidden = true;
      this.titleText.hidden = false;
      if (!this.titleText.textContent) {
        this.titleText.textContent = "异步内容面板（部分内容）";
      }
    }

    this.listEl.setAttribute("aria-busy", "false");
    this.errorMessage.textContent = error.message;
    this.setErrorVisible(true);
    this.retryButton.disabled = false;
    this.headerRetryButton.disabled = false;
    this.headerRetryButton.hidden = false;
    this.reloadButton.disabled = false;
    this.statusEl.textContent =
      hydrated > 0 ? "部分加载失败，可重试继续" : "加载失败，请重试";

    this.dispatchEvent(
      new CustomEvent("article:error", {
        detail: { error, hydrated },
        bubbles: true
      })
    );
    this.#restoreAnchor();
  }

  #restoreAnchor(): void {
    const replacement = this.#anchorSlot
      ? this.listEl.querySelector('li[data-slot="' + this.#anchorSlot + '"]')
      : null;
    restoreScrollAnchor(this.#pendingAnchor, replacement);
  }

  setErrorVisible(visible: boolean): void {
    this.errorBox.hidden = !visible;
    this.headerRetryButton.hidden = !visible;
  }
}

export function defineAsyncArticle(): void {
  defineUiSkeleton();
  if (!customElements.get("async-article")) {
    customElements.define("async-article", AsyncArticle);
  }
}
