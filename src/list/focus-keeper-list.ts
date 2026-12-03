import { LitElement, css, html } from "lit";
import { customElement, property, query, state } from "lit/decorators.js";
import { LiveAnnouncer } from "./announcer.js";
import { type ListDataSource, MockListDataSource } from "./data-source.js";
import {
  explainMissing,
  getVisible,
  reconcileSelection,
  resolveActiveId,
} from "./list-logic.js";
import type { ListItem } from "./types.js";
import "./list-row.js";

type AnnounceKind = "refresh" | "delete" | "filter";

interface CommitOptions {
  kind: AnnounceKind;
  scrollTop?: number;
  deletedCount?: number;
}

/**
 * Filterable listbox that preserves focus, selection and scroll position
 * across asynchronous refreshes. When the focused row disappears, focus
 * moves to the closest accessible neighbor and the outcome is announced once.
 */
@customElement("focus-keeper-list")
export class FocusKeeperList extends LitElement {
  static override styles = css`
    :host {
      display: block;
      width: min(560px, 100%);
      font-family: system-ui, sans-serif;
      color: #0f172a;
    }
    .toolbar {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
      align-items: center;
      margin-bottom: 0.75rem;
    }
    .filter {
      flex: 1 1 200px;
      padding: 0.5rem 0.7rem;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      font-size: 0.95rem;
    }
    .filter:focus-visible,
    button:focus-visible {
      outline: 2px solid var(--focus-color, #2563eb);
      outline-offset: 1px;
    }
    button {
      border: 1px solid #cbd5e1;
      background: #fff;
      border-radius: 8px;
      padding: 0.5rem 0.8rem;
      font-size: 0.9rem;
      cursor: pointer;
    }
    button:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }
    .viewport {
      height: 320px;
      overflow-y: auto;
      border: 1px solid #cbd5e1;
      border-radius: 10px;
      padding: 0.4rem;
      background: #fff;
    }
    .viewport[aria-busy="true"] {
      opacity: 0.65;
    }
    .empty {
      padding: 1.5rem 1rem;
      text-align: center;
      color: #64748b;
    }
    .status {
      margin-top: 0.5rem;
      font-size: 0.82rem;
      color: #475569;
    }
    .sr-only {
      position: absolute;
      width: 1px;
      height: 1px;
      padding: 0;
      margin: -1px;
      overflow: hidden;
      clip: rect(0 0 0 0);
      white-space: nowrap;
      border: 0;
    }
  `;

  @property({ attribute: false })
  dataSource: ListDataSource = new MockListDataSource();

  @state() private items: ListItem[] = [];
  @state() private filter = "";
  @state() private selectedIds: Set<string> = new Set();
  @state() private activeId: string | null = null;
  @state() private loading = false;
  @state() private statusText = "";

  @query(".viewport") private viewport?: HTMLDivElement;
  @query(".live-region") private liveRegion?: HTMLDivElement;

  #announcer = new LiveAnnouncer();
  #requestSeq = 0;
  #lastVisible: ListItem[] = [];
  #restoreScroll: number | null = null;
  #listHadFocus = false;

  override connectedCallback(): void {
    super.connectedCallback();
    void this.refresh();
  }

  protected override updated(): void {
    if (this.liveRegion) this.#announcer.attach(this.liveRegion);
    if (this.#restoreScroll !== null && this.viewport) {
      this.viewport.scrollTop = this.#restoreScroll;
      this.#restoreScroll = null;
    }
    this.#syncFocus();
  }

  protected override willUpdate(): void {
    this.#listHadFocus = this.#viewportOwnsFocus();
  }

  get visibleItems(): ListItem[] {
    return getVisible(this.items, this.filter, this.selectedIds).visible;
  }

  get selectedCount(): number {
    return this.selectedIds.size;
  }

  /** Re-fetch from the data source while preserving focus/selection/scroll. */
  async refresh(removeIds: string[] = []): Promise<void> {
    const requestId = ++this.#requestSeq;
    const scrollTop = this.viewport?.scrollTop ?? 0;
    const hadFocus = this.#viewportOwnsFocus();
    const previousVisible = this.#lastVisible;
    const previousActive = this.activeId;
    const previousFilter = this.filter;
    this.loading = true;

    const nextItems = await this.dataSource.fetch({ removeIds });
    // A newer refresh supersedes a stale in-flight response.
    if (requestId !== this.#requestSeq) return;
    this.#listHadFocus = hadFocus;

    const { selected } = reconcileSelection(this.selectedIds, nextItems);
    this.selectedIds = selected;
    this.items = nextItems;
    this.#commit(previousActive, previousVisible, previousFilter, scrollTop, {
      kind: removeIds.length > 0 ? "delete" : "refresh",
      deletedCount: removeIds.length,
    });
  }

  override render() {
    const visible = this.visibleItems;
    return html`
      <div class="toolbar">
        <input
          class="filter"
          type="search"
          aria-label="Filter list"
          placeholder="Filter by name or category"
          .value=${this.filter}
          @input=${this.#onFilterInput}
        />
        <button type="button" ?disabled=${this.loading} @click=${() => this.refresh()}>
          Refresh
        </button>
        <button
          type="button"
          ?disabled=${this.loading || this.selectedIds.size === 0}
          @click=${this.#deleteSelected}
        >
          Delete selected (${this.selectedIds.size})
        </button>
      </div>
      <div
        class="viewport"
        role="listbox"
        aria-label="Managed items"
        aria-busy=${this.loading ? "true" : "false"}
        tabindex="-1"
        @keydown=${this.#onListKeydown}
        @row-focus=${this.#onRowFocus}
        @row-activate=${this.#onRowActivate}
        @row-delete=${this.#onRowDelete}
      >
        ${visible.length === 0
          ? html`<div class="empty">No matching items.</div>`
          : visible.map(
              (item) => html`
                <list-row
                  .item=${item}
                  .selected=${this.selectedIds.has(item.id)}
                  .active=${item.id === this.activeId}
                ></list-row>
              `,
            )}
      </div>
      <div class="status" aria-hidden="true">${this.statusText}</div>
      <div class="live-region sr-only" role="status" aria-live="polite"></div>
    `;
  }

  #onFilterInput = (event: Event) => {
    const previousVisible = this.#lastVisible;
    const previousActive = this.activeId;
    this.filter = (event.target as HTMLInputElement).value;
    const scrollTop = this.viewport?.scrollTop ?? 0;
    this.#commit(previousActive, previousVisible, this.filter, scrollTop, {
      kind: "filter",
    });
  };

  #commit(
    previousActive: string | null,
    previousVisible: ListItem[],
    previousFilter: string,
    scrollTop: number,
    options: CommitOptions,
  ): void {
    const nextVisible = this.visibleItems;
    const { activeId, reason: rawReason } = resolveActiveId(
      previousActive,
      previousVisible,
      nextVisible,
    );
    this.activeId = activeId;
    this.#lastVisible = nextVisible;
    this.#restoreScroll = scrollTop;
    this.loading = false;
    const reason =
      rawReason === "empty"
        ? "empty"
        : rawReason === "kept" || previousActive === null
          ? rawReason
          : explainMissing(previousActive, this.items, nextVisible);
    this.#announce(
      this.#buildAnnouncement(
        options,
        reason,
        previousActive,
        previousFilter,
        nextVisible,
      ),
    );
  }

  #buildAnnouncement(
    options: CommitOptions,
    reason: string,
    previousActive: string | null,
    previousFilter: string,
    nextVisible: ListItem[],
  ): string {
    const countText = `${nextVisible.length} item${nextVisible.length === 1 ? "" : "s"} shown`;
    if (reason === "empty") {
      return options.kind === "filter"
        ? `No items match "${previousFilter}".`
        : `List is empty.`;
    }
    if (reason === "kept" || previousActive === null) {
      return options.kind === "delete"
        ? `Deleted ${options.deletedCount} item${options.deletedCount === 1 ? "" : "s"}. ${countText}.`
        : countText;
    }
    const target = nextVisible.find((item) => item.id === this.activeId);
    const why = reason === "filtered" ? "filtered out" : "removed";
    return `Focused item ${why}; focus moved to ${target?.label ?? "next item"}. ${countText}.`;
  }

  #announce(message: string): void {
    this.statusText = message;
    this.#announcer.announce(message);
  }

  #onRowActivate = (event: CustomEvent<{ id: string }>) => {
    const id = event.detail.id;
    this.activeId = id;
    const next = new Set(this.selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    this.selectedIds = next;
  };

  #onRowDelete = (event: CustomEvent<{ id: string }>) => {
    void this.refresh([event.detail.id]);
  };

  #deleteSelected = () => {
    const ids = [...this.selectedIds];
    if (ids.length === 0) return;
    void this.refresh(ids);
  };

  #onListKeydown = (event: KeyboardEvent) => {
    const visible = this.visibleItems;
    if (visible.length === 0) return;
    const currentIndex = visible.findIndex((item) => item.id === this.activeId);
    let nextIndex = currentIndex;
    if (event.key === "ArrowDown") nextIndex = Math.min(currentIndex + 1, visible.length - 1);
    else if (event.key === "ArrowUp") nextIndex = Math.max(currentIndex - 1, 0);
    else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = visible.length - 1;
    else return;
    event.preventDefault();
    this.activeId = visible[nextIndex].id;
  };

  #syncFocus(): void {
    const root = this.renderRoot as ShadowRoot;
    const activeElement = root.activeElement;
    // Only restore DOM focus when the listbox held it before the update, so
    // typing in the filter input is never hijacked.
    if (!this.#listHadFocus) return;
    if (this.activeId === null) {
      this.viewport?.focus();
      return;
    }
    const rows = [...root.querySelectorAll("list-row")] as Array<
      HTMLElement & { item?: { id: string } }
    >;
    const target = rows
      .find((rowEl) => rowEl.item?.id === this.activeId)
      ?.shadowRoot?.querySelector<HTMLElement>("[role='option']");
    if (target && target !== activeElement) target.focus();
  }

  #onRowFocus = (event: CustomEvent<{ id: string }>) => {
    this.activeId = event.detail.id;
  };

  #viewportOwnsFocus(): boolean {
    const active = (this.renderRoot as ShadowRoot).activeElement;
    if (active === null) return false;
    if (active === this.viewport) return true;
    return (
      active instanceof HTMLElement && active.closest?.(".viewport") !== null
    );
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "focus-keeper-list": FocusKeeperList;
  }
}
